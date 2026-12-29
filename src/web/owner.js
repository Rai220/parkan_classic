import {NavClip} from './media/player.js';
// Reconstruct the title locally from the same two original keyframes as Classic.
export async function ownTitle(read,decoder){
 const movie=new NavClip(await read('MUSIC/INTRO0.NAV'),await decoder);
 const c=document.createElement('canvas');c.width=640;c.height=480;
 const ctx=c.getContext('2d');
 for(let n=0;n<=520;n++){
    const f=movie.next();
    if(n===451||n===520){
        const frame=new ImageData(f.slice(),640,480);
        if(n===451){
            ctx.putImageData(frame,0,-69,0,69,640,201);
            ctx.putImageData(frame,0,91,0,270,640,119);
        }else ctx.putImageData(frame,0,0,0,201,640,160);
    }
    if(n%30===0) await new Promise(resolve=>setTimeout(resolve,0));
 }
 document.documentElement.style.setProperty('--navtitle','url('+c.toDataURL()+')');
}
