// Replace only the bubble sort passes of NGI32!rsOpenLib. The original
// module initializes both arrays before this point, then performs its own
// final verification pass and installs the sorted index. Preserve raw byte
// ordering and stability for duplicate, null-terminated 12-byte filenames.
export function installArchiveSort(cpu) {
    cpu.assist(0x1000c72b,()=>{
        const n=cpu.reg_read('EDI');
        if(n<24 || n>65535)return;
        const names=cpu.reg_read('ESI')+0x38;
        const pointerTable=cpu.reg_read('EBX'), indexTable=cpu.reg_read('EBP');
        const records=cpu.mem_read(names,n*64);
        const order=Uint32Array.from({length:n},(_,i)=>i);
        order.sort((a,b)=>{
            const x=a*64,y=b*64;
            for(let j=0;j<12;j++){
                const l=records[x+j],r=records[y+j];
                if(l!==r)return l-r;
                if(!l)break;
            }
            return a-b;
        });
        const pointers=order.map(i=>names+i*64);
        cpu.mem_write(pointerTable,new Uint8Array(pointers.buffer));
        cpu.mem_write(indexTable,new Uint8Array(order.buffer));
    });
}
