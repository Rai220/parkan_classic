// One worker owns one campaign. DOM, audio and persistent storage stay on
// the main thread. Only finished 640x480 frames and small events cross over.
import {camera} from './scene.js';
import {engine} from './engine.js';
import {audioImports} from './sound/worker.js';

let game, smooth=false, running=false, clock=0, tick=0, pendingVideo='', dialog='', flags=0;
let waiting='',level='',heading='',booting=null,opened=false,saving=false,scheduled,lastTime=0, samples=0, next=0;
let queue=[], lastPoint=[320,212], buttons=0, selected=-1;
// The extra web control sits between About and Quit. Park the software
// pointer beneath the top edge of the button while the browser owns it.
const controlsRow=4;
const cockpitRows=[[380,113],[320,147],[320,181],[320,215],[320,229],[320,266]];
// Reuse the full-resolution transfer buffers across frames. Two sets are
// normally in flight, one in the renderer and one in this worker.
const pool=[], frameBytes=640*480*4;
const take=()=>pool.pop()??new ArrayBuffer(frameBytes);
const post=(type,fields={})=>postMessage({type,...fields});
function report(kind,value) {
    if(kind===1)post('progress',{phase:'boot'});
    else if(kind===2)dialog=value;
    else if(kind===3)pendingVideo=value;
    else if(kind===5)waiting=value;
    else if(kind===7)level=value;
}
function crash(err) {
    running=false;clearTimeout(scheduled);
    post('failure',{error:err.message||String(err),tick,translated:!!game?.translated()});
}
function call(...a){return game.call(...a)}
function update(started){
    const old=flags;
    pendingVideo=dialog='';
    flags=call('state');
    if((old&15)!==(flags&15))selected=-1;
    if((old^flags)&512){
        // Terminal and suit use separate button states. Don't carry a
        // held shot into the computer, or a held click back into walking.
        buttons=0;
        if(flags&512)lastPoint=terminalCursor();
    }
    if(flags&16){running=false;post('finished');return;}
    const rgba=new Uint8Array(take());
    rgba.set(game.pixels());
    const cam=smooth?camera(game,flags,rgba):null;
    const transfers=[rgba.buffer];
    if(cam?.sky)transfers.push(cam.sky);
    if(cam?.depth)transfers.push(cam.depth);
    const elapsed=performance.now()-lastTime;
    const fps=elapsed>=950?Math.round(1000*samples/elapsed):0;
    if(fps){lastTime=performance.now();samples=0;}
    const workMs=started==null?0:performance.now()-started;
    postMessage({type:'frame',rgba:rgba.buffer,flags,tick,dialog,video:pendingVideo,level,fps,camera:cam,workMs,translated:game.translated(),
        cockpitKeys:!!(flags&4)&&selected===controlsRow},transfers);
    if(started&&tick%25===0&&!(flags&1)){
        let name='';
        try{name=destination()}catch{}
        if(name!==heading){
            post('near',{name:heading=name});
            if(name)autosave(true);
        }
    }
    if(flags&(96|1024)){running=false; call('action',10,1,0);}
}
// The core copies the campaign without running guest code, so this can be done
// between any two ticks. Keep one a minute, one after each sortie, and a quick
// one at each likely exit: a pause, F8 or a body close enough to land or dock.
let saved=0,kept=0,back=false,firm=false;
function autosave(quick){
    if(flags&1){back=true;return;}
    firm=back||tick-kept>=1500;
    if((flags&(128|96|1024))!==128||!firm&&!(quick&&tick-saved>=25)||!call('action',11,0,0))return;
    saved=tick;
    if(firm){kept=tick;back=false;}
}
// WALK3D sets the origin and cursor limits on entry to its terminal.
// The browser lock stays with the canvas. Only the game cursor moves.
function terminalCursor(dx=0,dy=0){
    const view=new DataView(game.cpu.getHeap().buffer);
    const read=p=>view.getInt32(game.cpu.translate(p,4),true);
    const x0=read(0x107f0a30)+20,x1=read(0x107f0a34)-40;
    const y0=read(0x107f0a40),y1=read(0x107f0a44)-20;
    return [Math.max(x0,Math.min(x1,read(0x10863ae4)+dx)),
            Math.max(y0,Math.min(y1,read(0x10863ae8)+dy))];
}
function mouse(x,y){
    lastPoint=[x,y];
    call('action',4,x,y);
}
function perform(e){
    if(e.kind==='cockpitKeys'){
        if(flags&4){selected=controlsRow;mouse(...cockpitRows[selected]);}
    }else if(e.kind==='terminal'){
        if(flags&512)mouse(...terminalCursor(e.x,e.y));
    }else if(e.kind==='pointer' && !(flags&256)){
        if(e.relative){
            if(flags&2)call('action',5,e.x,e.y);
        }else if(!(flags&2)){
            if(flags&4)selected=-1;
            mouse(e.x,e.y);
        }
    }else if(e.kind==='button'){
        const {id,down}=e;
        if(!!e.terminal!==!!(flags&512))return;
        const [x,y]=(flags&2)?[320,212]:e.terminal&&e.virtual?lastPoint:[e.x,e.y];
        if(!(flags&2) && (x!==lastPoint[0]||y!==lastPoint[1]))mouse(x,y);
        if(down)buttons|=id; else buttons&=~id;
        call('message',(id===1?0x201:0x204)+(down?0:1),buttons,x|(y<<16));
    }else if(e.kind==='key'){
        const {vk,scan,down,repeat}=e;
        if((flags&12) && vk!==27 && down){
            const cockpit=flags&4;
            const count=cockpit?cockpitRows.length:10;
            if(vk===40 || vk===38 || vk===9){
                if(selected<0){
                    const row=call('action',8,0,0);
                    // The original menu numbers Quit as its fifth command.
                    selected=row>=1&&row<=(cockpit?5:10)?row-1:(vk===38?0:-1);
                    if(cockpit&&selected>=controlsRow)selected++;
                }
                selected=(selected+count+(vk===38?-1:1))%count;
                mouse(...(cockpit?cockpitRows[selected]:[320,120+17*selected]));
            }else if(vk===13){
                if(cockpit&&selected===controlsRow)post('cockpitKeys');
                else call('action',7,...lastPoint);
            }
            return;
        }
        call('message',down?0x100:0x101,vk,(scan<<16)|1|(down?(repeat?0x40000000:0):0xc0000000));
    }else if(e.kind==='action'){
        if(e.id===1)autosave(true);
        call('action',e.id,e.a||0,e.b||0);
    }
}
function input(){
    // Two opposite edges between ticks must remain observable as two
    // events. Coalesce only consecutive motion from the same view.
    const edges=new Set();
    while(queue.length){
        const e=queue[0];
        const k=e.kind==='key'?'k'+e.scan:e.kind==='button'?'b'+e.id:'';
        if(k && edges.has(k) && !e.repeat)break;
        if(k)edges.add(k);
        queue.shift();perform(e);
    }
}
// Browsers stretch repeated timers to at least 4 ms. A device that needs the
// whole 40 ms for a step would lose that time every step, so post instead.
const wake=new MessageChannel();
let turn=0;
wake.port1.onmessage=e=>{if(e.data===turn)step();};
function schedule(){
    // Only the latest request counts. A finished save can also call step().
    clearTimeout(scheduled);turn++;
    const wait=next-performance.now();
    if(wait>=4)scheduled=setTimeout(step,wait);
    else wake.port2.postMessage(turn);
}
function step(){
    if(!running||saving)return;
    try{
        const now=performance.now();
        if(next>now+1){schedule();return;}
        // An archive miss suspended this same guest call. Finish it before
        // applying new input or advancing the simulation clock.
        if(!waiting)input();
        waiting='';
        call('step');
        if(waiting){
            running=false;
            call('action',10,1,0);
            post('library',{name:waiting});
            return;
        }
        tick++;samples++;
        update(now);
        autosave();
        next+=40;
        if(performance.now()-next>80)next=performance.now();
        if(running&&!saving)schedule();
    }catch(e){crash(e);}
}
// The bodies of this sector. Rows of 0x10c bytes hold planets (1, 7), moons
// (8, 9) and ships (2).
const view=(p,n)=>new DataView(game.cpu.mem_read(p,n).slice().buffer), word=p=>view(p,4).getUint32(0,true);
function bodies(){
    const rows=view(0x486e4c,64*0x10c),list=[];
    for(let p=0x10c;p<rows.byteLength;p+=0x10c){
        const type=rows.getUint8(p)&&rows.getUint8(p+1), row=rows.getUint32(p+0x3c,true);
        if(type===2)list.push({p,rows,ship:rows.getUint32(p+0xc,true)});
        else if([1,7,8,9].includes(type))list.push({p,rows,at:type<8?0x47a23c+row*0x44:0x482710+row*0x24});
    }
    return list;
}
// Pictures of planets and moons, one library pack a kind.
const scenery=()=>[...new Set(bodies().filter(b=>b.at).map(b=>word(b.at)))];
// Name the landing or docking movie of a body that is a few seconds away. The
// page fetches its opening before the player asks for the manoeuvre.
function destination(){
    let near=null,best=1500;
    for(const body of bodies()){
        // Planets take over the controls well above the surface.
        const {p,rows}=body,room=rows.getFloat32(p+0x40,true)-2*rows.getFloat32(p+0x10,true);
        if(room<best){near=body;best=room;}
    }
    if(!near)return '';
    const story=!word(0x44a77c);
    if(near.at)return 'LAND'+String(story?word(0x44a83c):word(0x44a820+4*word(near.at))).padStart(2,'0');
    if(story)return 'HFDOCK';
    const name=game.cpu.mem_read(word(0x44ab48+4*near.ship),16);
    return String.fromCharCode(...name.subarray(0,name.indexOf(46))).toUpperCase();
}
// The boot stops at a missing library record like any other step.
function boot(more){
    if(more){post('library',{name:waiting});waiting='';return;}
    booting=null;
    call('action',10,1,0);
    post(opened?'ready':'made',{time:performance.now()-clock,scenery:scenery()});
    update();
}
function resume(){
    if(booting!==null){boot(call('boot',booting));return;}
    if(running)return;
    call('action',10,0,0);running=true;turn++;next=performance.now();lastTime=next;samples=0;step();
}
onmessage=async({data:m})=>{
    try{
        switch(m.type){
        case 'init':
            game=await engine(m.wasm,{report,take,sound:mem=>audioImports(mem),save:(slots,auto)=>{
                if(auto){post('autosave',{files:slots,firm});return;}
                saving=true;
                post('save',{slots});
            }});
            post('vm');
            break;
        case 'code':
            await game.translate(m.bytes).catch(e=>console.warn(e));
            post('code');
            break;
        case 'saved':
            // Do not open a guest slot menu against an uncommitted snapshot.
            if(!saving)break;
            for(const [key,bytes] of Object.entries(m.slots))game.add(key,bytes);
            call('replace_saves');
            saving=false;
            if(running)step();
            break;
        case 'recycle':
            for(const b of m.buffers)if(b.byteLength===frameBytes&&pool.length<6)pool.push(b);
            break;
        case 'smooth':smooth=m.value;break;
        case 'file':
            game.add(m.name,m.bytes);break;
        case 'boot':
            clock=performance.now();
            booting=0;
            boot(call('start',m.seed,0));
            break;
        case 'open':{
            // The menu choice. The sector can be ready since long ago or
            // still wait for a library record.
            for(const [key,bytes] of Object.entries(m.slots))game.add(key,bytes);
            call('replace_saves');
            const idle=booting===null;
            opened=true;booting=+m.load;
            if(idle)boot(call('boot',booting));
            break;
        }
        case 'go':resume();break;
        case 'halt':running=false;clearTimeout(scheduled);call('action',10,1,0);autosave(true);break;
        case 'event':{
            const e=m.event,last=queue.at(-1);
            if(e.kind==='terminal'&&last?.kind==='terminal'){
                last.x+=e.x;last.y+=e.y;
            }else if(e.kind==='pointer' && last?.kind==='pointer' && e.relative===last.relative){
                if(e.relative){last.x+=e.x;last.y+=e.y;}else queue[queue.length-1]=e;
            }else if(!e.repeat || queue.length<4)queue.push(e);
            break;
        }
        case 'answer':call('action',2,+m.yes,0);break;
        case 'movieEnd':call('action',3,+m.skipped,0);break;
        }
    }catch(e){crash(e);}
};
