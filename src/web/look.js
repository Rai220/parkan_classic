// The guest needs relative motion only in the walking view. Before the
// browser actually grants a lock, free movement belongs to the OS cursor.
export function createLook(canvas,{active,move,pause,hint}){
 let locked=false,wanted=false,request=null,drag=null;
 let fx=0,fy=0;
 const owns=()=>document.pointerLockElement===canvas;
 function stopDrag(){
    const id=drag?.id;drag=null;
    if(id!=null && canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);
 }
 function resetMotion(){fx=fy=0;stopDrag();canvas.style.cursor=''}
 function leave(){
    wanted=false;request=null;locked=false;
    resetMotion();
    if(owns())document.exitPointerLock();
 }
 function fallback(){
    if(!active() || owns())return;
    request=null;wanted=false;
    if(drag){
       drag.ready=true;
       try{canvas.setPointerCapture(drag.id)}catch{}
    }
    hint('Захват недоступен. Зажмите мышь и тяните для обзора   ·   Q / E',0);
 }
 function capture(){
    if(!active() || owns() || request)return;
    if(!canvas.requestPointerLock){fallback();return;}
    const current=request={};
    wanted=true;
    try{
       // This must run synchronously in the user's gesture. Some engines
       // report errors by event alone, others also return a Promise.
       canvas.requestPointerLock()?.catch(()=>{if(request===current)fallback()});
    }catch{fallback()}
 }
 document.addEventListener('pointerlockerror',()=>{if(request)fallback()});
 document.addEventListener('pointerlockchange',()=>{
    request=null;
    if(owns()){
       if(!active() || !wanted){leave();return;}
       locked=true;stopDrag();canvas.style.cursor='';hint('');
    }else if(locked){
       // Escape can unlock directly, without sending the page a key event.
       if(active())pause();
       else leave();
    }
 });
 function enter(touch,restore=false){
    if(!active() || owns())return;
    if(!touch)canvas.style.cursor='crosshair';
    hint(touch?'Проведите по экрану для обзора':'Щёлкните для захвата мыши и обзора   ·   Q / E  Поворот',touch?4200:0);
    if(restore && !touch)capture();
 }
 function begin(e){
    if(owns())return false;
    // A thumb on the movement pad may already be the primary touch.
    if(drag)return true;
    const mouse=e.pointerType==='mouse';
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,ready:!mouse,scale:640/canvas.getBoundingClientRect().width};
    if(mouse)capture();
    else{
       try{canvas.setPointerCapture(e.pointerId)}catch{}
    }
    return true;
 }
 function delta(dx,dy){
    if(!Number.isFinite(dx+dy))return;
    // Preserve subpixel travel instead of rounding each trackpad sample.
    fx+=dx;fy+=dy;
    const x=Math.round(fx),y=Math.round(fy);
    fx-=x;fy-=y;
    if(x||y)move(x,y);
 }
 document.addEventListener('mousemove',e=>{
    if(locked && owns() && active())delta(e.movementX*.76,e.movementY*.76);
 });
 document.addEventListener('pointermove',e=>{
    if(!active() || owns() || drag?.id!==e.pointerId)return;
    if(!e.buttons){stopDrag();return;}
    if(drag.ready)delta((e.clientX-drag.x)*drag.scale,(e.clientY-drag.y)*drag.scale);
    drag.x=e.clientX;drag.y=e.clientY;
 });
 function end(e){if(drag?.id===e.pointerId)stopDrag();}
 document.addEventListener('pointerup',end);
 document.addEventListener('pointercancel',end);
 canvas.addEventListener('lostpointercapture',end);
 return {enter,begin,leave,resetMotion,restore:capture,get locked(){return locked||owns()}};
}
