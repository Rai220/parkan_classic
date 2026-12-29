// Display cadence is independent of the game timer. No extrapolation and
// no repeated GPU work after the latest camera interval has ended.
import {W,H,STRIDE,PARAMS,cameraPair,parameters} from './motion.js';
import {webgpu,GLView,CanvasView} from './backends.js';

const modes=new Set(['auto','low','60','120','classic']);
const validate=mode=>modes.has(String(mode))?String(mode):'auto';
const periodFor=mode=>1000/(mode==='60'?60:mode==='low'?30:120);
const now=()=>performance.now();
const weak=()=>navigator.deviceMemory<=4 || navigator.hardwareConcurrency<=4;

class Renderer {
  constructor(canvas,mode,onInfo){
    this.canvas=canvas;
    this.mode=validate(mode);
    this.onInfo=onInfo;
    this.params=new Float32Array(PARAMS);
    this.scene=null;
    this.stopped=false;
    this.loop=time=>this.present(time);
    this.resize=()=>{this.measure=0;if(this.last)this.request()};
    this.reset();
  }
  reset(){
    this.previous=null;
    this.motion=null;
    this.lastInput=0;
    this.lastRaf=0;
    this.fpsStart=0;
    this.nFrames=0;
    this.workerPressure=0;
    this.recovered=0;
    this.busy=false;
    this.weight=0;
    this.slow=0;
    this.fast=0;
    this.measure=0;
    this.next=0;
    this.interval=40;
    this.scale=0;
    this.epoch=0;
    this.tier=this.backend?.software?0:weak()?1:3;
  }
  async init(){
    const force=new URLSearchParams(location.search).get('renderer');
    const loss=message=>this.fallback(message);
    if(force!=='webgl' && force!=='canvas' && navigator.gpu){
      try {
        this.backend=await webgpu(this.canvas,loss,force==='webgpu');
      }catch(e){
        if(force==='webgpu')console.warn('WebGPU:',e.message);
      }
    }
    if(!this.backend && force!=='canvas'){
      try{this.backend=new GLView(this.canvas,loss)}
      catch(e){if(force==='webgl')console.warn('WebGL2:',e.message)}
    }
    if(!this.backend)this.fallback();
    this.reset();
    this.size(now());
    this.report(0);
    window.addEventListener('resize',this.resize);
    document.addEventListener('fullscreenchange',this.resize);
    return this;
  }
  fallback(reason){
    if(this.stopped || this.backend instanceof CanvasView)return;
    if(reason)console.warn('Parkan display:',reason);
    this.backend?.destroy();
    let surface=this.canvas;
    // A canvas cannot change context type after device loss. Keep the
    // original event target intact and mirror the display immediately
    // below it. The parent continues to own focus and pointer lock.
    if(!surface.getContext('2d',{alpha:false})){
      this.previousOpacity=surface.style.opacity;
      surface.style.opacity='0';
      this.spare=surface.cloneNode(false);
      this.spare.removeAttribute('id');
      this.spare.removeAttribute('tabindex');
      this.spare.style.opacity='1';
      this.spare.style.pointerEvents='none';
      surface.before(this.spare);
      surface=this.spare;
    }
    this.backend=new CanvasView(surface);
    this.reset();
    this.size(now());
    this.report(0);
    if(this.last)this.draw(this.last);
  }
  report(fps){
    const info={backend:this.backend.name,scale:this.scale,fps,mode:this.mode};
    this.canvas.dataset.renderer=info.backend;
    this.canvas.dataset.renderScale=info.scale.toFixed(2);
    this.canvas.dataset.renderFps=String(info.fps);
    if(this.onInfo)this.onInfo(info);
  }
  setMode(mode){
    if(this.stopped)return;
    this.mode=validate(mode);
    this.reset();
    this.size(now());
    this.report(0);
    if(this.last)this.request();
  }
  size(time){
    const fixed=this.mode==='classic'||this.mode==='low'||this.backend instanceof CanvasView;
    if(this.measure<time){
      const box=this.canvas.getBoundingClientRect();
      this.pixelRatio=box.width>0 ? Math.max(1,box.width/W*(window.devicePixelRatio||1)):1;
      this.measure=time+500;
    }
    // Multiples of 4x3 preserve the original aspect exactly.
    const max=this.mode==='auto'?[1,1.5,2,3][this.busy?Math.min(1,this.tier):this.tier]:3;
    const scale=fixed?1:Math.min(max,Math.round(this.pixelRatio*160)/160);
    if(this.scale!==scale){
      this.scale=scale;
      this.backend.resize?.(scale);
    }
  }
  adaptToWorker({workMs,flags}){
    // A fast compositor can hide a slow game thread. Only reduce presentation
    // cost under sustained load; never change the 40 ms game timer. Ignore
    // scene-loading stalls and require a longer quiet period to restore quality.
    if(this.mode!=='auto'||!(workMs>0)||workMs>240||flags&(4|8|16|32|64|1024))return;
    if(this.busy){
      this.recovered=workMs<25?this.recovered+1:Math.max(0,this.recovered-4);
      if(this.recovered<65)return;
      this.busy=false;
    }else{
      this.workerPressure=workMs>=34?this.workerPressure+1:Math.max(0,this.workerPressure-1);
      if(this.workerPressure<12)return;
      this.busy=true;
    }
    this.workerPressure=this.recovered=this.measure=this.next=0;
  }
  adapt(time){
    // Use consecutive rAF durations while moving. A 25 Hz guest tick
    // or a paused window is not a measurement of GPU throughput.
    const dt=time-this.lastRaf;
    this.lastRaf=time;
    if(this.mode!=='auto'||!this.motion||dt<=0||dt>110)return;
    this.weight=this.weight?this.weight*.88+dt*.12:dt;
    this.slow=this.weight>21?this.slow+dt:Math.max(0,this.slow-dt);
    this.fast=this.weight<18?this.fast+dt:0;
    if(this.slow>410 && this.tier>0){
      this.tier--;
      this.slow=this.fast=this.weight=0;
    }else if(this.fast>4800 && this.tier<3 && !this.backend.software && !weak()){
      this.tier++;
      this.slow=this.fast=this.weight=0;
    }
  }
  request(){
    if(!this.id && !this.stopped)this.id=requestAnimationFrame(this.loop);
  }
  draw(frame){
    if(this.stopped || !frame?.rgba || frame.rgba.byteLength!==STRIDE)return;
    this.adaptToWorker(frame);
    const time=now(),dt=time-this.lastInput;
    const prev=this.previous;
    const c=frame.camera;
    if((c?.sky && c.sky.byteLength!==STRIDE) || (c?.depth && c.depth.byteLength!==STRIDE)){
      frame={...frame,camera:null};
    }
    this.motion=null;
    if(!(this.backend instanceof CanvasView) && this.mode!=='classic' && prev &&
       frame.camera && (frame.tick==null || this.tick==null || frame.tick===this.tick+1) && dt>0 && dt<210){
      this.motion=cameraPair(prev,frame.camera);
    }
    if(this.motion){
      const sample=Math.min(160,Math.max(40,dt));
      this.interval=Math.abs(this.interval-sample)>32?sample:this.interval*.75+sample*.25;
      const error=time-(this.epoch+this.interval);
      this.epoch=Math.abs(error)<12?time-error*.82:time;
    }else{
      this.epoch=time;
      this.interval=40;
      this.next=0;
      this.lastRaf=0;
    }
    this.previous=frame.camera;
    this.tick=frame.tick;
    this.last=frame;
    this.lastInput=time;
    try{
      this.backend.upload(frame);
      // Canvas is already synchronized by the browser's compositor.
      if(this.backend instanceof CanvasView)this.present(time);
      else this.request();
    }catch(error){
      if(this.backend instanceof CanvasView)throw error;
      this.fallback(error.message);
    }
  }
  present(time){
    this.id=0;
    if(!this.last || this.stopped)return;
    this.adapt(time);
    if(this.motion && time+.7<this.next){this.request();return;}
    const low=this.mode==='low'||this.mode==='auto' && this.tier===0;
    const delay=periodFor(low?'low':this.busy?'60':this.mode);
    this.next=this.next && Math.abs(time-this.next)<delay*.6?this.next+delay:time+delay;
    const t=this.motion ? Math.max(0,Math.min(1,(time-this.epoch)/this.interval)) : 1;
    const detail=this.mode==='classic'?0:low||this.busy?1:2;
    try{
      this.size(time);
      const u=parameters(this.params,this.previous,this.motion,t,this.scale,detail);
      this.backend.paint(u);
    }catch(error){
      if(this.backend instanceof CanvasView)throw error;
      this.fallback(error.message);return;
    }
    if(!this.fpsStart || time-this.fpsStart>1800){this.fpsStart=time;this.nFrames=0;}
    else this.nFrames++;
    if(time-this.fpsStart>=950){
      this.report(Math.round(this.nFrames*1000/(time-this.fpsStart)));
      this.fpsStart=time;this.nFrames=0;
    }
    if(t<1)this.request();
    else this.motion=null;
  }
  clear(){
    if(this.stopped)return;
    if(this.id)cancelAnimationFrame(this.id);
    this.id=0;
    this.last=null;
    this.backend.clear();
    this.reset();
  }
  destroy(){
    if(this.stopped)return;
    this.stopped=true;
    if(this.id)cancelAnimationFrame(this.id);
    window.removeEventListener('resize',this.resize);
    document.removeEventListener('fullscreenchange',this.resize);
    this.backend.destroy();
    this.spare?.remove();
    if(this.previousOpacity!=null)this.canvas.style.opacity=this.previousOpacity;
    this.last=null;
    this.previous=null;
  }
}
export async function createRenderer(canvas,{onInfo,mode='auto'}={}){
  return new Renderer(canvas,mode,onInfo).init();
}
