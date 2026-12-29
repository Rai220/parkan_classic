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
    this.quiet=4800;
    this.raised=now();
    this.before=null;
    this.cadence=0;
    this.measure=0;
    this.next=0;
    this.interval=40;
    this.scale=0;
    this.epoch=0;
    this.tier=this.backend?.software?0:weak()?1:3;
  }
  async connect(canvas,gl=false){
    const force=new URLSearchParams(location.search).get('renderer');
    const loss=message=>this.fallback(message);
    if(!gl && force!=='webgl' && force!=='canvas' && navigator.gpu){
      try {
        return await webgpu(canvas,loss,force==='webgpu');
      }catch(e){
        if(force==='webgpu')console.warn('WebGPU:',e.message);
      }
    }
    if(force!=='canvas'){
      try{return new GLView(canvas,loss)}
      catch(e){if(force==='webgl')console.warn('WebGL2:',e.message)}
    }
  }
  async init(){
    this.backend=await this.connect(this.canvas);
    this.connected=now();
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
    if(!surface.getContext('2d',{alpha:false}))surface=this.mirror();
    this.start(new CanvasView(surface));
    if(reason)this.restore();
  }
  mirror(canvas=this.canvas.cloneNode(false)){
    this.previousOpacity??=this.canvas.style.opacity;
    this.canvas.style.opacity='0';
    canvas.removeAttribute('id');
    canvas.removeAttribute('tabindex');
    canvas.style.opacity='1';
    canvas.style.pointerEvents='none';
    this.spare?.remove();
    this.canvas.before(canvas);
    return this.spare=canvas;
  }
  // Phones and sleeping laptops drop GPU contexts of a hidden tab. Canvas2D
  // only covers the gap. Repeated quick losses mean a broken driver.
  async restore(){
    this.losses=now()-this.connected<60000?(this.losses||0)+1:1;
    if(this.losses>3)return;
    while(document.hidden)await new Promise(done=>document.addEventListener('visibilitychange',done,{once:true}));
    const cover=this.backend,canvas=this.canvas.cloneNode(false);
    const backend=await this.connect(canvas,this.losses>1);
    if(!backend)return;
    if(this.stopped || this.backend!==cover || backend.gl?.isContextLost()){backend.destroy();return;}
    this.mirror(canvas);
    this.connected=now();
    this.start(backend);
  }
  start(backend){
    this.backend=backend;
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
    // The page stretches a picture smaller than the screen area. By nearest
    // pixel that doubles some rows and columns. Classic 1:1 pixels stay sharp.
    this.backend.canvas.style.imageRendering=scale>1 && scale<this.pixelRatio*.99?'auto':'';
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
    let dt=time-this.lastRaf;
    this.lastRaf=time;
    if(this.mode!=='auto'||!this.motion||dt<=0||dt>1000)return;
    dt=Math.min(dt,110);
    this.weight=this.weight?this.weight*.88+dt*.12:dt;
    // Battery saving modes cap a page at 30 Hz and some screens refresh at
    // 30-50 Hz. Judge the GPU against the cadence it can really be given.
    if(this.weight<this.cadence*.8)this.cadence=0;
    this.slow=this.weight>Math.max(21,this.cadence*1.25)?this.slow+dt:Math.max(0,this.slow-dt);
    this.fast=this.weight<Math.max(18,this.cadence*1.08)?this.fast+dt:0;
    if(this.fast>1500)this.before=null;
    if(this.slow>410){
      this.before??={tier:this.tier,weight:this.weight};
      if(this.tier>0){
        // The last step up was too much. Wait longer before the next one.
        if(time-this.raised<4800)this.quiet=Math.min(this.quiet*4,300000);
        this.tier--;
      }else if(this.weight<50 && this.weight>this.before.weight*.85){
        // Even the smallest picture came no faster. The GPU is not the limit.
        this.cadence=this.weight;
        this.tier=this.before.tier;
        this.before=null;
      }
      this.slow=this.fast=this.weight=0;
    }else if(this.fast>this.quiet && this.tier<3 && !this.backend.software && !weak()){
      this.tier++;
      this.raised=time;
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
    // At full rate show every refresh of 90-165 Hz screens and every second
    // one at 240 Hz. Counting in 8.3 ms steps would halve a 144 Hz display.
    this.next=delay<9?time+5.4:this.next && Math.abs(time-this.next)<delay*.6?this.next+delay:time+delay;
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
    else{
      // Waiting for the next game frame is not a slow display frame.
      this.motion=null;
      this.lastRaf=0;
    }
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
