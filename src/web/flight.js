// The original code sets up the view, transforms and shading parameters.
// Each loop below starts and ends at a guest instruction boundary. If a mesh
// uses another rendering path, let the guest process that face as usual.
export function installFlight(cpu, fast) {
  const transform = 0x436cfd, lighting = 0x437354, faces = 0x4361d9;
  const original = fast.process;
  const word = addr => cpu.translate(addr, 4) >>> 2;
  const value = new Float32Array(1), bits = new Uint32Array(value.buffer);
  const r = Math.fround;
  let I, F;

  // Only the staging loops are batched. Original callers still compute
  // navigation angles, target highlights, material selection and clipping.
  const loops=new Map();
  const read=a=>I[word(a)];
  function plot(surface,x,y,color,shade=0){
    const row=surface+76+4*y;
    if(I[row]>x) I[row]=x;
    if(I[row+1]<x) I[row+1]=x;
    const at=cpu.translate(I[row+2]+x,1), B=cpu.getHeap();
    B[at]=shade?B[shade+(color<<8)+B[at]]:color;
  }

  // PARKAN 431b90 draws two scales of 41 arrows. Adjacent arrows
  // contain 3 VRT primitives each. Leave the last one in the guest so
  // registers and flags at the end of each scale are unchanged.
  function gauge(bp,horizontal){
    const B=cpu.getHeap(),s=word(I[bp+2]),group=I[bp+4];
    const next=horizontal?0x4322fc:0x431e68;
    I[bp-19]=0;
    if(read(0x10025054)||read(0x10025058)||B[(s<<2)+147]||
        I[bp-(horizontal?16:8)]!==41 || I[bp-14]!==20 || I[bp-39]!==4 ||
        group<0 || group>7)return next;
    const x=I[s+1]+I[bp+(horizontal?7:5)],y=I[s+2]+I[bp+(horizontal?-40:6)];
    if((horizontal?x+4:x)<I[s+27] || (horizontal?x+162:x+4)>I[s+29] ||
       (horizontal?y:y-160)<I[s+28] || (horizontal?y+4:y-2)>I[s+30])return next;
    const base=word(horizontal?0x4aa780:0x4aa590)+group*41;
    for(let i=0;i<40;i++){
      const c=I[base+i],q=(i+1)*4;
      for(let j=0;j<3;j++){
        const reach=i===20?1:i<20?j:2-j;
        for(let k=2-reach;k<=2+reach;k++){
           if(horizontal)plot(s,x+q+j,y+k,c);
           else plot(s,x+k,y-q+j,c);
        }
      }
    }
    I[s+34]+=120;
    B[(s<<2)+75]=28;
    I[bp-19]=40;
    return next;
  }
  loops.set(0x431e56,bp=>gauge(bp,false));
  loops.set(0x4322ea,bp=>gauge(bp,true));

  // PARKAN 425ca0. Ordinary projected stars are consecutive in the
  // guest's draw list. Stop before a special sprite, selected system or
  // ship and let the game resume at its original bounds check.
  loops.set(0x42680c,bp=>{
    const B=cpu.getHeap(),s=word(read(0x4aa494)),end=read(0x4aa4c0);
    let i=I[bp-86];
    if(i>=0 && i<end && end<=4096 && !read(0x10025054) && !B[(s<<2)+147]){
      const fog=I[s+22],mode=B[(s<<2)+146];
      const shade=fog&&mode?cpu.translate(read(fog+72),65536):0;
      const dir=word(0x49e5f0),stars=read(0x44a81c),systems=read(0x469c00);
      const cx=read(0x49e5c8)+I[s+1],cy=read(0x49e5cc)+I[s+2],offset=read(0x4aa140);
      const selected=read(0x49d99c)===read(0x49d998)?-1:systems+read(0x49d99c);
      for(;i<end;i++){
        const p=dir+3*i, id=I[p+2];
        if(id<0||id>=stars||id===selected)break;
        const type=B[cpu.translate(0x479a1c+id,1)];
        const color=B[cpu.translate(id<systems?0x469c04+16*id:0x471d25+64*(id-systems),1)];
        if(color===0||type===2||type===3)break;
        const x=I[p]+cx,y=I[p+1]+offset+cy;
        if(x>=I[s+27] && x<=I[s+29] && y>=I[s+28] && y<=I[s+30]){
          if(fog&&!mode)break;
          plot(s,x,y,color,shade);
          B[(s<<2)+75]=28;
          I[s+34]++;
        }
        I[bp-105]=id;
        I[p+1]+=offset;
      }
    }
    I[bp-86]=i;
    cpu.reg_write(19,i);
    return 0x426812;
  });

  // 4363b0 also builds vertices for triangles that use a nonstandard
  // fade table. Retain the exact 32-bit stores and delegate the actual
  // draw and material restore to the original caller in this variant.
  loops.set(0x4363c4,bp=>{
    const n=I[bp-40];
    I[bp-39]=0;
    if(n!==3 || !I[bp+4] || (cpu.reg_read(246)&0xf00)!==0x200)return 0x4363ce;
    const table=word(I[bp+2]),pos=word(I[bp+3]);
    const ambient=F[word(0x44b964)],black=F[word(0x44552c)],white=F[word(0x445530)];
    I[bp-37]=I[table+17];
    for(let j=0;j<3;j++){
      const id=I[table+j+1],v=pos+5*id,q=bp-36+8*j;
      I[bp-4+j]=id;
      I[q]=I[v]; I[q+1]=I[v+1]; I[q+2]=I[v+2];
      I[q+3]=I[table+5+j]; I[q+4]=I[table+9+j];
      const raw=r(F[table+13+j]+ambient);
      F[q+5]=F[q+6]=F[q+7]=raw<black?0:raw>white?1:raw;
    }
    I[bp-39]=3;
    return 0x43642d;
  });
  // World translation applies the current speed to the unprojected
  // positions. Keep the terminal iteration and the reference system
  // adjustment in the original x87 loop.
  loops.set(0x426716,bp=>{
    let start=read(0x44a81c);
    if(start>=0 && start<2499 && !(cpu.reg_read(246)&0xc00)){
      const pos=word(0x490620),shift=F[bp-74];
      for(let j=pos+start*3;j<pos+2499*3;j+=3)F[j]-=shift;
      start=2499;
    }
    cpu.reg_write(19,start);
    return 0x42671b;
  });

  // Only skip the broad phase for demonstrably distant candidates.
  // FSTP rounds each coordinate delta before the three comparisons.
  // Near objects, docking, and all actual interactions use game code.
  loops.set(0x42ce56,bp=>{
    const a=word(0x486e4c),p=word(0x490618),subject=I[bp-21];
    const limit=F[bp-19],side=F[bp-5],s=a+subject*67,t=p+3*I[s+6];
    let index=0;
    if(subject>=0 && subject<145 && (cpu.reg_read(246)&0xf00)===0x200){
      for(;index<145;index++){
        const o=a+index*67,kind=I[o]>>>8&255;
        if(!(I[o]&255)||index===subject||(kind!==3&&kind!==10&&kind!==11)||I[o+15]===subject)continue;
        const q=p+3*I[o+6];
        const dx=r(Math.abs(F[q]-F[t])),dy=r(Math.abs(F[q+1]-F[t+1])),dz=r(Math.abs(F[q+2]-F[t+2]));
        const zmax=r(I[o+5]+I[s+5]);
        if(I[o+15]!==-1 ? !(dx+dy+dz>=limit) : !(dx>=side||dy>=side||dz>=zmax))break;
        F[bp-6]=dx;F[bp-9]=dy;F[bp-13]=dz;F[bp-31]=zmax;
      }
    }
    I[bp-23]=index;
    return 0x42ce68;
  });

  // Clear the 8-bit bridge plane in rows while keeping NGI's original
  // dirty intervals, clip, palette and end-of-primitive bookkeeping.
  loops.set(0x1000218f,()=>{
    const sp=word(cpu.reg_read(30)),s=word(I[sp+14]),B=cpu.getHeap();
    const top=I[sp+10],bottom=I[sp+12],left=I[sp+9],width=I[sp+7];
    if(I[sp+4]!==1||read(0x100291ec)!==0x10101820||width<=0||width>640||top<0||bottom>=480){
      cpu.reg_write('EDI',top);
      return 0x10002193;
    }
    const c=I[sp+6]&255;
    for(let y=top;y<=bottom;y++){
      const start=cpu.translate(I[s+y*4+78]+left,width);
      B.fill(c,start,start+width);
    }
    return 0x100021d7;
  });
  // N3D returns old depth spans to a linked free list, in row order,
  // then takes one span per row. Do not reverse the order of either list.
  loops.set(0x100020d7,()=>{
    const surface=cpu.reg_read(22),s=word(surface),sp=word(cpu.reg_read(30));
    const top=I[s+24],bottom=I[s+26],pool=word(I[s+66]);
    if(top<0||bottom>=480||bottom<top||!I[s+66]||I[pool+1]<=bottom-top){
      cpu.reg_write('EBX',top);
      return 0x100020da;
    }
    let free=I[pool],count=I[pool+1];
    for(let y=top;y<=bottom;y++){
      let item=I[s+79+4*y];
      while(item){
        const v=word(item),next=I[v+3];
        I[v+3]=free;
        free=item;item=next;count++;
      }
    }
    const width=I[s+31],z=I[sp+16];
    for(let y=top;y<=bottom;y++){
      const v=word(free);
      I[s+79+4*y]=free;
      free=I[v+3];count--;
      I[v+3]=I[v+2]=0;
      I[v]=width;I[v+1]=z;
    }
    I[pool]=free;I[pool+1]=count;
    I[sp+5]=width;
    return 0x10002185;
  });

  // 10012671. During jumps fill indexed rows via NGI32BL's own palette
  // lookup. The final row and all non-indexed modes stay in NGI.
  loops.set(0x10012671,()=>{
    const sp=word(cpu.reg_read(30)),esi=cpu.reg_read('ESI'),top=cpu.reg_read('EBP')|0;
    const left=cpu.reg_read('EDI')|0,right=I[sp+8],bottom=I[sp+9],n=I[sp+11];
    let k=top;
    if(bottom>top && bottom-top<480 && I[sp+10]===1 && I[sp+12]===0x10101760 &&
      n>0 && n<=640 && n===right-left+1){
      const B=cpu.getHeap(),p=word(esi);
      const shade=B[cpu.translate((I[sp+5]&~255)|(I[sp+51]&255),1)];
      for(;k<bottom;k++){
        const row=p+(k-top)*4;
        I[row]=Math.min(I[row],left);I[row+1]=Math.max(I[row+1],right);
        const start=cpu.translate(I[row+2]+left,n);
        B.fill(shade,start,start+n);
      }
      cpu.reg_write('ESI',esi+16*(bottom-top));
      cpu.reg_write('EBP',bottom);
    }
    const row=word(esi+16*(k-top));
    if(I[row]>left)I[row]=left;
    return 0x10012677;
  });

  // vrtRotateImageOld computes fixed-point starting UVs once per row.
  // The x87 FISTP rounds to nearest, ties to even.
  function nearest(x){
    const n=Math.floor(x);
    return x-n===.5 ? n+(n&1) : Math.round(x);
  }
  loops.set(0x10014a65,()=>{
    const sp=word(cpu.reg_read(30)),start=cpu.reg_read('EDI')|0,stop=I[sp+4];
    let esi=cpu.reg_read('ESI');
    if(stop>start && stop-start<480 && cpu.reg_read('EBX')===1 &&
       cpu.reg_read('EBP')===16 && (cpu.reg_read(246)&0xf00)===0x200){
      const cx=I[sp+26],sx=F[sp+5],sy=F[sp+11],c=F[sp+6],s=F[sp+7],bias=F[sp+8];
      let y=I[sp+25];
      for(let k=start,p=word(esi);k<stop;k++,p+=4){
        const tx=((I[p-3]-cx)|0)*sx,ty=y*sy;
        I[p-1]=nearest(ty*c+tx*s+bias);
        I[p]=nearest(tx*c+bias-ty*s);
        y=(y+I[sp+27])|0;
      }
      esi+=16*(stop-start);
      I[sp+25]=y;
      cpu.reg_write('EDI',stop);
      cpu.reg_write('ESI',esi);
    }
    cpu.reg_write(22,read(esi-12));
    return 0x10014a68;
  });
  // The engine has four 145-entry scans. Retest the table on every
  // iteration, since a preceding object may activate or remove another.
  for(const [pc,slot,reg] of [[0x4100ff,14,24],[0x42bb6b,21,19],[0x42c558,21,22],[0x430373,29,24]]){
    loops.set(pc,bp=>{
      let i=I[bp-slot]+1;
      const table=word(0x486e4c);
      while(i>=0 && i<144){
        const state=I[table+67*i],kind=state>>>8&255;
        if((state&255) && (pc!==0x4100ff || kind===2 || kind===10 || kind===12))break;
        i++;
      }
      I[bp-slot]=i;
      cpu.reg_write(reg,i);
      return pc+9;
    });
  }

  // Decay of the two gauge palettes precedes the selected bearing mark.
  for(const [pc,offset] of [[0x431d99,0x4aa590],[0x432238,0x4aa780]]){
    loops.set(pc,bp=>{
      const channel=I[bp+4],n=I[bp-(pc===0x431d99?8:16)];
      let i=0;
      if(channel>=0 && channel<8 && n===41){
        const base=word(offset)+41*channel,minimum=I[bp+2*channel-35];
        for(;i<40;i++)I[base+i]=I[base+i]>minimum?I[base+i]-1:minimum;
      }
      I[bp-19]=i;
      return pc+7;
    });
  }

  function move(bp, mesh) {
    const src = word(I[mesh+7]), dst = word(I[mesh+8]), n = I[mesh+6];
    for (let j=0; j<n*5; j+=5) {
      const x=F[src+j], y=-F[src+j+2], z=F[src+j+1];
      F[dst+j]   =  x*F[bp-1] + F[bp+3] + y*F[bp-4] + z*F[bp-9];
      F[dst+j+2] = -(x*F[bp-2] + F[bp+4] + y*F[bp-6] + z*F[bp-10]);
      F[dst+j+1] =  x*F[bp-3] + F[bp+5] + y*F[bp-7] + z*F[bp-11];
    }
    I[bp-8] = n;
    cpu.reg_write('EAX', n);
    return 0x436d0f;
  }

  function light(bp, mesh) {
    const pos=word(I[mesh+8]), table=word(I[mesh+10]), n=I[mesh+6], count=I[mesh+9];
    const lx=F[bp-45], ly=F[bp-44], lz=F[bp-43];
    // The release saturates lighting at 0.95, before averaging per vertex.
    const white=F[word(0x445540)];
    const acc=word(0x4ab148), roots=word(0x1090a7b8);
    F.fill(0,acc,acc+2*n);
    for (let i=0,p=table; i<count; i++,p+=19) {
      const k=I[p];
      let x=0, y=0, z=0, a=pos+5*I[p+k];
      // Newell normal from MRT32.mrtGetPlane. Only z is spilled on each edge.
      for (let j=1; j<=k; j++) {
        const b=pos+5*I[p+j];
        x += (F[b+2]+F[a+2])*(F[a+1]-F[b+1]);
        y += (F[b]+F[a])*(F[a+2]-F[b+2]);
        z = r(z+(F[a]-F[b])*(F[b+1]+F[a+1]));
        a=b;
      }
      // Reciprocal square root seeded from the game's mantissa table.
      // Preserve both iterations and the x87 stores to 32-bit floats.
      value[0]=x*x+y*y+z*z;
      const m=value[0], e=bits[0];
      bits[0]=((0x5f000000-((e>>>23&255)<<22))&0xff800000) | (I[roots+(e>>>17&127)]<<15);
      let f=value[0];
      f=r((3-m*f*f)*f*.5);
      f=(3-m*f*f)*f*.5;
      const nx=r(f*r(x)), ny=r(r(f)*r(y)), nz=r(r(f)*z);
      const raw=r(nx*lx+ny*ly+nz*lz);
      const intensity=raw<0 ? 0 : raw>white ? 1 : raw;
      for (let j=1; j<=k; j++) {
        const d=acc+I[p+j]*2;
        F[d]+=intensity;
        F[d+1]++;
      }
    }
    for (let i=0,p=acc; i<n; i++,p+=2) F[p]=F[p+1]>0?F[p]/F[p+1]:0;
    for (let i=0,p=table; i<count; i++,p+=19) {
      for (let j=1; j<=I[p]; j++) I[p+12+j]=I[acc+2*I[p+j]];
    }
    I[bp-40]=count;
    cpu.reg_write('EDX', count);
    return 0x437647;
  }

  function draw(frame, bp, mesh, cw) {
    const display=I[word(0x4aa494)], d=word(display), obj=I[d+70], fog=I[d+22];
    const flags=I[word(0x4b3484)]|2;
    const end=I[mesh+9], first=I[bp-1];
    if (first>=end || !obj || I[d+72] || !fog || I[word(fog)+1]!==1 ||
        !I[word(0x44b974)] || flags!==2 || I[word(0x10025058)] ||
        cpu.getHeap()[cpu.translate(display+0x92,1)] ||
        cpu.getHeap()[cpu.translate(0x100291a4,1)] ||
        I[word(0x10029268)]!==0x10102c10) return;
    const o=word(obj), pos=word(I[mesh+8]), table=word(I[mesh+10]);
    const materials=word(0x4aa970), ambient=F[word(0x44b964)];
    const verts=frame-176, out=word(verts), sp=frame-412;
    // After ambient lighting, intensities below .01 or above .99 saturate.
    const black=F[word(0x44552c)], white=F[word(0x445530)];
    const invoke=fast.invoke;
    for(let i=first,p=table+19*first;i<end;i++,p+=19){
      const id=I[p+17];
      if (I[p]!==3 || id<0 || (I[p+18]&65535)) break;
      const mat=0x4af600+32*id, m=word(mat);
      if (!I[m+4] || (I[m+5]&0x1000000)) break;
      // PARKAN: three 32-byte n3d vertices, in the original stack scratch.
      for(let j=0; j<3; j++){
        const v=pos+I[p+1+j]*5, q=out+8*j;
        I[q]=I[v]; I[q+1]=I[v+1]; I[q+2]=I[v+2];
        I[q+3]=I[p+5+j]; I[q+4]=I[p+9+j];
        const raw=r(F[p+13+j]+ambient);
        const light=raw<black ? 0 : raw>white ? 1 : raw;
        F[q+5]=F[q+6]=F[q+7]=light;
      }
      // NGI32.n3dPrimitive, textured faces without the optional light object.
      I[o+299]=flags; I[o+300]=mat; I[o+81]=1; I[o+84]=I[m+5];
      I[o+80]=1; I[o+77]=0; I[o+75]=0; I[o+83]=0; I[o+82]=0;
      I[bp-104]=verts; I[bp-103]=3;
      invoke(0x10015220,obj,sp-8,cw);
      if (invoke(0x10005350,obj,sp,cw) && invoke(0x100033a0,obj,sp,cw)){
        invoke(0x10004eb0,obj,sp,cw);
        if(!invoke(0x10005210,obj,sp,cw)){
          invoke(0x10001350,display,sp,cw);
          invoke(0x10004f60,obj,sp,cw);
          if(invoke(0x10005bf0,obj,sp,cw)) invoke(0x10006420,obj,sp,cw);
        }
      }
      I[p+17]=I[materials+id];
      I[bp-1]=i+1;
    }
    if (I[bp-1] !== first) cpu.reg_write('ECX', I[bp-1]);
  }

  for(const a of [transform,lighting,faces,...loops.keys()]) fast.funcs.set(a,dispatch);
  fast.process=dispatch;
  function dispatch(pc){
    const run = loops.get(pc);
    if (!run && pc!==transform && pc!==lighting && pc!==faces) return original(pc);
    const buf=cpu.getHeap().buffer;
    if (I?.buffer!==buf){ I=new Int32Array(buf); F=new Float32Array(buf); }
    if(run&&pc>=0x10000000)return run();
    const frame=cpu.reg_read('EBP'), bp=word(frame);
    if(run)return run(bp);
    const mesh=word(I[bp+2]), cw=cpu.reg_read(246);
    // Only the original 53-bit, round-to-nearest plane math is accelerated.
    const normal=(cw&0xf00)===0x200;
    // Fallback addresses immediately follow the instruction replaced by
    // each stop. Perform that single store or load before returning there.
    if (pc===transform) {
      if (normal && I[mesh+6]>0) return move(bp, mesh);
      I[bp-8]=0;
      return 0x436d04;
    }
    if (pc===lighting) {
      if (normal && I[mesh+6]>0 && I[mesh+9]>0) return light(bp, mesh);
      I[bp-40]=0;
      return 0x43735e;
    }
    if (normal) draw(frame, bp, mesh, cw);
    cpu.reg_write('EDX', I[bp+2]);
    return 0x4361dc;
  }
}
