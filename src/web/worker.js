// One worker owns one campaign. DOM, audio and persistent storage stay on
// the main thread. Only finished 640x480 frames and small events cross over.
import {camera} from './scene.js';
import {engine} from './engine.js';
import {audioImports} from './sound/worker.js';

let game, smooth=false, running=false, clock=0, tick=0, pendingVideo='', dialog='', flags=0;
let waiting='',scheduled,lastTime=0, samples=0, next=0;
let queue=[], lastPoint=[320,212], buttons=0, selected=-1;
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
}
function crash(err) {
    running=false;clearTimeout(scheduled);
    post('failure',{error:err.message||String(err),tick});
}
function call(...a){return game.call(...a)}
function update(started){
    const old=flags;
    pendingVideo=dialog='';
    flags=call('state');
    if((old&15)!==(flags&15))selected=-1;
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
    postMessage({type:'frame',rgba:rgba.buffer,flags,tick,dialog,video:pendingVideo,fps,camera:cam,workMs},transfers);
    if(flags&(96|1024)){running=false; call('action',10,1,0);}
}
function mouse(x,y){
    lastPoint=[x,y];
    call('action',4,x,y);
}
function perform(e){
    if(e.kind==='pointer' && !(flags&256)){
        if(e.relative){
            if(flags&2)call('action',5,e.x,e.y);
        }else if(!(flags&2))mouse(e.x,e.y);
    }else if(e.kind==='button'){
        const {id,down}=e;
        const [x,y]=(flags&2)?[320,212]:[e.x,e.y];
        if(!(flags&2) && (x!==lastPoint[0]||y!==lastPoint[1]))mouse(x,y);
        if(down)buttons|=id; else buttons&=~id;
        call('message',(id===1?0x201:0x204)+(down?0:1),buttons,x|(y<<16));
    }else if(e.kind==='key'){
        const {vk,scan,down,repeat}=e;
        if((flags&12) && vk!==27 && down){
            const count=(flags&4)?5:10;
            if(vk===40 || vk===38 || vk===9){
                if(selected<0){
                    const row=call('action',8,0,0);
                    selected=row>=1&&row<=count?row-1:(vk===38?0:-1);
                }
                selected=(selected+count+(vk===38?-1:1))%count;
                const pos=flags&4?[[380,113],[320,147],[320,181],[320,215],[320,266]][selected]:[320,120+17*selected];
                mouse(...pos);
            }else if(vk===13)call('action',7,...lastPoint);
            return;
        }
        call('message',down?0x100:0x101,vk,(scan<<16)|1|(down?(repeat?0x40000000:0):0xc0000000));
    }else if(e.kind==='action')call('action',e.id,e.a||0,e.b||0);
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
function step(){
    if(!running)return;
    try{
        const now=performance.now();
        if(next>now+1){scheduled=setTimeout(step,next-now);return;}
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
        next+=40;
        if(performance.now()-next>80)next=performance.now();
        if(running)scheduled=setTimeout(step,Math.max(0,next-performance.now()));
    }catch(e){crash(e);}
}
function resume(){
    if(running)return;
    call('action',10,0,0);running=true;next=performance.now();lastTime=next;samples=0;step();
}
onmessage=async({data:m})=>{
    try{
        switch(m.type){
        case 'init':
            game=await engine(m.wasm,{report,take,sound:mem=>audioImports(mem),save:slots=>post('save',{slots})});
            post('vm');
            break;
        case 'recycle':
            for(const b of m.buffers)if(b.byteLength===frameBytes&&pool.length<6)pool.push(b);
            break;
        case 'smooth':smooth=m.value;break;
        case 'file':
            game.add(m.name,m.bytes);
            post('added',{name:m.name});break;
        case 'boot':
            for(const [key,bytes] of Object.entries(m.slots||{}))game.add(key,bytes);
            clock=performance.now();
            call('start',m.seed,m.load?1:0);
            call('action',10,1,0);
            post('ready',{time:performance.now()-clock});
            update();
            break;
        case 'go':resume();break;
        case 'halt':running=false;clearTimeout(scheduled);call('action',10,1,0);break;
        case 'event':{
            const e=m.event,last=queue.at(-1);
            if(e.kind==='pointer' && last?.kind==='pointer' && e.relative===last.relative){
                if(e.relative){last.x+=e.x;last.y+=e.y;}else queue[queue.length-1]=e;
            }else if(!e.repeat || queue.length<4)queue.push(e);
            break;
        }
        case 'answer':call('action',2,+m.yes,0);break;
        case 'movieEnd':call('action',3,+m.skipped,0);break;
        }
    }catch(e){crash(e);}
};
