// WALK3D may reject a sliding door before testing its distance: both
// endpoints can be outside the view cone even during physical contact
// (e.g. after backing or strafing into the reverse side of a door).
// Retry the panel hit on the preceding step through the regular door
// detector. Never change a wall, a lock, a timer or a player coordinate.
export function installDoorRetry(cpu) {
    const base=0x10700000;
    let view, retry=-1;
    const refresh=()=>{
        const buf=cpu.getHeap().buffer;
        if(view?.buffer!==buf)view=new DataView(buf);
    };
    const at=p=>cpu.translate(p,4);
    const i=p=>view.getInt32(at(base+p),true);
    const short=p=>view.getInt16(at(p),true);
    const byte=p=>view.getInt8(at(p));
    const ordinary=t=>t===1||t===2||t===60;

    function contact(){
        const movement=i(0x11fad8);
        if(!i(0x1639d0) || movement<1 || movement>4 || !i(0x163bc8) ||
           i(0x163bc0) || i(0x163a54) || i(0x163a84) || i(0x163a88) ||
           i(0x15ad04) || i(0x66878) || i(0x155ca0)!==-1 || i(0xf410c)!==-1 ||
           i(0x15451c)===-1 || i(0x3b244)!==-1 || i(0xf0a18)!==-1)return -1;
        const wall=i(0xf5f58), faces=i(0x678f0), area=i(0xf0a28);
        if(!faces || wall<0 || wall>=i(0x163b30) || area<0 || area>=128)return -1;
        const panel=faces+wall*128, type=short(panel+36);
        if(byte(panel+33)!==area && byte(panel+34)!==area)return -1;
        if(ordinary(type))return wall;
        // Sliding leaves have type 5 and the same door link and sectors
        // as their owner. Never consider locked types 61/62 or ordinary walls.
        if(type!==5 || byte(panel+104)<0)return -1;
        for(let k=1;k<=2 && k<=wall;k++){
            const face=panel-128*k;
            if(ordinary(short(face+36)) && byte(face+104)===byte(panel+104) &&
               short(face+33)===short(panel+33))return wall-k;
        }
        return -1;
    }
    // Read the collision result before the next normal 3D step clears it.
    cpu.hook(0x1071e020,()=>{
        refresh();
        retry=contact();
    });
    cpu.hook(0x1071b41e,()=>{
        if(retry<0)return;
        refresh();
        const id=view.getInt32(at(cpu.reg_read('ESP')+0x20),true);
        if(id!==retry)return;
        retry=-1;
        // At TEST EAX,EAX only, mark the first endpoint as in view
        // if the ordinary FOV check would skip both. The original module
        // then applies its own height, distance, state and sector checks.
        const a=cpu.reg_read('EAX')|0,b=cpu.reg_read('EDX')|0;
        if((a<0&&b<0)||(a>0&&b>0)||(a===2&&b!==0)||(b===2&&a!==0)){
            cpu.reg_write('EAX',0);
        }
    });
}
