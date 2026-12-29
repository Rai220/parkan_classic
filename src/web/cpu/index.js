// Browser backend for the verified 32-bit Parkan modules. One private WASM
// instance per game. No fetch, DOM access, or native APIs are required.
import MUnicorn from './unicorn-x86.js';

export async function createCPU({wasm}={}) {
    const U = await MUnicorn(wasm ? {wasmBinary:wasm} : {});
    const uc = new U.Unicorn(U.ARCH_X86,U.MODE_32);
    const engine = U.getValue(uc.handle_ptr,"*");
    const cell = U._malloc(8);
    const regions = [], callbacks = [];
    const exits = new Map(), hooks = new Map();
    let last, closed=false;
    function check(status,stage) {
        if(status) throw new Error(stage+": "+U.strerror(status));
    }
    function reg(k) {
        if(typeof k==="number")return k;
        const n = U["X86_REG_"+k.toUpperCase()];
        if(!n)throw new Error('Unknown x86 register '+k);
        return n;
    }
    function translate(addr,size) {
        if(closed)throw new Error('CPU closed');
        const end = addr+size;
        if(last && addr>=last.start && end<=last.stop)return last.base+addr;
        for(const m of regions){
            if(addr>=m.start && end<=m.stop){
                last=m;
                return m.base+addr;
            }
        }
        throw new RangeError('Guest memory 0x'+addr.toString(16)+' + '+size);
    }
    // Host address of the general registers. Unicorn keeps each in 64 bits, in
    // the order EAX, ECX, EDX, EBX, ESP, EBP, ESI, EDI.
    function registers() {
        const names=['EAX','ECX','EDX','EBX','ESP','EBP','ESI','EDI'];
        const before=names.map(k=>cpu.reg_read(k)), marks=names.map((_,i)=>0x5ac30f11+i*0x01230457);
        const write=values=>names.forEach((k,i)=>cpu.reg_write(k,values[i]));
        const words=new Uint32Array(U.HEAPU8.buffer);
        const matches=(at,values)=>values.every((n,i)=>words[at+2*i]===n);
        write(marks);
        let at=words.indexOf(marks[0]);
        while(at>=0 && !matches(at,marks))at=words.indexOf(marks[0],at+1);
        write(before);
        if(at<0 || !matches(at,before))throw new Error('CPU registers not found');
        return at*4;
    }
    const cpu={
        registers,hooks,memory:U.wasmMemory,malloc:n=>U._malloc(n),
        getHeap(){return U.HEAPU8;},
        translate,
        find(addr) {
            const m=regions.find(m=>addr>=m.start && addr<m.stop);
            return m?m.base+addr:-1;
        },
        mem_map(addr,size,perms=U.PROT_ALL) {
            addr=Number(addr)>>>0; size=Number(size);
            if(closed || !size || size%4096 || addr%4096 || addr+size>0x100000000)
                throw new RangeError('Invalid guest mapping');
            const oldEnd=U.HEAPU8.byteLength;
            const alloc=U._malloc(size+4095);
            if(!alloc)throw new Error('Insufficient WASM memory');
            const p=Math.ceil(alloc/4096)*4096;
            const err=U._uc_mem_map_ptr(engine,BigInt(addr),BigInt(size),perms,p);
            if(err){U._free(alloc);check(err,'map');}
            // Fresh linear memory is zeroed, but an allocator can return
            // a previously used page. Explicitly initialize PE sections.
            // New WASM pages are zero-initialized. Clear only recycled bytes.
            if(p<oldEnd) U.HEAPU8.fill(0,p,Math.min(oldEnd,p+size));
            regions.push({start:addr,stop:addr+size,base:p-addr,alloc});
        },
        mem_read_into(addr,view) {
            const n=view.byteLength;
            if(n){
                const p=translate(Number(addr)>>>0,n);
                view.set(U.HEAPU8.subarray(p,p+n));
            }
            return view;
        },
        mem_read(addr,size) {
            return cpu.mem_read_into(addr,new Uint8Array(Number(size)));
        },
        mem_write(addr,bytes) {
            if(bytes.length)U.HEAPU8.set(bytes,translate(Number(addr)>>>0,bytes.length));
        },
        reg_write(k,value) {
            U.setValue(cell,Number(value)>>>0,'i32');
            check(U._uc_reg_write(engine,reg(k),cell),'write register');
        },
        reg_read(k) {
            U.setValue(cell,0,'i32');
            check(U._uc_reg_read(engine,reg(k),cell),'read register');
            return U.getValue(cell,'i32')>>>0;
        },
        // Run fn before the instruction at addr. It may read and change the
        // guest memory and the eight general registers. The translated modules
        // call it too, see web/aot.js. Run tools/aot.py after adding a hook.
        hook(addr,fn) {
            const pc=Number(addr)>>>0;
            if(cpu.translated && !cpu.translated.has(pc))
                throw new Error('No translated hook at 0x'+pc.toString(16));
            if(hooks.has(pc)){hooks.get(pc).push(fn);return;}
            hooks.set(pc,[fn]);
            cpu.assist(pc,()=>cpu.fire(pc));
        },
        fire(pc) {for(const fn of hooks.get(pc)??[])fn(cpu);},
        // A hook that only saves the emulator work. The guest state afterwards
        // is the same without it, so the translated modules leave it out.
        assist(addr,fn) {
            const pc=Number(addr)>>>0;
            callbacks.push(uc.hook_add(U.HOOK_CODE,()=>fn(cpu),null,pc,pc));
        },
        // This WASM build omits uc_ctl. In the private guest copy only,
        // place UD2 at each host stub. Unicorn leaves EIP at that address.
        // Unrelated invalid instructions remain fatal.
        setExits(addresses) {
            for(const [addr,old] of exits)cpu.mem_write(addr,old);
            exits.clear();
            for(const a of addresses){
                const pc=Number(a)>>>0;
                if(exits.has(pc))continue;
                exits.set(pc,cpu.mem_read(pc,2));
                cpu.mem_write(pc,[15,11]);
            }
        },
        emu_start(addr,until=0,timeout=0,count=0) {
            if(closed)throw new Error('CPU closed');
            const r=U._uc_emu_start(engine,BigInt(Number(addr)>>>0),BigInt(Number(until)>>>0),BigInt(timeout),count);
            const pc=cpu.reg_read(U.X86_REG_EIP);
            if(r && !(r===U.ERR_INSN_INVALID && exits.has(pc)))
                check(r,'run at 0x'+pc.toString(16));
            return pc;
        },
        emu_stop() {check(U._uc_emu_stop(engine),'stop');},
        close(){
            if(closed)return;
            closed=true;
            for(const h of callbacks)uc.hook_del(h);
            uc.close();
            for(const m of regions)U._free(m.alloc);
            U._free(cell);
            U._free(uc.handle_ptr);
            callbacks.length=0;regions.length=0;exits.clear();last=null;
        }
    };
    return cpu;
}
