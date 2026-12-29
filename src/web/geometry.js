// Fast paths for the two original mesh readers. Both use a buffered CRT
// fscanf. Leave refills, partial numbers and all other files to the guest.
export const scanfPC=0x4397d0;
const walkScanPC=0x1072dde0;
const one=/^[ \r\n\t]*([+-]?\d+(?:\.\d+)?)(?=[ \r\n\t])/;
const two=/^[ \r\n\t]*([+-]?\d+(?:\.\d+)?)[ \r\n\t]+([+-]?\d+(?:\.\d+)?)(?=[ \r\n\t])/;
const integer=/^[ \r\n\t]*([+-]?\d{1,9})(?=[ \r\n\t])/;
const name=/^[ \r\n\t]*([!-~]{1,14})(?=[ \r\n\t])/;
export function floats(text,multi){return (multi?two:one).exec(text)}

const views=new WeakMap();
function memory(cpu){
    const heap=cpu.getHeap();
    let view=views.get(cpu);
    if(view?.buffer!==heap.buffer){view=new DataView(heap.buffer);views.set(cpu,view)}
    return view;
}
function read(cpu,addr){return memory(cpu).getUint32(cpu.translate(addr,4),true)}
function write(cpu,addr,n){memory(cpu).setUint32(cpu.translate(addr,4),n,true)}

function scan(cpu,sp,file,fmt,walk){
    const next=read(cpu,sp);
    let pattern;
    if(walk){
        if(next<0x107085c0 || next>=0x10708d00 || file<0x1073c158 || file>0x1073c558)return 0;
        pattern=fmt===0x1073ade0?one:fmt===0x1073adc8?two:fmt===0x1073ade4?integer:fmt===0x1073adc4?name:null;
    }else{
        if(next<0x4355f0 || next>=0x435e00 || file<0x44e4b8 || file>0x44e718)return 0;
        pattern=fmt===0x44b9a4?one:fmt===0x44b98c?two:fmt===0x4478bc?integer:fmt===0x4478cc?name:null;
    }
    if(!pattern)return 0;
    const ptr=read(cpu,file),count=read(cpu,file+4);
    if(!ptr || count<=1 || count>4096)return 0;
    const n=Math.min(count,64),p=cpu.translate(ptr,n);
    const text=String.fromCharCode(...cpu.getHeap().subarray(p,p+n));
    const m=pattern.exec(text);
    if(!m)return 0;
    const used=m[0].length,items=m.length-1;
    const dv=memory(cpu);
    let dst=read(cpu,sp+12),edx;
    if(pattern===name){
        const a=cpu.translate(dst,m[1].length+1);
        for(let i=0;i<m[1].length;i++)dv.setUint8(a+i,m[1].charCodeAt(i));
        dv.setUint8(a+m[1].length,0);
        edx=dst+m[1].length;
    }else if(pattern===integer){
        write(cpu,dst,Number(m[1]));
        edx=((count-used)&~255)|1;
    }else{
        for(let i=1;i<=items;i++){
            if(i===2)dst=read(cpu,sp+16);
            dv.setFloat32(cpu.translate(dst,4),Number(m[i]),true);
        }
        edx=read(cpu,dst);
    }
    write(cpu,file,ptr+used);
    write(cpu,file+4,count-used);
    // PARKAN's CRT unlocks its FILE after reading. WALK3D's single-thread
    // version leaves the conversion count in CL and the final value in EDX.
    const lock=0x44bca8+4*(28+((file-0x44e4b8)>>5));
    cpu.reg_write('ECX',walk?(pattern===name?1:(dst&~255)|items):read(cpu,lock));
    cpu.reg_write('EDX',edx);
    cpu.reg_write('EAX',items);
    cpu.reg_write('ESP',sp+4);
    return next;
}

export function scanCall(cpu,pc=scanfPC){
    const sp=cpu.reg_read('ESP');
    const file=read(cpu,sp+4),fmt=read(cpu,sp+8);
    const next=scan(cpu,sp,file,fmt,pc===walkScanPC);
    if(next)return next;
    if(pc===walkScanPC){
        // mov ecx,[esp+8]
        cpu.reg_write('ECX',fmt);
        return walkScanPC+4;
    }
    // push esi / mov esi,[esp+8]
    write(cpu,sp-4,cpu.reg_read('ESI'));
    cpu.reg_write('ESP',sp-4);cpu.reg_write('ESI',file);
    return scanfPC+5;
}

// Both loaders look for a material by a 15-byte case-insensitive name, then
// by handle. Skip only the failed comparisons. The final iteration runs in
// the guest, including its normal miss path and any new material creation.
const fold=c=>c>=65 && c<=90 ? c+32 : c;
function material(cpu,needle,n,walk){
    if(n<2 || n>500 || read(cpu,walk?0x10863ca8:0x4bc100))return 0;
    const bytes=cpu.getHeap(),p=cpu.translate(needle,15);
    const table=cpu.translate(walk?0x107f4160:0x4ad0d0,15*n);
    for(let i=0;i<n-1;i++){
        for(let j=0;j<15;j++){
            const a=bytes[table+i*15+j],b=bytes[p+j];
            if(a!==b && fold(a)!==fold(b))break;
            if(!b)return i;
            if(j===14)return 0;
        }
    }
    return n-1;
}

export function installMeshLoaders(cpu,shortcuts){
    shortcuts.set(walkScanPC,()=>scanCall(cpu,walkScanPC));
    cpu.assist(0x43908c,()=>crlf(cpu));
    cpu.assist(0x1072ff3c,()=>crlf(cpu));
    cpu.assist(0x107097e7,()=>weld(cpu));
    cpu.assist(0x435c1f,()=>{
        const bp=cpu.reg_read('EBP');
        write(cpu,bp-0x60,material(cpu,bp-0x14,read(cpu,0x4b3488),false));
    });
    cpu.assist(0x435c8a,()=>{
        const bp=cpu.reg_read('EBP'),n=read(cpu,0x4b3488),key=read(cpu,bp-0x28);
        if(n<2 || n>500)return;
        let i=0;
        while(i<n-1 && read(cpu,0x4aee28+i*4)!==key)i++;
        write(cpu,bp-0x60,i);
    });
    cpu.assist(0x10708ad9,()=>{
        const i=material(cpu,cpu.reg_read('ESP')+0x50,cpu.reg_read('EDX'),true);
        if(i)cpu.reg_write('EAX',i);
    });
    for(const [pc,count] of [[0x107219ae,0x10863bc4],[0x10722a0d,0x1085ad0c]]){
        cpu.assist(pc,()=>{
            if(cpu.reg_read('EAX'))return;
            const i=material(cpu,cpu.reg_read('ESP')+0x50,read(cpu,count),true);
            if(i){cpu.reg_write('EAX',i);cpu.reg_write('ESI',i)}
        });
    }
}

// WALK3D!100097c0 welds identical positions by redirecting face indices.
// Each later index can only be replaced by its earliest equal vertex, so
// form the remap once. Run the final comparison in the guest to preserve
// the original x87 status word, registers and stack at the return address.
function weld(cpu){
    if(cpu.reg_read('EDX'))return;
    const n=cpu.reg_read('EAX'),model=cpu.reg_read('ECX');
    if(n<3 || n>2048)return;
    const vertices=read(cpu,model+0x28),faces=read(cpu,model+0x30),m=read(cpu,model+0x2c);
    if(!vertices || !faces || m<1 || m>8192 || ((vertices|faces)&3))return;
    const v=new Float32Array(cpu.getHeap().buffer,cpu.translate(vertices,n*32),n*8);
    const f=new Int32Array(cpu.getHeap().buffer,cpu.translate(faces,m*76),m*19);
    for(let i=0;i<n*8;i+=8)if(!Number.isFinite(v[i]+v[i+1]+v[i+2]))return;
    for(let i=0;i<m*19;i+=19)if(f[i]<0 || f[i]>8)return;
    const index=new Uint16Array(n);
    for(let i=0;i<n;i++){
        const a=i*8;
        let j=0;
        for(;j<i;j++){
            const b=j*8;
            if(v[a]===v[b] && v[a+1]===v[b+1] && v[a+2]===v[b+2])break;
        }
        index[i]=j;
    }
    for(let i=0;i<m*19;i+=19){
        for(let j=i+1;j<=i+f[i];j++){
            if(f[j]>=0 && f[j]<n)f[j]=index[f[j]];
        }
    }
    const sp=cpu.reg_read('ESP');
    cpu.reg_write('EDX',n-2);
    write(cpu,sp+0x14,n-2);
    write(cpu,sp+0x18,(n-2)*32);
}

// Same text-mode CRT in both modules. Translate CRLF in complete spans of
// each refill. Keep the final bytes, EOF (Ctrl-Z), and boundary read-ahead
// in the original loop, where the stream flags and file cursor live.
function crlf(cpu){
    const start=cpu.reg_read('EDI'),size=cpu.reg_read('EBP')-start;
    if(size<8 || size>4096 || cpu.reg_read('ESI')!==start)return;
    const bytes=cpu.getHeap(),p=cpu.translate(start,size);
    let i=0,j=0;
    while(i<size-2 && bytes[p+i]!==26){
        if(bytes[p+i]===13 && bytes[p+i+1]===10)i++;
        bytes[p+j++]=bytes[p+i++];
    }
    cpu.reg_write('EDI',start+i);
    cpu.reg_write('ESI',start+j);
}
