// Keep the v1 campaign record readable by existing installations. Compare
// whole slots, not just their names or timestamps (which can coincide).
function sameSlot(a,b,prefix){
    const names=Object.keys(a).filter(k=>k.startsWith(prefix));
    if(names.length!==Object.keys(b).filter(k=>k.startsWith(prefix)).length)return false;
    for(const name of names){
        const x=a[name],y=b[name];
        if(!y||x.length!==y.length)return false;
        for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false;
    }
    return true;
}

export function mergeSlots(base,current,changes){
    const touched=new Set();
    for(const path of Object.keys(changes)){
        const prefix=/^GAME[0-9]\.SAV\//.exec(path)?.[0];
        if(!prefix)throw Error('Invalid slot path');
        touched.add(prefix);
    }
    if(!touched.size)throw Error('Empty save');
    for(const prefix of touched){
        if(changes[prefix+'STARSEC.DBN']?.length!==0x33fac || !changes[prefix+'GAMENAME.DBN']?.length)
            throw Error('Incomplete slot');
        if(!sameSlot(base,current,prefix)&&!sameSlot(changes,current,prefix))
            return {slots:current,conflict:prefix[4]};
    }
    // Dropped inventories must disappear only in the slot being saved.
    const slots={...current};
    for(const path of Object.keys(slots)){
        if(touched.has(path.slice(0,path.indexOf('/')+1)))delete slots[path];
    }
    return {slots:Object.assign(slots,changes)};
}

function open(){
    return new Promise((resolve,reject)=>{
        const r=indexedDB.open('ParkanClassic-Web',1);
        r.onupgradeneeded=()=>r.result.createObjectStore('saves');
        r.onsuccess=()=>resolve(r.result);
        r.onerror=()=>reject(r.error);
    });
}

// The read, comparison and put share a single readwrite transaction.
// IndexedDB serializes these transactions across tabs on the same origin.
async function transaction(base,changes){
    const db=await open();
    try{
        return await new Promise((resolve,reject)=>{
            const tx=db.transaction('saves',changes?'readwrite':'readonly');
            const store=tx.objectStore('saves');
            const read=store.get('campaign');
            let result,problem;
            read.onsuccess=()=>{
                try{
                    const current=read.result||{};
                    result=changes?mergeSlots(base,current,changes):{slots:current};
                    if(changes&&!result.conflict)store.put(result.slots,'campaign');
                }catch(e){problem=e;tx.abort()}
            };
            tx.oncomplete=()=>resolve(result);
            tx.onabort=()=>reject(problem||tx.error||Error('Save transaction aborted'));
        });
    }finally{db.close()}
}
export async function readSlots(){return (await transaction()).slots}
export function saveSlots(base,changes){return transaction(base,changes)}

// The game's own snapshot lives beside the ten slots under its own key. A quick
// one (pause, F8, approach) replaces only what its campaign has written or continued.
// Anything else, such as the previous campaign or another tab, gives way only
// to a firm one: a minute of play or a return from a sortie.
export function mayReplace(current,next){
    return !current||next.firm||current.run===next.run||current.time===next.after;
}
export async function snapshot(next){
    const db=await open();
    try{
        return await new Promise((resolve,reject)=>{
            const tx=db.transaction('saves',next?'readwrite':'readonly');
            const store=tx.objectStore('saves');
            const read=store.get('auto');
            read.onsuccess=()=>{
                if(next&&mayReplace(read.result,next))store.put({run:next.run,time:Date.now(),files:next.files},'auto');
            };
            tx.oncomplete=()=>resolve(read.result);
            tx.onabort=()=>reject(tx.error||Error('Save transaction aborted'));
        });
    }finally{db.close()}
}
