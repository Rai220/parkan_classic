// TCI in the WebAssembly build cannot translate some of the game's very
// long linear x86 blocks. Insert boundaries in the private, relocated
// guest image only. A pair of relative jumps runs the same straight-line
// instruction(s) out of line, preserving registers, flags and stack.
import { cuts } from './blocks.js';
export function splitGuestBlocks(cpu, exits){
    const scratch=0x510000, stride=32;
    const bytes=Math.ceil(cuts.length/2*stride/4096)*4096;
    cpu.mem_map(scratch,bytes);
    const exclusions=new Set(exits);
    function jump(from,to){
        const op=new Uint8Array(5);
        op[0]=0xe9;
        new DataView(op.buffer).setInt32(1,to-(from+5),true);
        cpu.mem_write(from,op);
    }
    for(let i=0;i<cuts.length;i+=2){
        const start=cuts[i],size=cuts[i+1],to=scratch+stride*i/2;
        if(size<5||size+5>stride)throw new Error('Invalid guest boundary');
        let skip=false;
        for(let j=-1;j<size;++j)if(exclusions.has(start+j))skip=true;
        if(skip)continue;
        cpu.mem_write(to,cpu.mem_read(start,size));
        jump(to+size,start+size);
        jump(start,to);
    }
}
