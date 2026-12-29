"""Translate the fixed game modules to one WebAssembly module, web/aot.wasm.

Every function reachable from the entry points, exports and stored function
pointers is decoded, written out as C and compiled with clang. Registers and
the x87 stack become local variables. They are written back at each call,
return and host service, so any return address can be entered again and the
CPU emulator can take over at every point the translator does not support.

The modules run with FPCW 0x27f. Its 53-bit arithmetic is the same as f64 for
all values inside the f64 exponent range. Code between two FLDCW instructions
checks the precision bits and rounds to f32 when the game asks for 24 bits.

usage: python3 tools/aot.py
Run it after tools/core.sh, and again when a cpu.hook in web/ is added or moved.
Needs node, clang with the wasm32 target, llvm-objdump (or Xcode's objdump) and
the linker that comes with rustc. The output contains translated game code:
treat it like the game data, not like the sources.
"""
import collections, hashlib, json, os, re, shutil, struct, subprocess, sys, tempfile
from pathlib import Path

web = Path(__file__).resolve().parents[1]
game = web/'../parkan-archive/Parkan'
work = Path(tempfile.mkdtemp())
objdump = shutil.which('llvm-objdump') or shutil.which('objdump')
UNUSED = {'NGI32P.DLL', 'NGI32KL.DLL', 'NGI32PP.DLL', 'NGI32PM.DLL', 'NGI32CL.DLL'}

# ---- modules, relocated and linked exactly like core/src/classic/mod.rs
modules, sections, image, exports, imports = [], {}, {}, {}, []
for line in (web/'core/src/classic/layout.txt').read_text().splitlines():
    w = line.split()
    n = [int(x) if x.isdigit() else x for x in w]
    if w[0] == 'module':
        name, base, preferred = w[1], n[3], n[4]
        raw = (game/name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != w[2]: raise SystemExit('Different version of '+name)
        modules.append((name, base, n[5]))
        sections[name] = []
        image[name] = bytearray((n[5]+4095)//4096*4096)
        entry = base+n[6]
        exports[name, ''] = entry
    elif w[0] == 'section':
        va, at, size = n[1:4]
        image[name][va:va+size] = raw[at:at+size]
        sections[name].append((va, at, size))
    elif w[0] == 'relocate':
        for x in n[1:]:
            v, = struct.unpack_from('<I', image[name], x)
            struct.pack_into('<I', image[name], x, (v+base-preferred) & 0xffffffff)
    elif w[0] == 'export':
        for label in w[1:3]: exports[name, label] = base+n[3]
    elif w[0] == 'import': imports.append((base+n[1], w[2], w[3]))
services, linked = {}, {}
for ptr, dll, label in imports:
    if (dll, label) in exports: linked[ptr] = exports[dll, label]
    else:
        linked[ptr] = 0xd00010+16*len(services)
        services[linked[ptr]] = label
host = (web/'core/src/classic/mod.rs').read_text()
for a, label in re.findall(r'\((0x[0-9a-f]+), "(\w+)"\)', host)+re.findall(r'services\.insert\((0x[0-9a-f]+), "(\w+)"', host):
    services[int(a, 16)] = label
# The archive check stops at these three functions, then continues at a copy
# of the prologue. Translated code for the body is entered at that address.
alias = {0x1000c820: 0x560000, 0x1000c8b0: 0x560010, 0x1000c940: 0x560020}
services.update(dict.fromkeys(alias, 'resource_check'))
# Services without side effects: arguments to pop and the result.
constant = {'EnterCriticalSection': (1, 1), 'LeaveCriticalSection': (1, 1), 'InitializeCriticalSection': (1, 1),
    'DeleteCriticalSection': (1, 1), 'GetLastError': (0, 0), 'SetLastError': (1, 0), 'GetCurrentThreadId': (0, 1),
    'IsBadReadPtr': (2, 0), 'IsBadWritePtr': (2, 0), 'IsBadCodePtr': (1, 0)}
# CRT math with st(0) in and out. sqrt is native, sin, cos, asin and acos stay
# emulated with everything they call, up to the function that finds errno.
crt = {0x4398a0, 0x439950, 0x439b00, 0x1072e1c0, 0x1072e890}
crt_sqrt = 0x438180
errno = 0x43ad70
memmove = {0x43f980, 0x1001b4c0, 0x10734010, 0x10904300, 0x10a06a90, 0x10b04af0}
# Every cpu.hook of the web engine, from a real start in the emulator. The
# translation calls them at the same instructions. web/aot.js refuses to run
# if web/ has a hook that is not in this list.
hooks = set(json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import {boot} from './tools/game.mjs';const g=await boot();console.log(JSON.stringify([...g.cpu.hooks.keys()]))"], cwd=web)))
def native(entry, size): return not any(entry <= h < entry+size for h in hooks)

def module(a):
    for i, (name, base, size) in enumerate(modules):
        if base <= a < base+size: return i
def text(a):
    i = module(a)
    if i is None or modules[i][0] in UNUSED: return False
    va, _, size = sections[modules[i][0]][1]
    return modules[i][1]+va <= a < modules[i][1]+va+size
def data(a, n):
    i = module(a)
    return bytes(image[modules[i][0]][a-modules[i][1]:a-modules[i][1]+n]) if i is not None else b''
def u32(a): return int.from_bytes(data(a, 4), 'little')

listing, missing = {}, set()
def disassemble(name, *more):
    out = subprocess.run([objdump, '-d', '--x86-asm-syntax=intel', *more, str(work/name)], capture_output=True, text=True).stdout
    for line in out.splitlines():
        m = re.match(r'\s*([0-9a-f]+): ((?:[0-9a-f]{2} ?)+)\s*\t(.*)', line)
        if m: listing.setdefault(int(m[1], 16), (len(m[2].split()), re.sub(r'\s*<.*', '', m[3]).replace('\t', ' ').strip()))
for name, base, _ in modules:
    if name in UNUSED: continue
    raw = bytearray((game/name).read_bytes())
    for va, at, size in sections[name]: raw[at:at+size] = image[name][va:va+size]
    pe, = struct.unpack_from('<I', raw, 60)
    struct.pack_into('<I', raw, pe+52, base)
    (work/name).write_bytes(raw)
    disassemble(name)
def instruction(a):
    if a not in listing and a not in missing and text(a):
        disassemble(modules[module(a)][0], '--start-address=0x%x' % a, '--stop-address=0x%x' % (a+3000))
    if a not in listing: missing.add(a)
    return listing.get(a)

# ---- functions
R32 = ['eax', 'ecx', 'edx', 'ebx', 'esp', 'ebp', 'esi', 'edi']
PART = {r: ('e'+r, 0, 16) for r in ('ax', 'bx', 'cx', 'dx', 'sp', 'bp', 'si', 'di')}
for r in 'abcd': PART[r+'l'], PART[r+'h'] = ('e'+r+'x', 0, 8), ('e'+r+'x', 8, 8)
CC = {'jo': 'o', 'jno': 'no', 'jb': 'b', 'jae': 'ae', 'je': 'e', 'jne': 'ne', 'jbe': 'be', 'ja': 'a', 'js': 's', 'jns': 'ns',
    'jp': 'p', 'jnp': 'np', 'jl': 'l', 'jge': 'ge', 'jle': 'le', 'jg': 'g'}
CC.update({'set'+k[1:]: v for k, v in list(CC.items())})
class Unsupported(Exception): pass
functions, rejected, entries, tables = {}, {}, set(), {}

def target(arg):
    "The callee of a direct call or an import, None for a computed one."
    if arg.startswith('0x'): t = int(arg, 16)
    else:
        m = re.match(r'dword ptr \[(0x\w+)\]$', arg)
        t = m and linked.get(int(m[1], 16))
        if t is None: return None
    while t not in services and (i := instruction(t)) and (m := re.match(r'jmp dword ptr \[(0x\w+)\]$', i[1])) and int(m[1], 16) in linked:
        t = linked[int(m[1], 16)]
    return t

class Function:
    def __init__(f, entry):
        f.entry, f.code, f.targets, f.tables, f.returns, f.calls = entry, {}, set(), {}, set(), []
        f.native = entry in memmove and native(entry, 0x340)
        todo = [] if f.native else [entry]
        while todo:
            a = todo.pop()
            while a not in f.code:
                i = instruction(a)
                if not i or not i[1] or i[1][0] == '<' or i[1] == 'int3' or a != entry and a in services:
                    raise Unsupported('code at %x' % a)
                n, (op, _, arg) = i[0], i[1].partition(' ')
                arg = arg.strip()
                f.code[a] = n, op, arg
                if op == 'ret': break
                if op == 'jmp':
                    if arg.startswith('0x'):
                        t = int(arg, 16)
                        if t in services or t in entries and t != entry: break
                        f.targets.add(t); todo.append(t)
                    elif m := re.match(r'dword ptr \[(4\*)?(e\w\w) \+ (0x\w{6,})\]$', arg):
                        at, l = int(m[3], 16), []
                        # The table ends where its first target begins.
                        while text(v := u32(at+4*len(l))) and at+4*len(l) < min([x for x in l if x > at], default=1 << 32) and tables.get(at+4*len(l), a) == a:
                            l.append(v)
                        if not l: raise Unsupported('table at %x' % a)
                        tables[at] = a
                        f.tables[a] = m[2] if m[1] else m[2]+'/4', l
                        f.targets.update(l); todo += l
                    break
                if op in CC and op[0] == 'j':
                    f.targets.add(int(arg, 16)); todo.append(int(arg, 16))
                a += n
                if op == 'call': f.returns.add(a); f.calls.append((a, arg))
def starts(v):
    before = data(v-7, 7)
    return v % 16 == 0 and (before[-1] in (0xcc, 0x90, 0xc3, 0) or before[-2:] == b'\x8b\xff' or before[-3:] == b'\x8d\x49\x00' or before[-4:] == b'\x8d\x64\x24\x00')
found = set()
def add(x):
    todo = [x]
    while todo:
        x = todo.pop()
        if x in functions or x in rejected or x in services and x not in alias: continue
        entries.add(x)
        try: f = functions[x] = Function(x)
        except Unsupported as e: rejected[x] = str(e); continue
        for a, (n, op, arg) in f.code.items():
            if op == 'call' or op == 'jmp' and a not in f.tables:
                t = target(arg)
                if t and t not in f.code: todo.append(t)
            elif op in ('mov', 'push') and (m := re.search(r'(?:^|, )(0x\w{6,8})$', arg)) and text(v := int(m[1], 16)) and starts(v): found.add(v)
for x in [0x4221d0, 0x422810, 0x424f70]+sorted(v for v in exports.values() if text(v)): add(x)
for name, base, _ in modules:
    if name not in UNUSED:
        for va, _, size in sections[name][2:]:
            found.update(v for o in range(0, size-3, 4) if text(v := u32(base+va+o)) and starts(v))
while more := [v for v in sorted(found) if v not in functions and v not in rejected and (v not in services or v in alias)]:
    for v in more: add(v)

# ---- depth of the x87 stack: registers needed and left by each function
def effect(op, arg):
    m = re.match(r'st(?:\((\d)\))?$', arg.split(',')[0].strip())
    k = int(m[1] or 0) if m else 0
    if op in ('fld', 'fild', 'fld1', 'fldz'): return k+1 if m else 0, 1
    if op in ('fst', 'fist', 'fstp', 'fistp', 'fxch'): return k+1, -(op[-1] == 'p')
    if op in ('fchs', 'fabs', 'fsqrt', 'fsin', 'fcos'): return 1, 0
    if op in ('fsincos', 'fptan'): return 1, 1
    if op == 'fpatan': return 2, -1
    if op == 'fcompp': return 2, -2
    if op in ('fcom', 'fcomp'): return (k if m else not arg)+1, -(op[-1] == 'p')
    if op in ('fnstsw', 'fnstcw', 'fldcw', 'fnclex', 'wait'): return 0, 0
    if re.match(r'f(i?)(add|sub|mul|div)r?p?$', op):
        return max([0]+[int(x or 0) for x in re.findall(r'st(?:\((\d)\))?', arg)])+1, -(op[-1] == 'p')
known = {}
def summary(e, stack=()):
    if e in known: return known[e]
    if e in stack or e not in functions: return 0, 0
    f, stack = functions[e], stack+(e,)
    f.depth, f.unknown, need, left, todo = {e: 0}, set(), 0, None, [e] if f.code else []
    while todo:
        a = todo.pop()
        d, (n, op, arg) = f.depth[a], f.code[a]
        follow = [a+n]
        if op[0] == 'f' or op == 'wait':
            r = effect(op, arg)
            if r: need = max(need, r[0]-d); d += r[1]
            else: f.unknown.add(a); follow = []
        elif op == 'call':
            t = target(arg)
            if t is None:
                # A computed callee returned a float if the caller pops one.
                at = a+n
                for _ in range(6):
                    size, o, g = f.code.get(at, (0, 'ret', ''))
                    if o[0] == 'f': d += (r := effect(o, g)) is not None and r[0] > d
                    if o[0] in 'fj' or o in ('ret', 'call'): break
                    at += size
            else: r = summary(t, stack); need = max(need, r[0]-d); d += r[1]
        elif op == 'jmp':
            if a in f.tables: follow = list(set(f.tables[a][1]))
            elif arg.startswith('0x') and int(arg, 16) in f.code: follow = [int(arg, 16)]
            else:
                r = summary(t, stack) if (t := target(arg)) else (0, 0)
                need, left, follow = max(need, r[0]-d), d+r[1], []
        elif op == 'ret': left, follow = d, []
        elif op in CC and op[0] == 'j': follow.append(int(arg, 16))
        for x in follow:
            if x not in f.depth: f.depth[x] = d; todo.append(x)
            elif f.depth[x] != d: rejected[e] = 'x87 depth at %x' % x
    f.need, f.left = need, left or 0
    known[e] = need, f.left
    return known[e]
sys.setrecursionlimit(10000)
for e in list(functions): summary(e)

# ---- C
TYPE = {8: 'u8', 16: 'u16', 32: 'u32'}
SIGNED = {8: 'i8', 16: 'i16', 32: 'i32'}
def bits(o):
    for k, n in (('byte', 8), ('word', 16), ('dword', 32), ('qword', 64)):
        if o.startswith(k): return n
    return 32 if o in R32 else PART[o][2] if o in PART else None
class Writer:
    def __init__(w, f):
        w.f, w.o, w.used, w.bases, w.floats = f, [], set(), set(), set()
        w.precision = any(op == 'fldcw' for _, op, _ in f.code.values())
        writes = [(op, arg) for _, op, arg in f.code.values() if re.match('ebp,', arg) and op not in ('cmp', 'test')]
        w.frame = ('mov', 'ebp, esp') in writes and len(set(writes)) == 1
    def put(w, s): w.o.append(s)
    def reg(w, r): w.used.add(r); return r
    def pointer(w, o):
        fs, regs, disp = 'fs:' in o, [], 0
        for sign, t in re.findall(r'([+-]?)\s*([\w*]+)', re.search(r'\[(.*)\]', o)[1]):
            if t[0].isdigit() and '*' not in t: disp += int(t, 0)*(-1 if sign == '-' else 1)
            else: k, _, r = t.rpartition('*'); regs.append((w.reg(r), int(k or 1)))
        disp &= 0xffffffff
        near = disp-(disp >> 31 << 32)
        total = lambda l: '+'.join(r if k == 1 else f'{r}*{k}u' for r, k in l)
        stack = next((r for r in regs if r == ('esp', 1) or r == ('ebp', 1) and w.frame), None)
        if stack and not fs:
            rest = [r for r in regs if r is not stack]
            return f'((u8*)(stack+{stack[0]})'+(f'+(i32)({total(rest)})' if rest else '')+f'+({near}))'
        i = None if fs else module(disp)
        if i is not None:
            w.bases.add(i)
            return f'(m{i}+{disp-modules[i][1]}'+(f'+(i32)({total(regs)})' if regs else '')+')'
        if not regs: return f'M(s,{disp}u)'
        if -65536 < near < 65536: return f'(M(s,{total(regs)})+({near}))'
        return f'M(s,{total(regs)}+{disp}u)'
    def read(w, o, size=32):
        if o in R32: return w.reg(o)
        if o in PART:
            r, shift, n = PART[o]
            return f'(({w.reg(r)}>>{shift})&{(1 << n)-1}u)'
        if '[' in o: return f'(u32)*({TYPE[bits(o)]}u*){w.pointer(o)}'
        if not re.match(r'-?(0x[0-9a-f]+|\d+)$', o): raise Unsupported(o)
        return f'{int(o, 0) & (1 << size)-1}u'
    def write(w, o, x):
        if o in R32: w.put(f'{w.reg(o)}={x};')
        elif o in PART:
            r, shift, n = PART[o]
            mask = (1 << n)-1
            w.put(f'{w.reg(r)}=({r}&{~(mask << shift) & 0xffffffff}u)|((({x})&{mask}u)<<{shift});')
        elif '[' in o: w.put(f'*({TYPE[bits(o)]}u*){w.pointer(o)}=({TYPE[bits(o)]})({x});')
        else: raise Unsupported(o)
    # Conditions come from the operands of the last instruction that set the
    # flags. Only flags that another block reads are stored in variables.
    def test(w, c):
        if c in (no := {'ne': 'e', 'ae': 'b', 'a': 'be', 'ge': 'l', 'g': 'le', 'ns': 's', 'no': 'o', 'np': 'p'}): return f'!({w.test(no[c])})'
        kind, size = w.flags
        a, b, r = (f'({SIGNED[size]})f{x}' for x in 'abr')
        top = size-1
        common = {'e': 'fr==0', 's': f'{r}<0', 'p': '!(__builtin_popcount(fr&255)&1)'}
        table = {
            'stored': {'e': 'zf', 'b': 'cf', 'be': '(cf|zf)', 's': 'sf', 'l': '(sf!=of)', 'le': '(zf|(sf!=of))', 'o': 'of', 'p': 'pf'},
            'sub': {**common, 'e': 'fa==fb', 'b': 'fa<fb', 'be': 'fa<=fb', 'l': f'{a}<{b}', 'le': f'{a}<={b}', 'o': f'((fa^fb)&(fa^fr))>>{top}&1'},
            'add': {**common, 'b': 'fr<fa', 'be': '(fr<fa||fr==0)', 'l': f'((i64){a}+(i64){b})<0', 'le': f'((i64){a}+(i64){b})<=0', 'o': f'(~(fa^fb)&(fa^fr))>>{top}&1'},
            'dec': {**common, 'b': 'cf', 'be': '(cf||fr==0)', 'l': f'{a}<1', 'le': f'{a}<=1', 'o': f'fr=={(1 << top)-1}u'},
            'inc': {**common, 'b': 'cf', 'be': '(cf||fr==0)', 'l': f'((i64){a}+1)<0', 'le': f'((i64){a}+1)<=0', 'o': f'fr=={1 << top}u'},
            'logic': {**common, 'b': '0', 'be': 'fr==0', 'l': f'{r}<0', 'le': f'{r}<=0', 'o': '0'},
            'shift': {**common, 'b': 'cf', 'be': '(cf||fr==0)'},
            'sahf': {'e': '(fa>>6&1)', 's': '(fa>>7&1)', 'p': '(fa>>2&1)', 'b': '(fa&1)', 'be': '((fa|fa>>6)&1)'},
        }.get(kind, {})
        if c not in table: raise Unsupported(f'condition {c} after {kind}')
        return table[c]
    def store(w):
        if w.flags[0] == 'stored': return
        w.put('{u32 '+','.join(f'{c}_={w.test(c)}' for c in ('b', 'e', 's', 'o', 'p'))+';cf=b_;zf=e_;sf=s_;of=o_;pf=p_;}')
        w.flags = 'stored', 32
    def carry(w):
        if w.flags[0] not in ('stored', 'inc', 'dec', 'shift'): w.put(f'cf={w.test("b") if w.flags[0] != "none" else 0};')
    # x87
    def st(w, k):
        i = w.f.need+w.depth-1-k
        if not 0 <= i < 12: raise Unsupported('x87 stack')
        w.floats.add(i)
        return f'f{i}'
    def x87(w, op, arg):
        g = [x.strip() for x in arg.split(',')] if arg else []
        put, stack = w.put, lambda x: x.startswith('st')
        reg = lambda x: w.st(int(re.sub(r'\D', '', x) or 0))
        def mem(o, kind='f'):
            n = bits(o)
            if n not in ({'f': (32, 64), 'i': (16, 32, 64)}[kind]): raise Unsupported(op+' '+o)
            return f'*({kind}{n}u*){w.pointer(o)}'
        P = (lambda x: f'P({x})') if w.precision else (lambda x: x)
        if op in ('wait', 'fnclex'): return
        if op == 'fnstsw' and g[0] == 'ax': return w.write('ax', 'sw')
        if op == 'fnstcw': return w.write(g[0], 'cw')
        if op == 'fldcw': return put(f's->cw=cw={w.read(g[0])};')
        change = effect(op, arg)
        if not change or op == 'fnstsw': raise Unsupported(op)
        change = change[1]
        if op in ('fld', 'fild', 'fld1', 'fldz'):
            x = {'fld1': '1.0', 'fldz': '0.0'}.get(op) or (reg(g[0]) if stack(g[0]) else '(double)'+mem(g[0], 'i' if op == 'fild' else 'f'))
            w.depth += 1
            return put(f'{w.st(0)}={x};')
        if op in ('fst', 'fstp'): put(f'{reg(g[0])}={w.st(0)};' if stack(g[0]) else f'{mem(g[0])}={"(float)" if bits(g[0]) == 32 else ""}{w.st(0)};')
        elif op in ('fist', 'fistp'): put(f'{mem(g[0], "i")}=integer{bits(g[0])}(rounded({w.st(0)},cw));')
        elif op == 'fxch': put(f'{{double t_={w.st(0)};{w.st(0)}={reg(g[0])};{reg(g[0])}=t_;}}')
        elif op == 'fabs': put(f'{w.st(0)}=__builtin_fabs({w.st(0)});')
        elif op == 'fchs': put(f'{w.st(0)}=-{w.st(0)};')
        elif op == 'fsqrt': put(f'{w.st(0)}={P(f"__builtin_sqrt({w.st(0)})")};')
        elif op in ('fsin', 'fcos'): put(f'{w.st(0)}=x87({1 if op == "fsin" else 2},{w.st(0)},0);')
        elif op == 'fsincos': x = w.st(0); w.depth += 1; return put(f'{w.st(0)}=x87(2,{x},0);{x}=x87(1,{x},0);')
        elif op == 'fptan': x = w.st(0); w.depth += 1; return put(f'{x}=x87(3,{x},0);{w.st(0)}=1.0;')
        elif op == 'fpatan': put(f'{w.st(1)}=x87(4,{w.st(1)},{w.st(0)});')
        elif op.startswith('fcom'):
            y = w.st(1) if not g else reg(g[0]) if stack(g[0]) else mem(g[0])
            put(f'{{double a_={w.st(0)},b_={y};sw=a_<b_?0x100u:a_==b_?0x4000u:a_>b_?0u:0x4500u;}}')
        else:
            i, name, reverse = re.match(r'f(i?)(add|sub|mul|div)(r?)', op).groups()
            x, y = (w.st(1), w.st(0)) if not g else (reg(g[0]), reg(g[1])) if len(g) > 1 else (w.st(0), reg(g[0]) if stack(g[0]) else ('(double)' if i else '')+mem(g[0], i or 'f'))
            l, r = (y, x) if reverse else (x, y)
            put(f'{x}={P(f"{l} "+dict(add="+", sub="-", mul="*", div="/")[name]+f" {r}")};')
        w.depth += change
    def one(w, op, arg):
        g = [x.strip() for x in arg.split(',')] if arg else []
        put, read, write = w.put, w.read, w.write
        if op[0] == 'f' or op == 'wait': return w.x87(op, arg)
        if op in ('nop', 'cld', 'lock'): return
        size = bits(g[0]) if g else 32
        if size == 64: raise Unsupported(op)
        mask = f'&{(1 << size)-1}u' if size and size < 32 else ''
        if op == 'mov': return write(g[0], read(g[1], size))
        if op == 'lea':
            x = re.search(r'\[(.*)\]', g[1])[1]
            for r in re.findall(r'e\w\w', x): w.reg(r)
            return write(g[0], re.sub(r'\b0x\w+', lambda m: m[0]+'u', x))
        if op == 'movsx': return write(g[0], f'(u32)(i32)({SIGNED[bits(g[1])]})({read(g[1])})')
        if op == 'movzx': return write(g[0], read(g[1]))
        if op == 'push': return put(f'{{u32 t_={read(g[0])};{w.reg("esp")}-=4;*(u32u*)(stack+esp)=t_;}}')
        if op == 'pop': put(f't=*(u32u*)(stack+{w.reg("esp")});esp+=4;'); return write(g[0], 't')
        if op == 'leave': return put(f'{w.reg("esp")}={w.reg("ebp")};ebp=*(u32u*)(stack+esp);esp+=4;')
        if op == 'xchg': put(f't={read(g[0])};fx={read(g[1])};'); write(g[0], 'fx'); return write(g[1], 't')
        if op == 'cdq': return write('edx', f'(u32)((i32){w.reg("eax")}>>31)')
        if op == 'cwde': return write('eax', '(u32)(i32)(i16)eax')
        if op == 'not': return write(g[0], f'~({read(g[0])})')
        if op in ('add', 'sub', 'cmp', 'neg'):
            if op == 'neg': put(f'fa=0;fb={read(g[0])};')
            elif op == 'sub' and g[0] == g[1]: put('fa=fb=0;')
            else: put(f'fa={read(g[0])};fb={read(g[1], size)};')
            put(f'fr=(fa{"+" if op == "add" else "-"}fb){mask};')
            w.flags = 'add' if op == 'add' else 'sub', size
            return op == 'cmp' or write(g[0], 'fr')
        if op in ('and', 'or', 'xor', 'test'):
            put('fr=0;' if op == 'xor' and g[0] == g[1] else f'fr={read(g[0])}{dict(test="&", xor="^", **{"and": "&", "or": "|"})[op]}{read(g[1], size)};')
            w.flags = 'logic', size
            return op == 'test' or write(g[0], 'fr')
        if op in ('inc', 'dec'):
            w.carry()
            put(f'fa={read(g[0])};fr=(fa{"+" if op == "inc" else "-"}1){mask};')
            w.flags = op, size
            return write(g[0], 'fr')
        if op in ('adc', 'sbb'):
            put(f'{{u32 c_={w.test("b")};fa={read(g[0])};fb={read(g[1], size)};')
            if op == 'adc': put(f'u64 w_=(u64)fa+fb+c_;fr=(u32)w_{mask};cf=(w_>>{size})&1;of=(~(fa^fb)&(fa^fr))>>{size-1}&1;')
            else: put(f'fr=(fa-fb-c_){mask};cf=(u64)fa<(u64)fb+c_;of=((fa^fb)&(fa^fr))>>{size-1}&1;')
            put(f'zf=fr==0;sf=fr>>{size-1}&1;pf=0;}}')
            w.flags = 'stored', 32
            return write(g[0], 'fr')
        if op in ('shl', 'shr', 'sar'):
            count = '1' if len(g) < 2 else f'({w.reg("ecx")}&31)' if g[1] == 'cl' else str(int(g[1], 0) & 31)
            w.carry()
            put(f'fb={count};fa={read(g[0])};')
            put({'shl': f'fr=(fa<<fb){mask};if(fb)cf=fb<={size}?fa>>({size}-fb)&1:0;', 'shr': 'fr=fa>>fb;if(fb)cf=fa>>(fb-1)&1;',
                'sar': f'fr=((u32)(({SIGNED[size]})fa>>fb)){mask};if(fb)cf=(u32)(({SIGNED[size]})fa>>(fb-1))&1;'}[op])
            w.flags = 'shift', size
            return write(g[0], 'fr')
        w.flags, before = ('none', 32), w.flags
        if op in ('rol', 'ror', 'shld', 'shrd'):
            n = g[-1] if len(g) > (op[0] == 's')+1 else '1'
            if size != 32: raise Unsupported(op)
            n = f'({w.reg("ecx")}&31)' if n == 'cl' else str(int(n, 0) & 31)
            x, y = read(g[0]), read(g[1]) if op[0] == 's' else read(g[0])
            return write(g[0], f'{"left" if op in ("rol", "shld") else "right"}({x},{y},{n})')
        if op == 'imul' and len(g) > 1: return write(g[0], f'({read(g[-2])})*({read(g[-1])})')
        if op in ('imul', 'mul', 'div', 'idiv') and size == 32:
            w.reg('eax'); w.reg('edx')
            t, c = ('i64', '(i64)(i32)') if op[0] == 'i' else ('u64', '(u64)')
            if op[-3:] == 'mul': return put(f'{{{t} w_={c}eax*{c}({read(g[0])});eax=(u32)w_;edx=(u32)(w_>>32);}}')
            return put(f'{{{t} w_=({t})((u64)edx<<32|eax),v_={c}({read(g[0])});eax=(u32)(w_/v_);edx=(u32)(w_%v_);}}')
        w.flags = before
        if op.startswith('set'): return write(g[0], f'(u32)({w.test(CC[op])})')
        if op == 'sahf': put(f'fa={w.reg("eax")}>>8&255;'); w.flags = 'sahf', 8; return
        name = arg.split()[0] if op.startswith('rep') else op
        n = {'b': 1, 'w': 2, 'd': 4}.get(name[-1])
        if name[:-1] in ('movs', 'stos', 'scas', 'cmps') and n and (op.startswith('rep') or name[:4] in ('movs', 'stos')):
            for r in ('eax', 'ecx', 'esi', 'edi'): w.reg(r)
            count = 'ecx' if op.startswith('rep') else '1'
            if name[:4] in ('movs', 'stos'):
                put(f'{name[:4]}{n}(s,edi,{"esi" if name[0] == "m" else "eax"},{count});edi+={count}*{n};'+(f'esi+={count}*{n};' if name[0] == 'm' else '')+('ecx=0;' if count == 'ecx' else ''))
                return
            if n > 1 or (name[0] == 's') != (op == 'repne'): raise Unsupported(op+arg)
            if w.flags[0] != 'none': w.store()
            put('while(ecx){'+('fa=eax&255;' if name[0] == 's' else 'fa=*M(s,esi++);')+f'fb=*M(s,edi++);ecx--;zf=fa==fb;cf=fa<fb;sf=(i8)(fa-fb)<0;of=((fa^fb)&(fa^(fa-fb)))>>7&1;if({"" if name[0] == "s" else "!"}zf)break;}}')
            w.flags = 'stored', 32
            return
        raise Unsupported(op)
    def save(w):
        w.put('SAVE')
        if w.floating:
            n = w.f.need+w.depth
            w.floats.update(range(n))
            w.put(''.join(f's->fp[base+{i}]=f{i};' for i in range(n))+f's->fpn=base+{n};')
    def load(w, a):
        w.put('LOAD')
        if w.floating:
            n = w.f.need+w.f.depth[a]
            w.floats.update(range(n))
            w.put(f'base=s->fpn-{n};'+''.join(f'f{i}=s->fp[base+{i}];' for i in range(n)))
    def jump(w, t):
        if w.live.get(t): w.store()
        return f'goto L_{t:x};'
    def needs_flags(w, a, first=True):
        while a in w.f.code:
            if a in w.labels and not first: return w.live.get(a, False)
            first = False
            n, op, arg = w.f.code[a]
            if op in CC or op in ('adc', 'sbb', 'rcr', 'rcl'): return True
            if op in ('add', 'sub', 'cmp', 'test', 'and', 'or', 'xor', 'inc', 'dec', 'neg', 'shl', 'shr', 'sar', 'imul', 'mul', 'sahf', 'call', 'ret', 'div', 'idiv', 'rol', 'ror', 'shld', 'shrd') or op.startswith('rep') and re.match('cmps|scas', arg): return False
            if op == 'jmp':
                return any(w.live.get(t) for t in (w.f.tables[a][1] if a in w.f.tables else [int(arg, 16)] if arg.startswith('0x') else []))
            a += n
        return False
    def direct(w, t): return t in functions and t not in rejected and t not in services
    def body(w):
        f, put = w.f, w.put
        order = sorted(a for a in f.code if a in f.depth)
        after = dict(zip(order, order[1:]))
        w.labels = {f.entry} | f.targets | f.returns | {a+f.code[a][0] for a in order if f.code[a][1] not in ('ret', 'jmp') and after.get(a) != a+f.code[a][0]}
        w.floating = f.need or f.left or any(f.depth.values())
        w.live = {}
        while more := [a for a in w.labels if not w.live.get(a) and a in f.code and w.needs_flags(a)]: w.live.update(dict.fromkeys(more, True))
        if any(w.live.get(a) for a in f.returns | {f.entry}): raise Unsupported('flags across a call')
        w.flags = 'none', 32
        for a in order:
            n, op, arg = f.code[a]
            next = a+n
            w.depth = f.depth[a]
            if a in w.labels:
                if a in f.returns or a == f.entry: put(f'E_{a:x}:;'); w.load(a)
                put(f'L_{a:x}:;')
                w.flags = 'stored', 32
            start = len(w.o)
            if a in hooks: w.save(); put(f'hook(s,{a}u);'); put('READ')
            try:
                if a in f.unknown or a in hooks and op.startswith('rep'): raise Unsupported(op)
                if op == 'call':
                    t = target(arg)
                    if t in crt or t == crt_sqrt and native(t, 0x100):
                        x = w.st(0)
                        put((f'{x}={x}<0?-__builtin_nan(""):__builtin_sqrt({x});' if t == crt_sqrt else f'{x}=x87({t}u,{x},0);')+f'goto L_{next:x};')
                    elif t not in alias and services.get(t) in constant:
                        pop, result = constant[services[t]]
                        put(f'{w.reg("eax")}={result}u;{w.reg("esp")}+={4*pop};goto L_{next:x};')
                    else:
                        if t is None: put(f't={w.read(arg)};')
                        put(f'{w.reg("esp")}-=4;*(u32u*)(stack+esp)={next}u;')
                        w.save()
                        put(f'{{u32 r_={f"f_{t:x}(s,{t}u)" if w.direct(t) else "call(s,t)"};if(r_!={next}u)return r_;}}' if t is None or w.direct(t) else f'return {t}u;')
                    w.flags = 'none', 32
                    if after.get(a) != next: put(f'goto E_{next:x};')
                    continue
                if op == 'ret':
                    put(f't=*(u32u*)(stack+{w.reg("esp")});esp+={4+int(arg or "0", 0)};')
                    w.save(); put('return t;')
                    continue
                if op == 'jmp':
                    if a in f.tables:
                        r, l = f.tables[a]
                        jumps = [w.jump(t) for t in l]
                        w.reg(r[:3])
                        put(f'switch({r}){{'+''.join(f'case {i}:{j}' for i, j in enumerate(jumps))+'default:__builtin_trap();}')
                    elif arg.startswith('0x') and int(arg, 16) in f.code: put(w.jump(int(arg, 16)))
                    else:
                        t = target(arg)
                        if t is None: put(f't={w.read(arg)};')
                        w.save()
                        put('return call(s,t);' if t is None else f'return f_{t:x}(s,{t}u);' if w.direct(t) else f'return {t}u;')
                    continue
                if op in CC and op[0] == 'j':
                    t = int(arg, 16)
                    put(f'zz={w.test(CC[op])};')
                    if w.live.get(t) or w.live.get(next): w.store()
                    put(f'if(zz)goto L_{t:x};')
                else: w.one(op, arg)
            except Unsupported:
                # Continue this path in the emulator. It has the registers,
                # but neither the flags nor the x87 stack.
                if f.need+f.depth[a] or w.needs_flags(a): raise
                del w.o[start:]
                w.depth = 0
                w.save(); put(f'return {a}u;')
                continue
            if next in w.labels:
                jump = w.jump(next)
                if after.get(a) != next or next in f.returns: put(jump)
        return w.text()
    def text(w):
        f, body = w.f, '\n'.join(w.o)
        used = [r for r in R32 if r in w.used]
        changed = [r for r in used if re.search(rf'\b{r}(=(?!=)|\+=|-=|\+\+|--)', body)]
        body = re.sub('(?m)^(LOAD|READ)$', ''.join(f'{r}=s->r[{R32.index(r)}];' for r in used), body)
        body = re.sub('(?m)^SAVE$', ''.join(f's->r[{R32.index(r)}]={r};' for r in changed), body)
        head = f'static u32 f_{f.entry:x}(State*restrict s,u32 pc){{\nu32 '+''.join(r+'=0,' for r in used)
        head += 'fa=0,fb=0,fr=0,fx=0,cf=0,zf=0,sf=0,of=0,pf=0,zz=0,t=0,sw=0,cw=s->cw,base=0;const u32 stack=s->map[11];\n'
        if w.floats: head += 'double '+','.join(f'f{i}=0' for i in range(max(w.floats)+1))+';\n'
        head += ''.join(f'u8*const m{i}=(u8*)(s->map[{modules[i][1] >> 20}]+{modules[i][1]}u);\n' for i in sorted(w.bases))
        cases = ''.join(f'case {r}u:goto E_{r:x};' for r in sorted(f.returns) if r in f.depth)
        return head+(f'if(pc!={f.entry}u)switch(pc){{{cases}}}\n' if cases else '')+f'goto E_{f.entry:x};\n{body}\n}}\n'

todo = [*crt]
while todo:
    e = todo.pop()
    if e in rejected or e not in functions or e == errno: continue
    rejected[e] = 'CRT math'
    todo += [t for _, op, arg in functions[e].code.values() if op in ('call', 'jmp') and (t := target(arg))]
output = {}
while True:
    before = len(rejected)
    for e, f in functions.items():
        if e in rejected: continue
        if f.native:
            output[e] = f'static u32 f_{e:x}(State*restrict s,u32 pc){{u32u*a=(u32u*)(s->map[11]+s->r[4]);u32 r=a[0],d=a[1],n=a[3];if(n)__builtin_memmove(M(s,d),M(s,a[2]),n);s->r[0]=d;s->r[4]+=4;return r;}}\n'
            continue
        try: output[e] = Writer(f).body()
        except Unsupported as error: rejected[e] = str(error)
    if len(rejected) == before: break
use = [e for e in functions if e not in rejected]

runtime = '''
typedef unsigned char u8;typedef unsigned short u16;typedef unsigned u32;typedef unsigned long long u64;
typedef signed char i8;typedef short i16;typedef int i32;typedef long long i64;
#define ANY __attribute__((aligned(1),may_alias))
typedef u8 u8u;typedef u16 ANY u16u;typedef u32 ANY u32u;typedef i16 ANY i16u;typedef i32 ANY i32u;typedef i64 ANY i64u;typedef float ANY f32u;typedef double ANY f64u;
/* web/aot.js knows this layout. map holds host address minus guest address for each MiB. */
typedef struct{u32 r[8],cw,fpn,mask,pad[5];double fp[32];u32 map[4096],index[];}State;
#define IMPORT(n) __attribute__((import_module("env"),import_name(#n)))
IMPORT(hook) void hook(State*s,u32 pc); /* may change the registers and the guest memory */
IMPORT(x87) double x87(u32 op,double x,double y); /* 1 sin, 2 cos, 3 tan, 4 atan2 or the address of a CRT function */
static inline u8*M(const State*restrict s,u32 a){return (u8*)(a+s->map[a>>20]);}
#define P(x) ((cw&0x300)?(x):(double)(float)(x))
static inline u32 left(u32 a,u32 b,u32 n){return n?a<<n|b>>(32-n):a;}
static inline u32 right(u32 a,u32 b,u32 n){return n?a>>n|b<<(32-n):a;}
static inline double rounded(double x,u32 cw){switch(cw>>10&3){case 0:return __builtin_rint(x);case 1:return __builtin_floor(x);case 2:return __builtin_ceil(x);}return __builtin_trunc(x);}
static inline i64 integer64(double x){return x>=-9223372036854775808.0&&x<9223372036854775808.0?(i64)x:(i64)(1ull<<63);}
static inline i32 integer32(double x){return x>=-2147483648.0&&x<2147483648.0?(i32)x:(i32)(1u<<31);}
static inline i16 integer16(double x){return x>=-32768.0&&x<32768.0?(i16)x:(i16)0x8000;}
#define STRING(z,t) static inline void movs##z(State*s,u32 d,u32 a,u32 n){if(!n)return;u8*D=M(s,d),*A=M(s,a);n*=z;\\
 if((u32)(D-A)<n)for(u32 i=0;i<n;i+=z)*(t*)(D+i)=*(t*)(A+i);else __builtin_memmove(D,A,n);}\\
static inline void stos##z(State*s,u32 d,u32 v,u32 n){if(!n)return;t*D=(t*)M(s,d);\\
 if((t)v==(t)((v&255)*0x1010101u))__builtin_memset(D,(int)(v&255),n*z);else for(u32 i=0;i<n;i++)D[i]=(t)v;}
STRING(1,u8u) STRING(2,u16u) STRING(4,u32u)
'''
code = [runtime]
code += [f'static u32 f_{e:x}(State*restrict s,u32 pc);\n' for e in use]
code += ['static u32 enter(State*s,u32 id,u32 pc){switch(id){\n']
code += [f'case {i}:return f_{e:x}(s,'+(f'pc=={alias[e]}u?{e}u:pc' if e in alias else 'pc')+');\n' for i, e in enumerate(use)]
code += ['''}return pc;}
static __attribute__((noinline)) u32 call(State*restrict s,u32 pc){
 for(u32 h=(pc*2654435761u)>>12;;h++){u32*e=&s->index[(h&s->mask)*2];if(e[0]==pc)return enter(s,e[1],pc);if(!e[0])return pc;}
}
/* Runs until the program counter leaves the translated code. */
__attribute__((export_name("run"))) u32 run(State*s,u32 pc){
 for(;;){
  u32 h=(pc*2654435761u)>>12,*e;
  while(e=&s->index[(h&s->mask)*2],e[0]&&e[0]!=pc)h++;
  if(!e[0])return pc;
  pc=enter(s,e[1],pc);
 }
}
''']
code += [output[e] for e in use]
(work/'aot.c').write_text(''.join(code))

# ---- entry points for web/aot.js, kept in a custom section
entry, stops = {}, set()
for i, e in enumerate(use):
    f = functions[e]
    entry.setdefault(alias.get(e, e), i)
    if e not in alias: stops.add(e)
    for r in f.returns:
        if r in f.depth: entry.setdefault(r, i)
    for r, arg in f.calls:
        # The emulator can return here from a callee that is not translated.
        t = target(arg)
        if r in f.depth and (t is None or t not in services and t in rejected and t not in crt): stops.add(r)
words = [len(entry), len(stops), *[x for p in entry.items() for x in p], *sorted(stops), *sorted(hooks)]
section = struct.pack(f'<{len(words)}I', *words)

clang = os.environ.get('CLANG', 'clang')
subprocess.run([clang, '--target=wasm32', '-Oz', '-mbulk-memory', '-mnontrapping-fptoint', '-msign-ext', '-nostdlib', '-ffreestanding',
    '-ffp-contract=off', '-fno-strict-aliasing', '-fwrapv', '-w', '-c', str(work/'aot.c'), '-o', str(work/'aot.o')], check=True)
sysroot = Path(subprocess.check_output(['rustc', '--print', 'sysroot'], text=True).strip())
linker = next(sysroot.glob('lib/rustlib/*/bin/rust-lld'))
# Emscripten leaves the first KiB of the CPU's memory unused. The few constant
# tables that clang makes for switches go there.
subprocess.run([str(linker), '-flavor', 'wasm', '--import-memory', '--no-entry', '--stack-first', '-z', 'stack-size=0', '--global-base=64',
    '--export=run', '--gc-sections', '--strip-all', str(work/'aot.o'), '-o', str(work/'aot.wasm')], check=True,
    env={**os.environ, 'DYLD_FALLBACK_LIBRARY_PATH': str(sysroot/'lib'), 'LD_LIBRARY_PATH': str(sysroot/'lib')})
wasm = (work/'aot.wasm').read_bytes()
def leb(n):
    out = b''
    while n > 127: out += bytes([n & 127 | 128]); n >>= 7
    return out+bytes([n])
at = 8
while at < len(wasm):
    kind, at, size, shift = wasm[at], at+1, 0, 0
    while True:
        b = wasm[at]; at += 1
        size |= (b & 127) << shift; shift += 7
        if b < 128: break
    if kind == 11:
        # one active segment: flags, i32.const address, end, length
        if at+size > len(wasm) or 64+size >= 1024: raise SystemExit('Constant data does not fit')
    at += size
name = b'\x07entries'
wasm += b'\x00'+leb(len(name)+len(section))+name+section
(web/'web/aot.wasm').write_bytes(wasm)
print(len(use), 'functions', sum(len(functions[e].code) for e in use), 'instructions', len(wasm), 'bytes')
print('emulated:', *('%x %s;' % x for x in sorted(rejected.items())))
if '--keep' in sys.argv: print(work)
else: shutil.rmtree(work)
