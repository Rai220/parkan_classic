// Published assets are staged separately from the encrypted source archive.
// A local checkout can still run with a selected folder or a preview link.
import {gunzip} from './compat.js';
import manifest from './manifest.json';
const data=__INVENTORY__;
export const filmsIndex=data.films;
let key, published=false;
export const online=()=>published||!!key;
export function useFolder(){published=false;key=null}
// Give up on a connection that stays silent, not on a slow one: four lanes
// of a 1 Mbit/s line need about a minute for their first archive parts.
const SILENCE=20000;
async function download(url,cache,signal,alive,priority){
 const controller=new AbortController(),abort=()=>controller.abort();
 signal?.addEventListener('abort',abort,{once:true});
 let timer=setTimeout(abort,SILENCE);
 try{
    const res=await fetch(url,{signal:controller.signal,cache,priority,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!res.ok)throw Object.assign(Error('HTTP '+res.status),{missing:res.status===404});
    const blocks=[];
    for(const reader=res.body.getReader();;){
       const {done,value}=await reader.read();
       if(done)break;
       blocks.push(value);alive?.();
       clearTimeout(timer);timer=setTimeout(abort,SILENCE);
    }
    return new Uint8Array(await new Blob(blocks).arrayBuffer());
 }finally{
    clearTimeout(timer);signal?.removeEventListener('abort',abort);
 }
}
// A restored connection or a cancelled session ends the pause at once.
function rest(ms,signal){
 return new Promise(done=>{
    const next=()=>{clearTimeout(timer);removeEventListener('online',next);signal?.removeEventListener('abort',next);done()};
    const timer=setTimeout(next,ms);
    addEventListener('online',next);signal?.addEventListener('abort',next);
 });
}
// A caller that passes alive() can wait for as long as it takes and is told
// about every received piece. Only a missing file is final for it: another
// version of the site was published.
export async function fetchBytes(url,signal,alive,priority='auto'){
 for(let n=0;;n++){
    signal?.throwIfAborted();
    try{return await download(url,n?'reload':'force-cache',signal,alive,priority)}
    catch(e){
       signal?.throwIfAborted();
       if(e.missing?n>1:!alive&&n>4)throw Error('Не удалось загрузить данные. Проверьте подключение к сети и повторите попытку. '+e.message);
       await rest(Math.min(400*2**n,1500),signal);
    }
 }
}
export async function chunk(id,signal,alive,priority){
 if(!online()||!id)throw Error('Фрагмент недоступен');
 if(published)return fetchBytes('./play/'+id+'.bin',signal,alive,priority);
 const src=await fetchBytes('./data/'+id+'.bin',signal,alive,priority);
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:src.subarray(0,12)},key,src.subarray(12));
 return new Uint8Array(raw);
}
export async function openGame(){
 const params=new URLSearchParams(location.search);
 if(params.has('local'))return false;
 published=!!document.querySelector('meta[name="parkan-public"]');
 try{
   if(published){
      // Retire the old fragment locally, without forwarding it in a request.
      if(new URLSearchParams(location.hash.slice(1)).has('preview')){
         params.delete('v');
         history.replaceState(null,'',location.pathname+(params.size?'?'+params:''));
      }
   }else{
      const code=new URLSearchParams(location.hash.slice(1)).get('preview');
      if(!code)return false;
      if(!globalThis.crypto?.subtle)throw Error('Для запуска откройте ссылку по HTTPS.');
      const bytes=Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
      key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
   }
   const art=await Promise.all(['title','switches'].map(name=>chunk(data.art[name])));
   for(const [i,name] of ['title','switches'].entries()){
      const url=URL.createObjectURL(new Blob([art[i]],{type:'image/png'}));
      document.documentElement.style.setProperty('--'+name+'-art','url('+url+')');
   }
   return true;
 }catch(e){
   useFolder();
   if(e.name==='Error')throw e;
   throw Error('Не удалось открыть предварительную версию. Проверьте, что ссылка скопирована целиком.');
 }
}
// Every file name contains a hash. After a release the names known to an open
// page are gone from the server, only a reload can get the new ones.
export async function outdated(){
 try{
   const own=document.querySelector('script[src*="app."]').getAttribute('src');
   const res=await fetch(location.pathname,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
   const page=await res.text();
   return res.ok&&/src="\.\/app\.[0-9a-f]+\.js"/.test(page)&&!page.includes(own);
 }catch{return false}
}
export const track=(name,signal)=>chunk(data.audio[name.toUpperCase()],signal,()=>{});
// The audio element can play a published track while it arrives.
export const trackLink=name=>published?'./play/'+data.audio[name.toUpperCase()]+'.bin':'';
// A group is a bundle of small files or one pack of a large library. The
// tables refer to packs by number.
const group=g=>data.packs[g]??g;
export const stages=data;
export const level=name=>data.levels[name]??[[],[]];
// Packs that contain a record the game has asked for, or the whole library.
export function packsFor(name,start,size){
 const hit=({at})=>start===undefined||at.some((from,i)=>i%2===0&&from<start+size&&at[i+1]>start);
 return data.packs.filter(g=>g.names[0]===name&&hit(g));
}
const sessions=new WeakMap();
// Spare downloads start nothing new while the player waits for something. The
// movie on screen limits the lanes of all archive downloads.
let urgent=0,open=Infinity;
const resting=[], wake=()=>{for(const go of resting.splice(0))go()};
export function share(lanes){open=lanes;wake();}
export async function stageFiles(list,vm,signal,{progress=()=>{},ready,alive,spare=false}={}){
 let started=sessions.get(vm);
 if(!started)sessions.set(vm,started=new Map());
 const queue=[...new Set(list.map(group))].filter(g=>started.get(g)!==true);
 const total=queue.reduce((sum,g)=>sum+g.size,0);
 let done=0;
 async function load(g){
   const blocks=[];
   for(const id of g.parts)blocks.push(await chunk(id,signal,alive,spare?'low':'auto'));
   const raw=await gunzip(blocks);
   // Decompression and worker initialization can overlap. Only the
   // transfer into the emulated filesystem needs a ready worker.
   if(ready)await ready;
   signal.throwIfAborted();
   if(g===data.code){
      vm.postMessage({type:'code',bytes:raw},[raw.buffer]);
      return;
   }
   if(g.partial){
      vm.postMessage({type:'file',name:g.names[0]+'.PART',bytes:raw},[raw.buffer]);
      return;
   }
   let p=0;
   for(const name of g.names){
      const end=p+manifest[name].size;
      if(end>raw.length)throw Error('Неполные данные '+name);
      const bytes=raw.slice(p,end);
      vm.postMessage({type:'file',name,bytes},[bytes.buffer]);p=end;
   }
 }
 // A bounded pool multiplexes downloads and yields to the current movie.
 // Two callers that need the same group share one request.
 async function lane(_,n){
   while(queue.length){
      if(n>=open||spare&&urgent){await new Promise(go=>resting.push(go));continue;}
      const g=queue.shift();
      let job=started.get(g);
      if(!job){
         job=load(g);
         // The game also runs without the translated modules.
         if(g===data.code)job=job.catch(e=>{signal.aborted||console.warn(e)});
         started.set(g,job);
         job.then(()=>started.set(g,true),()=>started.delete(g));
      }
      await job;
      done+=g.size;
      progress(done,total);
   }
   wake();
 }
 if(!spare)urgent++;
 try{await Promise.all(Array.from({length:Math.min(spare?2:4,queue.length)},lane));}
 finally{
   if(!spare&&!--urgent)wake();
 }
}
