// The fixed game modules, translated to WebAssembly by tools/aot.py. The
// translated code works directly in the CPU emulator's memory and leaves at
// every host service, so the host sees the same registers and guest stack.
// The emulator continues wherever a function has no translation.
const SLOTS=0x10000, FLOATS=64, MAP=FLOATS+256, INDEX=MAP+16384; // State in tools/aot.py
const STUB=0x570000, VALUES=STUB+0x800, ERRNO=0x43ad70;
const memory=(op,address)=>[...op,address&255,address>>>8&255,address>>>16&255,address>>>24];
const LOAD=[0xdd,0x05], STORE=[...memory([0xdd,0x1d],VALUES+16),15,11];
// FPTAN and a call of a CRT function run in the emulator.
const helpers=[[0xd9,0xf2,0xdd,0xd8],[0xff,0xd0]].map(code=>[...memory(LOAD,VALUES),...code,...STORE]);

export async function createAOT(cpu,wasm,math) {
    const module=await WebAssembly.compile(wasm);
    const table=new Uint32Array(WebAssembly.Module.customSections(module,'entries')[0]);
    const count=table[0], entries=table.subarray(2,2+2*count);
    const stops=table.subarray(2+2*count,2+2*count+table[1]), hooks=new Set(table.subarray(2+2*count+table[1]));
    const known=new Set();
    for(let i=0;i<count;i++)known.add(entries[2*i]);
    const regs=cpu.registers()>>>2;
    const state=(cpu.malloc(INDEX+SLOTS*8+16)+15)&~15, s=state>>>2;
    let I,F,control,done;
    const view=()=>{
        if(I?.buffer===cpu.memory.buffer)return;
        I=new Uint32Array(cpu.memory.buffer);
        F=new Float64Array(cpu.memory.buffer);
    };
    const publish=()=>{for(let i=0;i<8;i++)I[regs+2*i]=I[s+i];};
    const adopt=()=>{for(let i=0;i<8;i++)I[s+i]=I[regs+2*i];};
    const env={
        memory:cpu.memory,
        hook(_,pc){
            if(pc===done){done=0;return;}
            publish();
            cpu.fire(pc);
            view();
            adopt();
        },
        x87(op,x,y){
            // The sign keeps this from being a tail call: Safari's engine loses
            // the caller's state when one leads from WASM back into WASM.
            if(op<5&&op!==3)return +math(op,x,y);
            const p=cpu.translate(VALUES,24)>>>3, n=op===3?0:1;
            F[p]=x;
            I[regs]=op;I[regs+8]=STUB+0x7f0;
            const end=STUB+n*32+helpers[n].length-2;
            for(let pc=STUB+n*32;(pc=cpu.emu_start(pc))!==end;){
                // Outside the domain the CRT asks for the address of errno.
                // Nothing reads it after math, so any free cell will do.
                if(pc!==ERRNO)throw new Error('x87 helper stopped at 0x'+pc.toString(16));
                view();
                pc=I[cpu.translate(I[regs+8],4)>>>2];
                I[regs+8]+=4;I[regs]=VALUES+24;
            }
            view();
            return F[p+2];
        }
    };
    const {exports}=await WebAssembly.instantiate(module,{env});
    return {
        has:pc=>known.has(pc),
        // Call after every change of the guest memory map.
        remap() {
            view();
            const map=s+(MAP>>>2), mapped=new Map();
            for(let i=0;i<4096;i++){
                const at=cpu.find(i*0x100000);
                if(at>=0)mapped.set(i,at-i*0x100000);
            }
            // A field can lie just outside the MiB of its base register. All
            // other addresses lead past the end of the memory and trap.
            for(let i=0;i<4096;i++)I[map+i]=mapped.get(i)??mapped.get(i-1)??mapped.get(i+1)??0xf0000000-i*0x100000;
        },
        // Call once the guest memory is mapped. Returns the addresses where
        // the emulator has to stop and hand over.
        install() {
            for(const pc of cpu.hooks.keys())if(!hooks.has(pc))throw new Error('No translated hook at 0x'+pc.toString(16));
            // The translated code cannot take over values on the x87 stack.
            if(cpu.reg_read('FPSW')&0x3800)throw new Error('x87 stack in use');
            view();
            I.fill(0,s,s+(INDEX>>>2)+SLOTS*2);
            I[s+10]=SLOTS-1;
            const index=s+(INDEX>>>2);
            this.remap();
            for(let i=0;i<count;i++){
                let slot=Math.imul(entries[2*i],2654435761)>>>12;
                while(I[index+(slot&SLOTS-1)*2])slot++;
                I[index+(slot&SLOTS-1)*2]=entries[2*i];
                I[index+(slot&SLOTS-1)*2+1]=entries[2*i+1];
            }
            cpu.mem_map(STUB,4096);
            helpers.forEach((code,i)=>cpu.mem_write(STUB+i*32,code));
            cpu.translated=hooks;
            return [...stops,...helpers.map((code,i)=>STUB+i*32+code.length-2)];
        },
        run(pc) {
            view();
            if(pc!==done)done=0;
            adopt();
            I[s+8]=control??=cpu.reg_read('FPCW');
            pc=exports.run(state,pc)>>>0;
            view();
            publish();
            if(I[s+8]!==control)cpu.reg_write('FPCW',control=I[s+8]);
            if(I[s+9])throw new Error('x87 stack at 0x'+pc.toString(16));
            return pc;
        },
        // The emulator stopped at pc. It has already called the hook there,
        // and it may have changed the control word.
        emulated(pc) {control=undefined;done=pc;}
    };
}
