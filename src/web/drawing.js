// Indexed NGI rendering on the actual surfaces before palette conversion.
// Less common modes re-enter the original code with an intact stack.
export function drawing(cpu){
 const handlers=new Map();
 let bytes,words,view;
 const pcBase=0x550000;
 cpu.mem_map(pcBase,4096);
 function refresh(){
   if(bytes===cpu.getHeap())return;
   bytes=cpu.getHeap(); words=new Int32Array(bytes.buffer);view=new DataView(bytes.buffer);
 }
 const map=cpu.translate;
 const int=addr=>words[map(addr,4)>>>2];
 function bind(pc,first,size,body){
   const alt=pcBase+handlers.size*16;
   cpu.mem_write(alt,cpu.mem_read(pc,first));
   cpu.mem_write(alt+first,[0xe9,...new Uint8Array(Int32Array.of(pc-alt-5).buffer)]);
   handlers.set(pc,()=>{
     refresh();
     const sp=cpu.reg_read(30), a=map(sp,size+4)>>>2;
     if(!body(a))return alt;
     cpu.reg_write(30,sp+size+4);
     return words[a];
   });
 }
 // 42bb20 scans 145 slots for every active ship, including empty slots.
 // Jump to the same object test when a candidate appears.
 handlers.set(0x42ce5f,()=>{
    refresh();
    const bp=map(cpu.reg_read('EBP')-0x5c,12)>>>2, subject=words[bp+2];
    const list=map(0x486e4c,145*268);
    let i=words[bp];
    while(++i<145){
       const p=list+i*268,kind=bytes[p+1];
       if(bytes[p] && i!==subject && (kind===3 || kind===10 || kind===11) && words[(p+60)>>>2]!==subject)break;
    }
    words[bp]=i;
    return i>=145?0x42d963:0x42cef2;
 });
 // 8-bit span clear. Other modes modify a second plane.
 bind(0x10101820,5,24,a=>{
   const n=words[a+3],color=words[a+4];
   if(words[a+2]!==0 || n<=0 || color!==Math.imul(color&255,0x1010101))return false;
   const dst=map(words[a+1],n);
   bytes.fill(color&255,dst,dst+n);
   return true;
 });
 // Carry from the low coordinate participates in the next texture
 // sample. Palette zero is transparent.
 bind(0x10101f70,2,36,a=>{
   const n=words[a+4]; if(n<1||n>4096)return false;
   const dest=map(words[a+1],n),src=map(words[a+2],1);
   const palette=words[a+3]?map(words[a+3]&~255,256):0;
   let lo=words[a+6]<<16,hi=words[a+5]<<8|(words[a+6]>>>16&255);
   const dLo=(words[a+8]<<16)>>>0,dHi=words[a+7]<<8|(words[a+8]>>>16&255);
   const mask=words[a+9];
   for(let j=0;j<n;j++){
      const pixel=bytes[src+(((hi<<8)|(hi>>>24))&mask)];
      if(pixel)bytes[dest+j]=palette?bytes[palette+pixel]:pixel;
      const sum=(lo>>>0)+dLo;
      lo=sum|0;hi=(hi+dHi+(sum>=4294967296?1:0))|0;
   }
   return true;
 });
 const dirty=(r,x,end)=>{
    if(words[r]>x)words[r]=x;
    if(words[r+1]<end)words[r+1]=end;
 };
 function finish(s,op){
   bytes[(s<<2)+0x4b]=op;words[s+34]++;return true;
 }
 function span(dst,src,len,mask,shade){
   if(shade){
      for(let j=0;j<len;j++){
         const idx=bytes[src+j];
         if(idx!==mask)bytes[dst+j]=bytes[shade+(idx<<8)+bytes[dst+j]];
      }
   }else if(mask<0)bytes.copyWithin(dst,src,src+len);
   else for(let j=0;j<len;j++){
      const idx=bytes[src+j];if(idx!==mask)bytes[dst+j]=idx;
   }
 }
 function surface(a){
   if(int(0x10025054)||int(0x100291e0)!==0x101016c0)return 0;
   const b=map(words[a+1],0x130);
   return bytes[b+0x93]?0:b>>>2;
 }
 // NGB sprites use inclusive signed bounds. Compressed rows have a
 // directory at byte 16 followed by skip/count pairs and literal bytes.
 function ngb(a,shaded){
   const s=surface(a);
   if(!s)return false;
   const b=map(words[a+2],16),type=view.getUint32(b+12,true);
   if(type!==0x1efcdab&&type!==0x1f0cdab)return false;
   const x0=view.getInt16(b,true)+words[s+1],y0=view.getInt16(b+2,true)+words[s+2];
   const x1=view.getInt16(b+4,true)+words[s+1],y1=view.getInt16(b+6,true)+words[s+2];
   const left=words[s+27],right=words[s+29];
   const start=Math.max(y0,words[s+28]),end=Math.min(y1,words[s+30]);
   if(start>end||x1<left||x0>right)return true;
   const mark=!bytes[(s<<2)+72], key=bytes[b+9]?bytes[b+8]:-1;
   let shade=0;
   if(shaded&&words[s+22]){
      if(bytes[(s<<2)+146]!==1||int(0x100291f4)!==0x101019a0||(type!==0x1efcdab&&key>=0))return false;
      shade=map(int(words[s+22]+72)&~255,65536);
   }
   if(type===0x1efcdab){
      for(let y=start;y<=end;y++){
         const r=s+76+y*4,dst=map(words[r+2],1);
         let p=b+view.getUint32(b+16+4*(y-y0),true),x=x0;
         for(;;){
            const pair=view.getUint32(p,true);p+=4;
            if(pair&0x8000)break;
            const n=pair>>>16;
            x+=pair&65535;
            const l=Math.max(left,x),h=Math.min(right,x+n-1);
            if(l<=h){
               if(mark)dirty(r,l,h);
               span(dst+l,p+l-x,h+1-l,-1,shade);
            }
            x+=n;p+=n;
         }
      }
   }else{
      const l=Math.max(x0,left),h=Math.min(x1,right);
      for(let y=start;y<=end;y++){
         const r=s+76+y*4;
         if(mark)dirty(r,l,h);
         span(map(words[r+2]+l,h+1-l),b+16+(y-y0)*(x1-x0+1)+l-x0,h+1-l,key,shade);
      }
   }
   return finish(s,17);
 }
 bind(0x10010d30,3,8,a=>ngb(a,false));
 bind(0x10011180,3,8,a=>ngb(a,true));
 // Bottom-up RLE8 cockpit panels.
 bind(0x10012ce0,3,8,a=>{
    const s=surface(a),b=map(words[a+2],32)>>>2;
    if(!s||(words[a+2]&3)||words[b+5]!==0x52420000||int(0x100291e4)!==0x10101710)return false;
    const x0=words[s+1]+words[b],y0=words[s+2]+words[b+1];
    const left=words[s+27],right=words[s+29],top=words[s+28],bottom=words[s+30];
    let x=x0,y=y0+words[b+3]-1;
    if(x0>right||x0+words[b]<=left||y<top||y0>bottom)return true;
    // The original bottom-edge RLE clipping skips partial delta records.
    // It changes glyphs near a subpanel boundary, so let NGI handle it.
    if(y>bottom)return false;
    const mark=!bytes[(s<<2)+72];
    let p=map(words[b+4],2);
    while(y>=Math.max(top,y0)&&p+1<bytes.length){
       const repeat=bytes[p++],v=bytes[p++];
       if(!repeat && v<=2){
          if(v===0){x=x0;y--;continue;}
          if(v===1)break;
          x+=bytes[p++];y-=bytes[p++];continue;
       }
       const len=repeat||v;
       const l=Math.max(left,x),h=Math.min(right,x+len-1);
       if(y<=bottom&&l<=h){
          const r=s+76+y*4,dst=map(words[r+2]+l,h+1-l);
          if(mark)dirty(r,l,h);
          if(repeat)bytes.fill(v,dst,dst+h+1-l);
          else bytes.copyWithin(dst,p+l-x,p+h+1-x);
       }
       x+=len;if(!repeat)p+=(len+1)&~1;
    }
    return finish(s,19);
 });
 // Indexed point and stippled line primitives use screen-space clipping.
 // The line's pattern advances on the major axis even outside the window.
 bind(0x10010c10,4,16,a=>{
    const s=surface(a),c=words[a+2];
    if(!s||(!(c&65536)&&words[s+22]))return false;
    const x=words[a+3]+words[s+1],y=words[a+4]+words[s+2];
    if(x<words[s+27]||y<words[s+28]||x>words[s+29]||y>words[s+30])return true;
    const r=s+76+y*4;
    dirty(r,x,x);
    bytes[map(words[r+2]+x,1)]=c;
    return finish(s,28);
 });
 bind(0x10012080,3,28,a=>{
    const s=surface(a),color=words[a+2],mask=words[a+3];
    if(!s||(!(color&65536)&&words[s+22])||int(0x10025058)||(color&~0x100ff))return false;
    const l=words[s+27],t=words[s+28],r=words[s+29],b=words[s+30];
    let x=words[a+4]+words[s+1],y=words[a+5]+words[s+2];
    let u=words[a+6]+words[s+1],v=words[a+7]+words[s+2];
    const dx=Math.abs(u-x),dy=Math.abs(v-y);
    if(dx+dy>8192)return false;
    const vertical=dy>dx;
    if(vertical?y>v:x>u){const a=x,c=y;x=u;y=v;u=a;v=c;}
    if(!dy && dx && y>=t && y<=b && x<=r && u>=l)dirty(s+76+y*4,Math.max(l,x),Math.min(r,u));
    const n=vertical?dy:dx,other=vertical?dx:dy,inc=(vertical?u>x:v>y)?1:-1;
    let err=2*other-n;
    for(let j=0,bit=x+y;j<=n;j++,bit++){
       if(x>=l&&x<=r&&y>=t&&y<=b&&(mask&(1<<bit))){
         const row=s+76+y*4;
         dirty(row,x,x);
         bytes[map(words[row+2]+x,1)]=color;
       }
       if(err>=0){if(vertical)x+=inc;else y+=inc;err-=2*n;}
       if(vertical)y++;else x++;err+=2*other;
    }
    return finish(s,22);
 });
 return handlers;
}
