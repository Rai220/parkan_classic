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

  for(const a of [transform,lighting,faces]) fast.funcs.set(a,dispatch);
  fast.process=dispatch;
  function dispatch(pc){
    if (pc!==transform && pc!==lighting && pc!==faces) return original(pc);
    const buf=cpu.getHeap().buffer;
    if (I?.buffer!==buf){ I=new Int32Array(buf); F=new Float32Array(buf); }
    const frame=cpu.reg_read('EBP'), bp=word(frame), mesh=word(I[bp+2]), cw=cpu.reg_read(246);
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
