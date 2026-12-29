// Original ASCII object data read by the mesh loader (004355f0). Fast-path
// the plain decimal %f and %f %f when the whole record is already buffered.
// All refills, other call sites and formats stay in the game's CRT.
export const scanfPC = 0x4397d0;
const f32=new Float32Array(1), word=new Uint32Array(f32.buffer);
const floatBytes=new Uint8Array(f32.buffer);
const one=/^[ \r\n\t]*([+-]?\d+(?:\.\d+)?)(?=[ \r\n\t])/;
const two=/^[ \r\n\t]*([+-]?\d+(?:\.\d+)?)[ \r\n\t]+([+-]?\d+(?:\.\d+)?)(?=[ \r\n\t])/;
export function floats(text,multi) {
    return (multi?two:one).exec(text);
}
export function scanCall(cpu) {
    const sp=cpu.reg_read('ESP');
    const [next,file,fmt,to,to2]=new Uint32Array(cpu.mem_read(sp,20).buffer);
    if (next>=0x4355f0 && next<0x435e00 && (fmt===0x44b9a4 || fmt===0x44b98c) && file>=0x44e4b8 && file<=0x44e718) {
        const view=cpu.mem_read(file,8);
        const info=new Uint32Array(view.buffer);
        const [ptr,count]=info;
        if(ptr && count>1 && count<=4096){
            const text=String.fromCharCode(...cpu.mem_read(ptr,Math.min(count,64)));
            const m=floats(text,fmt===0x44b98c);
            if(m){
                f32[0]=Number(m[1]);cpu.mem_write(to,floatBytes);
                if(m[2]!==undefined){f32[0]=Number(m[2]);cpu.mem_write(to2,floatBytes);}
                const advance=m[0].length;
                info[0]+=advance;info[1]-=advance;
                cpu.mem_write(file,view);
                cpu.reg_write('EAX',m.length-1);
                cpu.reg_write('EDX',word[0]);
                const lock=0x44bca8+4*(28+((file-0x44e4b8)>>5));
                cpu.reg_write('ECX',new Uint32Array(cpu.mem_read(lock,4).buffer)[0]);
                cpu.reg_write('ESP',sp+4);
                return next;
            }
        }
    }
    // Reproduce the overwritten 5-byte prologue "push esi; mov esi,[esp+8]".
    cpu.mem_write(sp-4,new Uint8Array(new Uint32Array([cpu.reg_read('ESI')]).buffer));
    cpu.reg_write('ESP',sp-4);cpu.reg_write('ESI',file);
    return scanfPC+5;
}
