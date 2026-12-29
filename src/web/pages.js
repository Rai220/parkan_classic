// Published assets are staged separately from the encrypted source archive.
// A local checkout can still run with a selected folder or a preview link.
import manifest from './manifest.json';
const data=__INVENTORY__;
export const filmsIndex=data.films;
let key, published=false;
export const online=()=>published||!!key;
export function useFolder(){published=false;key=null}
export async function fetchBytes(url,signal){
 for(let n=0;n<3;n++){
    const controller=new AbortController();
    const abort=()=>controller.abort();
    signal?.throwIfAborted();
    signal?.addEventListener('abort',abort,{once:true});
    const timeout=setTimeout(abort,45000);
    try{
       const res=await fetch(url,{signal:controller.signal,cache:n?'reload':'force-cache',credentials:'omit',referrerPolicy:'no-referrer'});
       if(!res.ok)throw Error('HTTP '+res.status);
       return new Uint8Array(await res.arrayBuffer());
    }catch(e){
       signal?.throwIfAborted();
       if(n===2)throw Error('Не удалось загрузить данные. Проверьте подключение к сети и повторите попытку. '+e.message);
       await new Promise(done=>setTimeout(done,400*2**n));
    }finally{
       clearTimeout(timeout);signal?.removeEventListener('abort',abort);
    }
 }
}
export async function chunk(id,signal){
 if(!online()||!id)throw Error('Фрагмент недоступен');
 if(published)return fetchBytes('./play/'+id+'.bin',signal);
 const src=await fetchBytes('./data/'+id+'.bin',signal);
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
export const track=(name,signal)=>chunk(data.audio[name.toUpperCase()],signal);
export async function stageFiles(stage,vm,signal,progress,vmReady,filter=()=>true){
 const groups=data[stage].filter(g=>filter(g.names[0]));
 if(!groups.length)return;
 const total=groups.reduce((sum,g)=>sum+g.size,0);
 let done=0;
 // Keep at most one compressed archive and its result per decoding lane.
 // A bounded pool multiplexes downloads without starving the current movie.
 const queue=groups.slice().sort((a,b)=>b.size-a.size);
 const jobs=queue.map(g=>({...g,blocks:[],left:g.parts.length}));
 const parts=jobs.flatMap(g=>g.parts.map((id,i)=>({id,i,g})));
 async function lane(){
   while(parts.length){
      const {id,i,g}=parts.shift();
      const block=await chunk(id,signal);
      signal.throwIfAborted();
      g.blocks[i]=block;
      done+=block.byteLength;
      progress(done,total);
      if(--g.left)continue;
      const stream=new Blob(g.blocks).stream().pipeThrough(new DecompressionStream('gzip'));
      g.blocks=[];
      const raw=new Uint8Array(await new Response(stream).arrayBuffer());
      // Decompression and worker initialization can overlap. Only the
      // transfer into the emulated filesystem needs a ready worker.
      if(vmReady)await vmReady;
      if(g.partial){
         signal.throwIfAborted();
         const name=g.names[0]+'.PART';
         vm.postMessage({type:'file',name,bytes:raw},[raw.buffer]);
         continue;
      }
      let p=0;
      for(const name of g.names){
         signal.throwIfAborted();
         const end=p+manifest[name].size;
         if(end>raw.length)throw Error('Неполные данные '+name);
         const bytes=g.names.length===1?raw:raw.slice(p,end);
         vm.postMessage({type:'file',name,bytes},[bytes.buffer]);p=end;
      }
   }
 }
 await Promise.all(Array.from({length:stage==='boot'?3:4},lane));
}
