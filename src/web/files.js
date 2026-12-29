import manifest from './manifest.json';
export const names=Object.keys(manifest);
export const movies=names.filter(k=>k.endsWith('.NAV')).map(x=>x.slice(6,-4));
const local=new Map();
globalThis.__parts=Object.create(null);
export function decode(base64){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(base64);
    const bits=atob(base64), out=new Uint8Array(bits.length);
    for(let i=0;i<out.length;i++)out[i]=bits.charCodeAt(i);
    return out;
}
const reading=new Map();
export function select(files){
    local.clear();
    for(const f of files){
        const name=f.name.toUpperCase();
        const key=(/\.(NAV|OGG)$/.test(name)?'MUSIC/':'')+name;
        if(manifest[key] && manifest[key].size===f.size)local.set(key,f);
    }
    const missing=names.filter(k=>!local.has(k) && !['EULA.TXT','PARKANR.HLP','CD_ROM.CFG'].includes(k));
    if(missing.length){local.clear();throw new Error('Нужна папка русской версии GOG с MUSIC. Проверьте файлы '+missing.slice(0,3).join(', '));}
}
async function part(tag){
    const el=document.createElement('script');
    el.src='./Data/'+tag+'.js';el.async=true;
    try{
        await new Promise((resolve,reject)=>{
            el.onload=resolve;el.onerror=()=>reject(Error('Папка Data недоступна. Распакуйте архив целиком или выберите папку Parkan.'));
            document.head.append(el);
        });
        const [codec,text]=globalThis.__parts[tag], bytes=decode(text);
        if(codec==='raw')return bytes;
        if(!globalThis.DecompressionStream) throw Error('Нужен современный браузер с поддержкой gzip.');
        const decoded=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Uint8Array(await new Response(decoded).arrayBuffer());
    }finally{el.remove();delete globalThis.__parts[tag];}
}
async function load(key) {
    const file=manifest[key];
    if(!file)throw Error('Файл отсутствует в списке ресурсов: '+key);
    let bytes;
    if(local.size){
        if(!local.has(key))return new Uint8Array();
        bytes=new Uint8Array(await local.get(key).arrayBuffer());
    }else bytes=await part(file.tag);
    if(bytes.length!==file.size)throw Error('Повреждён файл '+key);
    if(crypto.subtle && key.match(/\.(DLL|EXE)$/)){
        const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
        if(Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')!==file.hash)throw Error('Другая версия '+key);
    }
    return bytes;
}
export function read(name){
    const key=name.toUpperCase();
    if(!reading.has(key))reading.set(key,load(key).finally(()=>reading.delete(key)));
    return reading.get(key);
}
