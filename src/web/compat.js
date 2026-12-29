// Small stand-ins that extend support to Safari 15.4, Firefox 90 and the
// Chromium 96 family. Current browsers never reach any of this code.
AbortSignal.prototype.throwIfAborted??=function(){
 if(this.aborted)throw this.reason??new DOMException('Aborted','AbortError');
};
export async function gunzip(blocks){
 const blob=new Blob(blocks);
 if(!globalThis.DecompressionStream)return inflate(new Uint8Array(await blob.arrayBuffer()));
 return new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
// Lookup by the next bits of the stream. An entry is symbol*16+length.
function codes(lengths){
 const count=new Uint16Array(16),next=new Uint16Array(16);
 for(const n of lengths)count[n]++;
 count[0]=0;
 let bits=15;while(bits>1&&!count[bits])bits--;
 for(let n=1,code=0;n<16;n++)next[n]=code=code+count[n-1]<<1;
 const table=new Uint16Array(1<<bits);
 lengths.forEach((n,symbol)=>{
    if(!n)return;
    let from=next[n]++,at=0;
    for(let i=0;i<n;i++,from>>=1)at=at<<1|from&1;
    for(;at<table.length;at+=1<<n)table[at]=symbol<<4|n;
 });
 return {table,mask:table.length-1};
}
const order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
export function inflate(src){
 const bad=()=>{throw Error('Повреждены сжатые данные')};
 const size=src.length;
 if(size<18||src[0]!==31||src[1]!==139||src[2]!==8)bad();
 // The name is the only optional header field that our packers can write.
 let p=10;
 if(src[3]&~8)bad();
 if(src[3]&8)while(src[p++]);
 const out=new Uint8Array(new DataView(src.buffer,src.byteOffset).getUint32(size-4,true));
 let o=0,hold=0,have=0;
 const need=n=>{while(have<n){hold|=src[p++]<<have;have+=8;}};
 const take=n=>{need(n);const v=hold&(1<<n)-1;hold>>>=n;have-=n;return v;};
 const symbol=({table,mask})=>{
    need(15);
    const e=table[hold&mask],n=e&15;
    if(!n)bad();
    hold>>>=n;have-=n;return e>>4;
 };
 for(let last=0;!last;){
    last=take(1);
    const type=take(2);
    if(type===0){
       p-=have>>3;hold=have=0;
       const n=src[p]|src[p+1]<<8;p+=4;
       if(p+n>size||o+n>out.length)bad();
       out.set(src.subarray(p,p+n),o);p+=n;o+=n;continue;
    }
    let lit,dist;
    if(type===1){
       lit=codes(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8));dist=codes(Array(30).fill(5));
    }else if(type===2){
       const nl=take(5)+257,nd=take(5)+1,nc=take(4)+4,meta=Array(19).fill(0),all=[];
       for(let i=0;i<nc;i++)meta[order[i]]=take(3);
       const m=codes(meta);
       while(all.length<nl+nd){
          const s=symbol(m);
          if(s<16)all.push(s);
          else for(let v=s===16?all[all.length-1]:0,n=s===16?3+take(2):s===17?3+take(3):11+take(7);n--;)all.push(v);
       }
       lit=codes(all.slice(0,nl));dist=codes(all.slice(nl));
    }else bad();
    for(;;){
       const s=symbol(lit);
       if(s<256){out[o++]=s;continue;}
       if(s===256)break;
       let n=s-254;
       if(s===285)n=258;
       else if(s>264){const x=s-261>>2;n=(4+(s-265&3)<<x)+3+take(x);}
       let d=symbol(dist)+1;
       if(d>4){const x=d-3>>1;d=(2+(d-1&1)<<x)+1+take(x);}
       if(d>o||o+n>out.length||p>size)bad();
       for(const end=o+n;o<end;o++)out[o]=out[o-d];
    }
 }
 if(o!==out.length)bad();
 return out;
}
