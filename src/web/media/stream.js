// Stream original NAV packets. The same WASM decoder handles a selected
// local game and a downloaded clip; the only difference is delivery order.
import {Movies,NavClip} from './player.js';
import {gunzip} from '../compat.js';
// Seconds of film. Up to AHEAD are kept in hand, below LOW nothing else may
// start a download. A movie ends early only after 25 s without any data.
const BYTE_RATE=88200, AHEAD=8, LOW=4, MAX_WAIT=25000;
const check=(ok,message)=>{if(!ok)throw Error('NAV: '+message)};

// Each losslessly compressed part has a header length, optional original
// NAV index, packet count and exactly the recorded video + PCM blocks.
export function appendPart(s,bytes,decoder){
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const header=data.getUint32(0,true);
 check(bytes.length>=8+header && !!header===!s.clip,'неверный заголовок фрагмента');
 if(header){
    const clip=s.clip=new NavClip(bytes.subarray(4,4+header),decoder,true);
    const {width,height,count,block}=s.film;
    check(clip.width===width&&clip.height===height&&clip.count===count&&clip.block===block,'неверная версия ролика');
    s.interval=block/BYTE_RATE;
    s.duration=count*s.interval;
    s.audioBytes=0;
 }
 const clip=s.clip,n=data.getUint32(4+header,true),first=clip.packets.length;
 check(n>0&&first+n<=clip.count,'неверное число кадров');
 const start=s.audioBytes;
 let pos=8+header;
 const audio=new Uint8Array(n*clip.block);
 for(let i=first;i<first+n;i++){
    const [nv,na]=clip.sizes[i];
    check(pos+nv+na<=bytes.length && na===Math.min(clip.block,clip.pcmLength-s.audioBytes),'неполный пакет');
    clip.packets.push(bytes.subarray(pos,pos+nv));
    pos+=nv;
    audio.set(bytes.subarray(pos,pos+na),s.audioBytes-start);
    s.audioBytes+=na;pos+=na;
 }
 check(pos===bytes.length,'лишние байты');
 s.available=clip.packets.length*s.interval;
 return {start:start/BYTE_RATE,pcm:audio.subarray(0,s.audioBytes-start)};
}

export class StreamMovies extends Movies {
 constructor(options){
   super(options);
   this.films=options.films;
   this.chunk=options.chunk;
   this.share=options.share;
   this.lanes=Infinity;
   this.ready=new Map();
   this.later=new Set();
   this.fetching=0;
   // Any received byte of a movie, also of one that was asked for in advance.
   this.alive=()=>{
     clearTimeout(this.timeout);
     const s=this.active;
     if(s?.request)this.timeout=setTimeout(()=>{
       if(this.active===s&&s.request)this.finish(s,true,Error('Не удалось загрузить ролик '+s.name));
     },MAX_WAIT);
   };
   this.onError=options.onError||console.warn;
 }
 play(path){
   this.stop();
   const name=String(path).replaceAll('\\','/').split('/').pop().toUpperCase().replace(/\.NAV$/,'');
   const film=this.films[name];
   return new Promise(resolve=>{
     const s=this.active={name,film,resolve,next:0,started:null,offset:0,raf:null,available:0,
       request:null,audioClock:false,sounds:[],buffering:true,speed:Infinity};
     if(!film?.parts?.length){this.finish(s,true,Error('Нет ролика '+name));return}
     this.onFormat?.(film.height);
     this.draw.clearRect(0,0,this.canvas.width,this.canvas.height);
     this.pump(s);
   });
 }
 now(s){return s.audioClock?this.context.currentTime:performance.now()/1000}
 elapsed(s){return s.offset+(s.started===null?0:Math.max(0,this.now(s)-s.started))}
 // The movie on screen goes ahead of the archives. They wait while it is
 // short of data or barely keeps up, and get a part of the link after that.
 yield(){
   const s=this.active;
   let lanes=this.fetching?1:Infinity;
   if(s&&!this.paused&&s.next<s.film?.parts?.length)
     lanes=s.speed<1.5||s.available-this.elapsed(s)<LOW?0:s.speed<3||this.fetching?1:2;
   if(lanes!==this.lanes)this.share(this.lanes=lanes);
 }
 // Fetch the opening of a likely next movie, about 3 s. play() takes it from
 // here or joins a request that is still on the way. The movie on screen is
 // downloaded first.
 async expect(name){
   const parts=this.films[name]?.parts?.slice(0,2)??[];
   if(parts.every(id=>this.ready.has(id)))return;
   this.fetching++;this.yield();
   try{
     this.preload().catch(()=>{});
     for(const id of parts){
       const s=this.active;
       if(s&&s.next<s.film?.parts?.length){
         if(s.name!==name)this.later.add(name);
         break;
       }
       const job=this.ready.get(id)??this.chunk(id,undefined,this.alive,'high');
       this.ready.set(id,job);
       // Older guesses stay in the browser cache.
       if(this.ready.size>8)this.ready.delete(this.ready.keys().next().value);
       await job;
     }
   }catch{for(const id of parts)this.ready.delete(id)}
   this.fetching--;this.yield();
 }
 upcoming(){
   const names=[...this.later];
   this.later.clear();
   for(const name of names)this.expect(name);
 }
 // On a slow link start with enough film to reach the end, or at least the
 // next part, without a stop. Speed is in seconds of film per second.
 enough(s){
   const wait=1/s.speed;
   return s.next===s.film.parts.length ||
     s.available-s.offset>=Math.min(AHEAD,Math.max(2.4*wait,(s.duration-s.available)*(wait-1)));
 }
 async pump(s){
   if(this.active!==s)return;
   this.yield();
   if(this.paused || s.request || s.next>=s.film.parts.length ||
      s.available-this.elapsed(s)>=AHEAD)return;
   const request=new AbortController();
   const since=performance.now();
   const id=s.film.parts[s.next];
   s.request=request;
   this.alive();
   try{
     const [packed,decoder]=await Promise.all([this.ready.get(id)??this.chunk(id,request.signal,this.alive,'high'),this.preload()]);
     if(s.request!==request)return;
     s.speed=(s.next?2000:1000)/(performance.now()-since);
     const bytes=await gunzip([packed]);
     if(this.active!==s||s.request!==request)return;
     const {pcm,start}=appendPart(s,bytes,decoder);
     this.ready.delete(id);
     const clip=s.clip;
     if(pcm.length&&this.context&&this.context.state!=='closed'){
        const buffer=clip.audioBuffer(this.context,pcm);
        s.sounds.push({start,end:start+buffer.duration,buffer,node:null});
     }
     if(!s.next){
       s.image=this.draw.createImageData(clip.width,clip.height);
       s.top=clip.height===248?62:0;
       this.paint(s,clip.next());
     }
     s.next++;
     if(s.next===s.film.parts.length)
       check(clip.packets.length===clip.count&&s.audioBytes===clip.pcmLength,'оборванный ролик');
     s.request=null;
     if(s.next===s.film.parts.length)this.upcoming();
     if(s.started!==null)this.schedule(s);
     else if(this.enough(s))this.start(s);
     this.pump(s);
   }catch(e){
     if(!request.signal.aborted)this.finish(s,true,e);
   }
 }
 // A single audio clock drives the entire sequence. Schedule consecutive
 // buffers at their original sample positions, including the short final
 // block. A few take-off clips have a silent tail with real video frames.
 schedule(s){
   if(!s.audioClock||s.started===null)return;
   const origin=s.started-s.offset,now=this.context.currentTime;
   for(const part of s.sounds){
      if(part.node||origin+part.end<=now)continue;
      const node=part.node=this.context.createBufferSource();
      node.buffer=part.buffer;
      node.connect(this.gain);
      const at=origin+part.start;
      node.start(Math.max(at,now),Math.max(0,now-at));
   }
 }
 start(s){
   if(this.paused||!s.clip||s.started!==null)return;
   // A pause can happen after the last sample but before the next paint.
   // Run that paint on resume so the movie still completes.
   if(s.offset>=s.available && s.available<s.duration)return;
   s.audioClock=this.context?.state==='running';
   s.started=this.now(s);
   s.buffering=false;
   this.schedule(s);
   s.raf=requestAnimationFrame(()=>this.update(s));
 }
 update(s){
   if(this.active!==s||this.paused)return;
   try{
     const time=Math.min(s.available,this.elapsed(s));
     const wanted=Math.min(s.clip.packets.length-1,Math.floor(time/s.interval+1e-7));
     let pixels;
     const until=performance.now()+10;
     while(s.clip.decoded<=wanted){
       pixels=s.clip.next();
       if(performance.now()>=until)break;
     }
     if(pixels)this.paint(s,pixels);
     while(s.sounds.length&&s.sounds[0].end<=time)s.sounds.shift().node?.disconnect();
     if(time>=s.duration&&s.clip.decoded===s.clip.count){
       this.finish(s,false);return;
     }
     if(time>=s.available && s.clip.decoded===s.clip.packets.length){
       this.halt(s);s.offset=s.available;s.buffering=true;
     }else if(s.audioClock!==(this.context?.state==='running')){
       this.halt(s);s.offset=time;this.start(s);
     }else s.raf=requestAnimationFrame(()=>this.update(s));
     this.pump(s);
   }catch(e){this.finish(s,true,e)}
 }
 halt(s){
   if(s.raf!==null)cancelAnimationFrame(s.raf);
   s.raf=null;s.offset=Math.min(this.elapsed(s),s.available);s.started=null;
   for(const part of s.sounds){
      if(part.node){
        try{part.node.stop()}catch{}
        part.node.disconnect();part.node=null;
      }
   }
 }
 pause(paused=true){
   if(this.paused===!!paused)return;
   this.paused=!!paused;
   const s=this.active;
   if(!s)return;
   if(paused){
     s.request?.abort();s.request=null;this.halt(s);this.yield();
   }else{
     if(!s.buffering)this.start(s);
     this.pump(s);
   }
 }
 finish(s,skipped,error){
    if(s!==this.active)return;
    this.active=null;
    s.request?.abort();s.request=null;
    this.halt(s);
    if(skipped)this.later.clear();
    else this.upcoming();
    this.yield();
    this.draw.clearRect(0,0,this.canvas.width,this.canvas.height);
    s.resolve(skipped);
    if(error)this.onError(error);
 }
}
