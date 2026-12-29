// Fixed adapters for the supplied release's NGI32 raster math only.
// Input and output are the same color indices and span fields as software NGI.
export function raster(cpu) {
let eax=0,ebx=0,ecx=0,edx=0,ebp=0,esp=0,esi=0,edi=0,top=-1,cw=0x27f,sw=0;
const fp=new Float64Array(16);
let B,W,I,F,dv;
const base=new Int32Array(768);
for (let i=0;i<base.length;i++) {
 try {base[i]=cpu.translate(i<<20,1)-(i<<20);}
 catch {base[i]=-0x40000000;}
}
function V(addr){return (addr+base[addr>>>20])|0;}
function refresh(){
 const heap=cpu.getHeap();
 if(B===heap)return;
 B=heap;W=new Uint16Array(B.buffer);I=new Int32Array(B.buffer);F=new Float32Array(B.buffer);dv=new DataView(B.buffer);
}
function round(v) {
 switch(cw>>10&3){
 case 1:v=Math.floor(v);break;
 case 2:v=Math.ceil(v);break;
 case 3:v=Math.trunc(v);break;
 default:{const n=Math.floor(v);v=v-n===.5?(n&1?n+1:n):Math.round(v);}
 }
 I[V(0x100258b0)>>2]=v;
 I[V(0x100258b4)>>2]=Math.floor(v/4294967296);
 return v|0;
}
// NGI32BL indexed texture spans, perspective correction every four pixels.
// Mode 7 uses the current pixel as the low byte of the palette lookup.
// Mode 4 (rocket smoke) does so for every texel, without the two exceptions.
function masked(addr,a,blend) {
 const level=addr===(blend?0x10105410:0x10105590)?8:blend?(addr-0x10103b90)/208:(addr-0x10104990)/240;
 if(level<0||level>8||level%1)throw Error('unknown BL'+addr.toString(16));
 const p=V(a)>>2;
 let hi=I[p],lo=I[p+1]>>>0;
 let dhi=I[p+2],dlo=I[p+3]>>>0;
 const ddhi=I[p+4],ddlo=I[p+5]>>>0;
 const tex=V(I[p+8])>>2,mask=I[tex+6],source=V(I[tex+5]);
 const fade=V(I[p+9]),k=8-level;
 let dest=V(I[p+10]),n=I[p+12];

 while(n>0) {
    const len=n>=8?4:n;
    lo=(lo&~255)|len;

    for(let j=0;j<len;j++){
       const u=mask&hi, q=(u<<k)|(u>>>(32-k));
       const color=B[source+q];
       if(blend||color)B[dest]=!blend&&color>32 ? color : B[fade+(color<<8)+B[dest]];
       dest++;
       const sum=(lo>>>0)+dlo;
       hi=hi+dhi+(sum>=4294967296?1:0)|0;
       if(level===8) hi&=mask;
       lo=(sum-1)|0;
    }
    const l=dlo+ddlo;
    dlo=l>>>0;dhi=dhi+ddhi+(l>=4294967296?1:0)|0;
    n-=len;
 }
 eax=(dhi-ddhi)|0;ecx=lo;edx=mask&hi;
}

function blit(addr,a) {
 // NGI32BL mode 3 shares mode 2's lit perspective span arithmetic.
 // Palette index zero leaves the existing destination pixel untouched.
 const cutout=addr===0x10105320 || addr>=0x10103310 && addr<=0x10103a80;
 const blend=addr===0x10105410 || addr>=0x10103b90 && addr<=0x10104140;
 if(blend || addr>=0x10104990&&addr!==0x10105250&&!cutout)return masked(addr,a,blend);
 const level=addr===0x10105250||addr===0x10105320?8:cutout?(addr-0x10103310)/272:(addr-0x10102c10)/224;
 if(level<0||level>8||level%1)throw Error('unknown BL'+addr.toString(16));
 const p=V(a)>>2;
 let hi=I[p],lo=I[p+1]>>>0;
 let dhi=I[p+2],dlo=I[p+3]>>>0;
 const ddhi=I[p+4],ddlo=I[p+5]>>>0;
 const tex=V(I[p+8])>>2,mask=I[tex+6],source=V(I[tex+5]);
 const fade=V(I[p+9]),k=8-level;
 let dest=V(I[p+10]),n=I[p+12],lit=I[p+13];
 const dl=I[p+14];
 while(n>0) {
    const len=n>=8?4:n;
    lo=(lo&~255)|len;
    const map=(fade+(lit>>>8))&~255;
    for(let j=0;j<len;j++){
       const u=mask&hi, q=(u<<k)|(u>>>(32-k));
       const pixel=B[source+q];
       if(!cutout || pixel)B[dest]=B[map+pixel];
       dest++;
       const sum=(lo>>>0)+dlo;
       hi=hi+dhi+(sum>=4294967296?1:0)|0;
       if(level===8) hi&=mask;
       lo=(sum-1)|0;
    }
    const l=dlo+ddlo;
    dlo=l>>>0;dhi=dhi+ddhi+(l>=4294967296?1:0)|0;
    lit=lit+4*dl|0;n-=len;
 }
 eax=lit;ecx=lo;edx=0;
 if(cutout){
    const last=mask&hi;
    edx=(last<<k)|(last>>>(32-k));
 }
}

function f10001ff0(){let pc=268443632,t=0,tmp=0; for(;;)switch(pc){
case 0x10001ff0:
eax=I[V(0x10025054)>>2];
ecx=I[V(esp+0x4)>>2];
esp=(t=((esp)-(0x24))|0);
t=(eax&eax);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
if(!t){pc=0x10002012;continue;}
eax=I[V(ecx+0x118)>>2];
t=(eax&eax);
if(t){pc=0x100021f9;continue;}
case 0x10002012:
eax=(ecx+0x6c);
ebx=0x1;
I[V(esp+0x10)>>2]=ebx;
edx=I[V(eax)>>2];
I[V(esp+0x24)>>2]=edx;
edi=I[V(eax+0x4)>>2];
I[V(esp+0x28)>>2]=edi;
ebp=I[V(eax+0x8)>>2];
esi=I[V(eax+0xc)>>2];
eax=(eax&~255)|(((B[V(ecx+0x93)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
I[V(esp+0x30)>>2]=esi;
if(!t){pc=0x1000205f;continue;}
t=((eax>>0&255))-(-0x1);
I[V(esp+0x10)>>2]=0x2;
if(t){pc=0x10002053;continue;}
edi=(t=((edi)|(ebx))|0);
I[V(esp+0x28)>>2]=edi;
if(true){pc=0x1000205b;continue;}
case 0x10002053:
edi=(t=((edi)+(1))|0);
edi=(t=((edi)&(-0x2))|0);
I[V(esp+0x28)>>2]=edi;
case 0x1000205b:
ebx=I[V(esp+0x10)>>2];
case 0x1000205f:
t=(edx)-(ebp);
if(t>0){pc=0x100021f9;continue;}
t=(edi)-(esi);
if(t>0){pc=0x100021f9;continue;}
eax=I[V(esp+0x3c)>>2];
esi=ebp;
esi=(t=((esi)-(edx))|0);
eax=(t=((eax)&(0xff))|0);
esi=(t=((esi)+(1))|0);
I[V(esp+0x3c)>>2]=eax;
I[V(esp+0x1c)>>2]=esi;
esi=eax;
esi=(t=((esi)<<(0x8))|0);
esi=(t=((esi)|(eax))|0);
esi=(t=((esi)<<(0x8))|0);
esi=(t=((esi)|(eax))|0);
esi=(t=((esi)<<(0x8))|0);
esi=(t=((esi)|(eax))|0);
eax=(edi+0x13);
I[V(esp+0x18)>>2]=esi;
esi=ebx;
esi=(t=((esi)<<(0x4))|0);
eax=(t=((eax)<<(0x4))|0);
I[V(esp+0x20)>>2]=esi;
eax=(t=((eax)+(ecx))|0);
if(true){pc=0x100020b1;continue;}
case 0x100020ad:
edx=I[V(esp+0x24)>>2];
case 0x100020b1:
t=(I[V(eax)>>2])-(edx);
if(t<=0){pc=0x100020b7;continue;}
I[V(eax)>>2]=edx;
case 0x100020b7:
t=(I[V(eax+0x4)>>2])-(ebp);
if(t>=0){pc=0x100020bf;continue;}
I[V(eax+0x4)>>2]=ebp;
case 0x100020bf:
edx=I[V(esp+0x30)>>2];
edi=(t=((edi)+(ebx))|0);
eax=(t=((eax)+(esi))|0);
t=(edi)-(edx);
if(t<=0){pc=0x100020ad;continue;}
eax=I[V(esp+0x44)>>2];
t=((eax>>0&255)&0x2);
if(!t){pc=0x1000218b;continue;}
ebx=I[V(ecx+0x60)>>2];
eax=I[V(ecx+0x68)>>2];
esi=I[V(ecx+0x108)>>2];
t=(ebx)-(eax);
if(t>0){pc=0x1000212b;continue;}
edx=ebx;
edx=(t=((edx)<<(0x4))|0);
edi=(edx+ecx+0x13c);
case 0x100020f3:
eax=I[V(edi)>>2];
I[V(edi)>>2]=0x0;
t=(eax&eax);
if(!t){pc=0x10002120;continue;}
ecx=I[V(esi)>>2];
ebp=ecx;
case 0x10002103:
ebp=eax;
eax=I[V(eax+0xc)>>2];
edx=ecx;
ecx=ebp;
I[V(ecx+0xc)>>2]=edx;
edx=I[V(esi+0x4)>>2];
edx=(t=((edx)+(1))|0);
t=(eax&eax);
I[V(esi+0x4)>>2]=edx;
if(t){pc=0x10002103;continue;}
ecx=I[V(esp+0x38)>>2];
I[V(esi)>>2]=ebp;
case 0x10002120:
eax=I[V(ecx+0x68)>>2];
ebx=(t=((ebx)+(1))|0);
edi=(t=((edi)+(0x10))|0);
t=(ebx)-(eax);
if(t<=0){pc=0x100020f3;continue;}
case 0x1000212b:
eax=I[V(ecx+0x7c)>>2];
ebp=I[V(ecx+0x60)>>2];
I[V(esp+0x14)>>2]=eax;
eax=I[V(ecx+0x68)>>2];
t=(ebp)-(eax);
if(t>0){pc=0x10002185;continue;}
edx=ebp;
edx=(t=((edx)<<(0x4))|0);
ebx=(edx+ecx+0x13c);
case 0x10002148:
eax=I[V(esi+0x4)>>2];
edi=I[V(esi)>>2];
eax=(t=((eax)-(1))|0);
I[V(esi+0x4)>>2]=eax;
if(t>=0){pc=0x1000215e;continue;}
I[V(esp-=4)>>2]=0x2b;
I[V(esp-=4)>>2]=268443994; f10009690();
ecx=I[V(esp+0x38)>>2];
case 0x1000215e:
eax=I[V(edi+0xc)>>2];
edx=I[V(esp+0x14)>>2];
I[V(esi)>>2]=eax;
eax=(t=((eax)^(eax))|0);
I[V(edi+0xc)>>2]=eax;
I[V(edi+0x8)>>2]=eax;
I[V(ebx)>>2]=edi;
eax=I[V(ecx+0x68)>>2];
I[V(edi)>>2]=edx;
edx=I[V(esp+0x40)>>2];
ebp=(t=((ebp)+(1))|0);
ebx=(t=((ebx)+(0x10))|0);
t=(ebp)-(eax);
I[V(edi+0x4)>>2]=edx;
if(t<=0){pc=0x10002148;continue;}
case 0x10002185:
eax=I[V(esp+0x44)>>2];
eax=(eax&~255)|((((t=(((eax>>0&255))&(-0x3))|0))&255)<<0);
case 0x1000218b:
t=(eax&eax);
if(!t){pc=0x100021f9;continue;}
edi=I[V(esp+0x28)>>2];
ebx=I[V(ecx+0x8c)>>2];
esi=edi;
edi=(t=((edi)<<(0x4))|0);
edi=(edi+ecx+0x138);
case 0x100021a5:
eax=I[V(esp+0x18)>>2];
ecx=I[V(esp+0x1c)>>2];
edx=I[V(esp+0x24)>>2];
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=eax;
eax=I[V(edi)>>2];
I[V(esp-=4)>>2]=ecx;
edx=(t=((edx)+(eax))|0);
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=edx;
throw Error("unexpected clear mode");
edx=I[V(esp+0x10)>>2];
ecx=I[V(esp+0x20)>>2];
eax=I[V(esp+0x30)>>2];
esi=(t=((esi)+(edx))|0);
edi=(t=((edi)+(ecx))|0);
t=(esi)-(eax);
if(t<=0){pc=0x100021a5;continue;}
throw Error("unexpected clear mode");
eax=I[V(esp+0x38)>>2];
ecx=(ecx&~255)|(((B[V(esp+0x3c)])&255)<<0);
B[V(eax+0x49)]=(ecx>>0&255);
ecx=I[V(eax+0x88)>>2];
ecx=(t=((ecx)+(1))|0);
B[V(eax+0x4b)]=0x10;
I[V(eax+0x88)>>2]=ecx;
case 0x100021f9:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x24))|0);
esp+=20;return;
default:throw Error("unreachable");}}
function f10a01000(){let pc=278925312,t=0,tmp=0; for(;;)switch(pc){
case 0x10a01000:
fp[top+1]=F[V(esp+0x4)>>2];top++;
tmp=F[V(0x10a0c000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10a01018;continue;}
fp[top+1]=F[V(esp+0x4)>>2];top++;
esp+=8;return;
case 0x10a01018:
fp[top+1]=F[V(esp+0x4)>>2];top++;
tmp=F[V(0x10a0d034)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
edx=0x1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10a01045;continue;}
ecx=0x10a0d034;
case 0x10a01033:
fp[top+1]=F[V(esp+0x4)>>2];top++;
tmp=F[V(ecx+0x4)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
ecx=(t=((ecx)+(0x4))|0);
edx=(t=((edx)+(1))|0);
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10a01033;continue;}
case 0x10a01045:
fp[top+1]=F[V(4*edx+0x10a0d05c)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x4)>>2];
edx=(t=((edx)-(1))|0);
fp[top]=fp[top]+F[V(4*edx+0x10a0d090)>>2];
esp+=8;return;
default:throw Error("unreachable");}}
function f10a01550(){let pc=278926672,t=0,tmp=0; for(;;)switch(pc){
case 0x10a01550:
eax=I[V(esp+0x8)>>2];
esp=(t=((esp)-(0xc8))|0);
t=(eax)-(0x61a8);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
if(t>=0){pc=0x10a01933;continue;}
ecx=(t=((ecx)^(ecx))|0);
t=(eax)-(ecx);
if(t<0){pc=0x10a01935;continue;}
ebx=I[V(esp+0xdc)>>2];
edx=I[V(esp+0xe8)>>2];
t=(eax)-(0x2710);
ebp=I[V(ebx+0x20)>>2];
esi=I[V(ebx+0x24)>>2];
I[V(edx)>>2]=ebp;
I[V(edx+0x4)>>2]=esi;
if(t<0){pc=0x10a0159d;continue;}
edx=I[V(ebx+0x8)>>2];
eax=(eax+edx-0x2710);
case 0x10a0159d:
edx=I[V(ebx+0x1c)>>2];
edi=(esp+0x58);
eax=I[V(edx+4*eax)>>2];
edx=I[V(ebx+0x4)>>2];
eax=(t=((eax)+(edx))|0);
edx=0x1;
esi=I[V(eax+0x18)>>2];
case 0x10a015b4:
t=(esi&edx);
if(!t){pc=0x10a015bd;continue;}
I[V(edi)>>2]=ecx;
edi=(t=((edi)+(0x4))|0);
case 0x10a015bd:
edx=(t=((edx)<<(1))|0);
ecx=(t=((ecx)+(1))|0);
t=(ecx)-(0x20);
if(t<0){pc=0x10a015b4;continue;}
edi=I[V(esp+0xe8)>>2];
edx=(eax+0x1c);
ecx=(t=((ecx)^(ecx))|0);
I[V(esp+0x14)>>2]=edx;
edx=I[V(eax)>>2];
esi=ebp;
ebp=I[V(ebx+0x24)>>2];
I[V(esp+0x20)>>2]=ecx;
I[V(esp+0x30)>>2]=ecx;
ecx=I[V(ebx+0x28)>>2];
t=(edx)-(0x1);
I[V(esp+0x18)>>2]=ebp;
I[V(edi+0x8)>>2]=ecx;
I[V(esp+0x10)>>2]=ecx;
I[V(esp+0x44)>>2]=edx;
if(t<=0){pc=0x10a0160d;continue;}
edi=I[V(esp+0x14)>>2];
edi=(t=((edi)+(0x10))|0);
I[V(esp+0x14)>>2]=edi;
edi=I[V(esp+0xe8)>>2];
case 0x10a0160d:
t=(edx&edx);
if(t<=0){pc=0x10a01913;continue;}
eax=I[V(eax+0x4)>>2];
I[V(esp+0x34)>>2]=edx;
I[V(esp+0x40)>>2]=eax;
if(true){pc=0x10a01626;continue;}
case 0x10a01622:
ecx=I[V(esp+0x10)>>2];
case 0x10a01626:
edx=I[V(esp+0x14)>>2];
eax=ecx;
I[V(ecx+0x1c)>>2]=0x1;
I[V(esp+0x28)>>2]=edx;
I[V(esp+0x2c)>>2]=eax;
I[V(esp+0x38)>>2]=0x3;
if(true){pc=0x10a01649;continue;}
case 0x10a01645:
eax=I[V(esp+0x2c)>>2];
case 0x10a01649:
ecx=I[V(esp+0x30)>>2];
edx=I[V(esp+0x28)>>2];
I[V(eax)>>2]=ecx;
edi=I[V(ebx+0x10)>>2];
ecx=(t=((ecx)+(1))|0);
I[V(esp+0x1c)>>2]=0x0;
I[V(esp+0x30)>>2]=ecx;
ecx=(t=((ecx)^(ecx))|0);
ecx=(ecx&~65535)|(((W[V(edx)>>1])&65535)<<0);
edx=esi;
ecx=(t=((ecx)<<(0x4))|0);
ecx=(t=((ecx)+(edi))|0);
edi=I[V(ecx)>>2];
I[V(edx)>>2]=edi;
edi=I[V(ecx+0x4)>>2];
I[V(edx+0x4)>>2]=edi;
edi=I[V(ecx+0x8)>>2];
I[V(edx+0x8)>>2]=edi;
edi=I[V(esp+0x40)>>2];
ecx=I[V(ecx+0xc)>>2];
I[V(edx+0xc)>>2]=ecx;
ecx=I[V(esp+0x20)>>2];
edx=I[V(esp+0x28)>>2];
I[V(eax+0x10)>>2]=ecx;
ecx=(t=((ecx)+(1))|0);
eax=(t=((eax)^(eax))|0);
eax=(eax&~65535)|(((W[V(edx+0x8)>>1])&65535)<<0);
I[V(esp+0x20)>>2]=ecx;
t=(edi&edi);
if(t<=0){pc=0x10a016e4;continue;}
eax=(t=((eax)+(eax))|0);
ecx=(esp+0x58);
case 0x10a016a9:
edx=I[V(ecx)>>2];
t=(I[V(ebx+4*edx+0x54c)>>2])-(0x0);
if(!t){pc=0x10a016db;continue;}
edx=I[V(ebx+0x18)>>2];
ebp=(t=((ebp)^(ebp))|0);
ebp=(ebp&~65535)|(((W[V(edx+eax)>>1])&65535)<<0);
edx=I[V(ebx+0x14)>>2];
ebx=(t=((ebx)^(ebx))|0);
ebx=(ebx&~255)|(((B[V(edx+4*ebp)])&255)<<0);
edx=I[V(esp+0x1c)>>2];
ebp=I[V(esp+0x18)>>2];
edx=(t=((edx)+(ebx))|0);
ebx=I[V(esp+0xdc)>>2];
I[V(esp+0x1c)>>2]=edx;
case 0x10a016db:
eax=(t=((eax)+(0x2))|0);
ecx=(t=((ecx)+(0x4))|0);
edi=(t=((edi)-(1))|0);
if(t){pc=0x10a016a9;continue;}
case 0x10a016e4:
fp[top+1]=I[V(esp+0x1c)>>2];top++;
eax=I[V(ebx+0x30)>>2];
t=(eax&eax);
fp[top]=fp[top]*F[V(0x10a0c020)>>2];
F[V(esp+0x48)>>2]=fp[top];
if(t<=0){pc=0x10a0177e;continue;}
ecx=(ebx+0x40);
edx=eax;
case 0x10a01702:
fp[top+1]=F[V(esi+0x4)>>2];top++;
fp[top+1]=F[V(esi)>>2];top++;
fp[top]=fp[top]-F[V(ecx-0x4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx)>>2];
fp[top+1]=F[V(esi+0x8)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x18)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x1c)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x1c)>>2];
eax=I[V(ecx+0x18)>>2];
fp[top+1]=fp[top-2];top++;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
I[V(esp+0x3c)>>2]=eax;
fp[top+1]=F[V(esp+0x3c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
fp[top]=fp[top]*F[V(esp+0x3c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top];top--;
fp[top+1]=fp[top-1];top++;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10a01760;continue;}
top--;
fp[top+1]=F[V(0x10a0c01c)>>2];top++;
if(true){pc=0x10a01772;continue;}
case 0x10a01760:
fp[top+1]=F[V(ecx+0x1c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-1];
fp[top-1]=fp[top-1]*fp[top-0];top--;
fp[top]=F[V(0x10a0c018)>>2]-fp[top];
fp[top]=fp[top]*F[V(ecx+0xc)>>2];
case 0x10a01772:
ecx=(t=((ecx)+(0x28))|0);
edx=(t=((edx)-(1))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
if(t){pc=0x10a01702;continue;}
F[V(esp+0x48)>>2]=fp[top];
case 0x10a0177e:
eax=I[V(ebx+0x5f8)>>2];
t=(eax&eax);
if(!t){pc=0x10a01812;continue;}
ecx=I[V(esp+0x48)>>2];
I[V(esp+0x24)>>2]=0x0;
top--;
I[V(esp-=4)>>2]=ecx;
edi=(t=((edi)^(edi))|0);
I[V(esp-=4)>>2]=278927266; f10a01000();
tmp=F[V(0x10a0c018)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10a017c1;continue;}
fp[top+1]=fp[top-0];top++;
fp[top]=fp[top]*F[V(ebx+0x53c)>>2];
fp[top]=F[V(ebx+0x53c)>>2]-fp[top];
fp[top-1]=fp[top-1]+fp[top-0];top--;
if(true){pc=0x10a017de;continue;}
case 0x10a017c1:
fp[top]=fp[top]-F[V(0x10a0c018)>>2];
fp[top+1]=F[V(0x10a0c018)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(0x10a0c024)>>2];
edi=0x1;
F[V(esp+0x24)>>2]=fp[top];top--;
case 0x10a017de:
F[V(ebp)>>2]=fp[top];top--;
t=(edi&edi);
I[V(esi+0xc)>>2]=edi;
if(!t){pc=0x10a01835;continue;}
eax=I[V(esp+0x20)>>2];
edx=I[V(esp+0x10)>>2];
ebp=(t=((ebp)+(0x10))|0);
eax=(t=((eax)+(1))|0);
I[V(esp+0x20)>>2]=eax;
eax=I[V(esp+0x24)>>2];
I[V(edx+0x1c)>>2]=0x1;
ecx=eax;
edx=eax;
I[V(ebp+0x8)>>2]=eax;
I[V(ebp+0x4)>>2]=ecx;
I[V(ebp)>>2]=edx;
if(true){pc=0x10a01835;continue;}
case 0x10a01812:
fp[top+1]=F[V(ebx+0x53c)>>2];top++;
fp[top-0]=fp[top-0]+fp[top-1];
I[V(esp-=4)>>2]=ecx;
F[V(esp)>>2]=fp[top];top--;
top--;
I[V(esp-=4)>>2]=278927397; f10a01000();
fp[top]=fp[top]*F[V(0x10a0c028)>>2];
I[V(esi+0xc)>>2]=0x0;
F[V(ebp)>>2]=fp[top];top--;
case 0x10a01835:
edi=I[V(esp+0x2c)>>2];
edx=I[V(esp+0x28)>>2];
eax=I[V(esp+0x38)>>2];
ebp=(t=((ebp)+(0x10))|0);
edi=(t=((edi)+(0x4))|0);
edx=(t=((edx)+(0x2))|0);
esi=(t=((esi)+(0x10))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x18)>>2]=ebp;
I[V(esp+0x2c)>>2]=edi;
I[V(esp+0x28)>>2]=edx;
I[V(esp+0x38)>>2]=eax;
if(t){pc=0x10a01645;continue;}
ecx=I[V(esp+0x14)>>2];
eax=(t=((eax)^(eax))|0);
eax=(eax&~65535)|(((W[V(ecx+0x6)>>1])&65535)<<0);
t=(eax)-(0xc);
if(t>0){pc=0x10a018ce;continue;}
edx=(t=((edx)^(edx))|0);
edx=(edx&~255)|(((B[V(eax+0x10a01978)])&255)<<0);
pc=I[V(4*edx+0x10a0195c)>>2];continue;
case 0x10a01882:
eax=I[V(esp+0x10)>>2];
I[V(eax+0xc)>>2]=0x20000000;
if(true){pc=0x10a018ce;continue;}
case 0x10a0188f:
ecx=I[V(esp+0x10)>>2];
I[V(ecx+0xc)>>2]=0x10000000;
if(true){pc=0x10a018ce;continue;}
case 0x10a0189c:
edx=I[V(esp+0x10)>>2];
I[V(edx+0xc)>>2]=0x8000000;
if(true){pc=0x10a018ce;continue;}
case 0x10a018a9:
eax=I[V(esp+0x10)>>2];
I[V(eax+0xc)>>2]=0x14000000;
if(true){pc=0x10a018ce;continue;}
case 0x10a018b6:
ecx=I[V(esp+0x10)>>2];
I[V(ecx+0xc)>>2]=0xc000000;
if(true){pc=0x10a018ce;continue;}
case 0x10a018c3:
edx=I[V(esp+0x10)>>2];
I[V(edx+0xc)>>2]=0x0;
case 0x10a018ce:
eax=I[V(ebx+0x5f8)>>2];
t=(eax&eax);
if(t){pc=0x10a018e3;continue;}
eax=I[V(esp+0x10)>>2];
I[V(eax+0x1c)>>2]=0x0;
case 0x10a018e3:
edx=I[V(esp+0x10)>>2];
ecx=I[V(esp+0x14)>>2];
eax=I[V(esp+0x34)>>2];
edx=(t=((edx)+(0x20))|0);
ecx=(t=((ecx)+(0x10))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x10)>>2]=edx;
I[V(esp+0x14)>>2]=ecx;
I[V(esp+0x34)>>2]=eax;
if(t){pc=0x10a01622;continue;}
edi=I[V(esp+0xe8)>>2];
edx=I[V(esp+0x44)>>2];
case 0x10a01913:
eax=I[V(esp+0x20)>>2];
ecx=I[V(esp+0x30)>>2];
I[V(edi+0x14)>>2]=eax;
I[V(edi+0x10)>>2]=ecx;
I[V(edi+0xc)>>2]=edx;
eax=edx;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xc8))|0);
esp+=20;return;
case 0x10a01933:
ecx=(t=((ecx)^(ecx))|0);
case 0x10a01935:
eax=I[V(esp+0xe8)>>2];
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
I[V(eax+0x4)>>2]=ecx;
I[V(eax)>>2]=ecx;
I[V(eax+0x8)>>2]=ecx;
I[V(eax+0xc)>>2]=ecx;
I[V(eax+0x10)>>2]=ecx;
I[V(eax+0x14)>>2]=ecx;
eax=(t=((eax)^(eax))|0);
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xc8))|0);
esp+=20;return;
default:throw Error("unreachable");}}
function f10002d70(){let pc=268447088,t=0,tmp=0; for(;;)switch(pc){
case 0x10002d70:
esp=(t=((esp)-(0x8))|0);
fp[top+1]=F[V(0x100230bc)>>2];top++;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=esi;
esi=ecx;
I[V(esp-=4)>>2]=edi;
edi=I[V(esi+0x130)>>2];
t=(edi&edi);
ecx=(edi-0x1);
if(t<=0){pc=0x10002dbf;continue;}
edx=-444;
eax=(esi+0x1bc);
ecx=(t=((ecx)<<(0x5))|0);
edx=(t=((edx)-(esi))|0);
case 0x10002d9b:
fp[top+1]=F[V(esi+ecx+0x1c0)>>2];top++;
fp[top+1]=F[V(eax)>>2];top++;
fp[top]=fp[top]-F[V(esi+ecx+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(eax+0x4)>>2];
ebx=(edx+eax);
eax=(t=((eax)+(0x20))|0);
fp[top-1]=fp[top-1]*fp[top-0];top--;
edi=(t=((edi)-(1))|0);
ecx=ebx;
fp[top-1]=fp[top-1]+fp[top-0];top--;
if(t){pc=0x10002d9b;continue;}
case 0x10002dbf:
fp[top]=Math.abs(fp[top]);
fp[top]=fp[top]*dv.getFloat64(V(0x100230c8),true);
tmp=F[V(0x100230d0)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
ecx=(t=((ecx)^(ecx))|0);
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10002ddb;continue;}
ecx=0x1;
case 0x10002ddb:
eax=I[V(esi+0x128)>>2];
ebx=(esi+0x4d4);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ecx;
eax=I[V(eax+0x120)>>2];
ecx=I[V(esi+0x12c)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
edx=I[V(eax)>>2];
I[V(esp-=4)>>2]=0x10002dfc;f10a01550();
edi=I[V(esi+0x4e4)>>2];
t=(edi&edi);
if(t<=0){pc=0x10002ec2;continue;}
eax=I[V(esi+0x128)>>2];
ecx=I[V(ebx)>>2];
case 0x10002e12:
fp[top+1]=F[V(ecx)>>2];top++;
fp[top]=fp[top]-F[V(eax+0x30)>>2];
fp[top+1]=F[V(ecx+0x8)>>2];top++;
fp[top]=fp[top]-F[V(eax+0x38)>>2];
fp[top+1]=F[V(ecx+0x4)>>2];top++;
edx=(ecx+0x8);
esi=(ecx+0x4);
fp[top]=fp[top]-F[V(eax+0x34)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0xc)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x10)>>2]=fp[top];
fp[top]=fp[top]*F[V(eax+0xb4)>>2];
fp[top+1]=F[V(esp+0xc)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(eax+0xac)>>2];
fp[top+1]=F[V(esp+0xc)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0xc)>>2]=fp[top];
fp[top+1]=F[V(esp+0xc)>>2];top++;
fp[top+1]=F[V(esp+0xc)>>2];top++;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*F[V(eax+0xb8)>>2];
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(eax+0xbc)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-5]=fp[top-5]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*F[V(eax+0xc4)>>2];
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(eax+0xc8)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-7]=fp[top-7]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*F[V(eax+0xb0)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-5]=fp[top-5]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(eax+0xc0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-3]=fp[top-3]+fp[top-0];top--;
ecx=(t=((ecx)+(0x10))|0);
edi=(t=((edi)-(1))|0);
fp[top]=fp[top]*F[V(eax+0xcc)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-4]=fp[top-4]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx-0x10)>>2]=fp[top];top--;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(edx)>>2]=fp[top];top--;
F[V(esi)>>2]=fp[top];top--;
if(t){pc=0x10002e12;continue;}
case 0x10002ec2:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
eax=(eax&~255)|(((0x1)&255)<<0);
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10006750(){let pc=268461904,t=0,tmp=0; for(;;)switch(pc){
case 0x10006750:
esp=(t=((esp)-(0x7c))|0);
eax=0x2;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
esi=ecx;
ecx=(t=((ecx)^(ecx))|0);
I[V(esp-=4)>>2]=edi;
edx=I[V(esi+0x138)>>2];
ebp=0x1;
t=(edx)-(0x4);
if(t){pc=0x100068cb;continue;}
fp[top+1]=F[V(esi+0x3ec)>>2];top++;
fp[top]=fp[top]-F[V(esi+0x42c)>>2];
fp[top+1]=F[V(esi+0x3f0)>>2];top++;
fp[top]=fp[top]-F[V(esi+0x430)>>2];
fp[top+1]=F[V(esi+0x3f4)>>2];top++;
ecx=(esi+0x3f0);
ebp=(t=((ebp)^(ebp))|0);
fp[top]=fp[top]-F[V(esi+0x434)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x10)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x20)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x30)>>2]=fp[top];top--;
I[V(esp+0x38)>>2]=ebp;
edi=(t=((edi)^(edi))|0);
fp[top]=fp[top]*F[V(esp+0x20)>>2];
fp[top+1]=F[V(esp+0x30)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x30)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
fp[top-1]=fp[top-1]+fp[top-0];top--;
F[V(esp+0x44)>>2]=fp[top];top--;
case 0x100067d4:
ebx=(edi+0x1);
eax=ebx;
edx=eax>>31;
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
eax=(t=((eax)&(0x3))|0);
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
eax=(t=((eax)<<(0x5))|0);
eax=(t=((eax)+(esi))|0);
fp[top+1]=F[V(eax+0x3ec)>>2];top++;
fp[top+1]=F[V(eax+0x3f0)>>2];top++;
fp[top+1]=F[V(eax+0x3f4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(ecx-0x4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
F[V(esp+0x18)>>2]=fp[top];
fp[top+1]=F[V(esp+0x18)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x28)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
fp[top+1]=F[V(esp+0x28)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x18)>>2];
fp[top+1]=fp[top-4];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*F[V(esp+0x20)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*F[V(esp+0x30)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x28)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-5]=fp[top-5]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
fp[top-3]=fp[top-3]+fp[top-0];top--;
F[V(esp+0x3c)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x10)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x44)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=F[V(esp+0x38)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1000687f;continue;}
F[V(esp+0x38)>>2]=fp[top];top--;
ebp=edi;
if(true){pc=0x10006881;continue;}
case 0x1000687f:
top--;
case 0x10006881:
eax=I[V(esp+0x18)>>2];
edx=I[V(esp+0x28)>>2];
F[V(esp+0x10)>>2]=fp[top];top--;
I[V(esp+0x20)>>2]=eax;
eax=I[V(esp+0x3c)>>2];
edi=ebx;
ecx=(t=((ecx)+(0x20))|0);
t=(edi)-(0x4);
I[V(esp+0x30)>>2]=edx;
I[V(esp+0x44)>>2]=eax;
if(t<0){pc=0x100067d4;continue;}
eax=(ebp+0x3);
edx=eax>>31;
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
eax=(t=((eax)&(0x3))|0);
eax=(t=((eax)^(edx))|0);
ecx=eax;
eax=(ebp+0x1);
ecx=(t=((ecx)-(edx))|0);
edx=eax>>31;
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
eax=(t=((eax)&(0x3))|0);
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
case 0x100068cb:
ecx=(t=((ecx)<<(0x5))|0);
eax=(t=((eax)<<(0x5))|0);
fp[top+1]=F[V(ecx+esi+0x3f0)>>2];top++;
fp[top+1]=F[V(ecx+esi+0x3f4)>>2];top++;
fp[top+1]=F[V(eax+esi+0x3f0)>>2];top++;
edx=(ecx+esi);
ebx=I[V(esi+0x4b0)>>2];
fp[top+1]=F[V(eax+esi+0x3f4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
ebp=(t=((ebp)<<(0x5))|0);
eax=(t=((eax)+(esi))|0);
edi=I[V(ebx+0x8)>>2];
fp[top]=fp[top]-F[V(ebp+esi+0x3f0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ebp+esi+0x3f0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(ebp+esi+0x3f4)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(ebp+esi+0x3f4)>>2];
ecx=(ebp+esi);
ebp=I[V(ebx+0x4)>>2];
fp[top+1]=F[V(esi+0x1b8)>>2];top++;
fp[top+1]=F[V(esi+0x1b4)>>2];top++;
fp[top+1]=F[V(esi+0x1b8)>>2];top++;
fp[top+1]=F[V(esi+0x1b4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
dv.setFloat64(V(esp+0x54),fp[top],true);top--;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x54),true);
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
dv.setFloat64(V(esp+0x20),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x20),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
dv.setFloat64(V(esp+0x10),fp[top],true);top--;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x10),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x28),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
fp[top+1]=F[V(edx+0x3ec)>>2];top++;
fp[top+1]=F[V(eax+0x3ec)>>2];top++;
fp[top+1]=dv.getFloat64(V(esp+0x28),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x10),true);top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(ecx+0x3ec)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(ecx+0x3ec)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x54),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-5]=fp[top-5]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x20),true);
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top-6]=fp[top-6]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
dv.setFloat64(V(esp+0x3c),fp[top],true);
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
dv.setFloat64(V(esp+0x30),fp[top],true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
dv.setFloat64(V(esp+0x4c),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x4c),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
dv.setFloat64(V(esp+0x18),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x18),true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
I[V(esp+0x38)>>2]=edi;
I[V(esp+0x44)>>2]=ebp;
fp[top]=fp[top]*F[V(esi+0x1b0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top+1]=I[V(esp+0x38)>>2];top++;
fp[top+1]=I[V(esp+0x44)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=dv.getFloat64(V(0x100230e0),true)/fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(0x10023000)>>2];
fp[top+1]=F[V(edx+0x3f8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(0x10023000)>>2];
fp[top+1]=F[V(edx+0x3fc)>>2];top++;
fp[top+1]=F[V(eax+0x3f8)>>2];top++;
fp[top+1]=F[V(eax+0x3fc)>>2];top++;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]-F[V(ecx+0x3f8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(ecx+0x3fc)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx+0x3f8)>>2];
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]-F[V(ecx+0x3fc)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
dv.setFloat64(V(esp+0x84),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
dv.setFloat64(V(esp+0x7c),fp[top],true);top--;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x7c),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x84),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x7c),true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x84),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x5c),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
dv.setFloat64(V(esp+0x6c),fp[top],true);top--;
dv.setFloat64(V(esp+0x64),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x74),fp[top],true);top--;
dv.setFloat64(V(esp+0x44),fp[top],true);top--;
fp[top+1]=F[V(esi+0x1b8)>>2];top++;
fp[top+1]=F[V(esi+0x1b0)>>2];top++;
fp[top+1]=F[V(esi+0x1b8)>>2];top++;
fp[top+1]=F[V(esi+0x1b0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x18),true);
fp[top+1]=F[V(esi+0x1b4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
fp[top+1]=F[V(esi+0x1b0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x4c),true);
fp[top+1]=F[V(esi+0x1b4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x20),true);
fp[top+1]=F[V(esi+0x1b0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x18),true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-4]=fp[top-4]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x10),true);
fp[top+1]=dv.getFloat64(V(esp+0x3c),true);top++;
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x4c),true);
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x54),true);
fp[top+1]=dv.getFloat64(V(esp+0x30),true);top++;
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x5c),true);
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top-3]=fp[top-3]-fp[top-0];top--;
fp[top+1]=dv.getFloat64(V(esp+0x3c),true);top++;
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x64),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-5]=fp[top-5]-fp[top-0];top--;
fp[top+1]=dv.getFloat64(V(esp+0x30),true);top++;
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x6c),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
dv.setFloat64(V(esp+0x3c),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x74),true);
fp[top+1]=dv.getFloat64(V(esp+0x3c),true);top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
dv.setFloat64(V(esp+0x30),fp[top],true);
fp[top]=fp[top]*dv.getFloat64(V(esp+0x64),true);
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
fp[top-6]=fp[top-6]-fp[top-0];top--;
fp[top+1]=dv.getFloat64(V(esp+0x30),true);top++;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
dv.setFloat64(V(esp+0x30),fp[top],true);top--;
fp[top+1]=dv.getFloat64(V(esp+0x3c),true);top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
dv.setFloat64(V(esp+0x3c),fp[top],true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x5c),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-4]=fp[top-4]-fp[top-0];top--;
fp[top+1]=dv.getFloat64(V(esp+0x30),true);top++;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x74),true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x6c),true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x5c),true);
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x64),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-7]=fp[top-7]-fp[top-0];top--;
fp[top+1]=dv.getFloat64(V(esp+0x3c),true);top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x6c),true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-3]=fp[top-3]-fp[top-0];top--;
fp[top+1]=dv.getFloat64(V(esp+0x30),true);top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x74),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-5]=fp[top-5]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x44),true);
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top-1]=fp[top-1]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x44),true);
edi=I[V(esi+0x128)>>2];
fp[top+1]=F[V(edi+0xa0)>>2];top++;
fp[top+1]=F[V(edi+0xa0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
dv.setFloat64(V(esp+0x3c),fp[top],true);top--;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x3c),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x30),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x44),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x44),true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x44),true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x44),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x74),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
dv.setFloat64(V(esp+0x6c),fp[top],true);top--;
dv.setFloat64(V(esp+0x5c),fp[top],true);top--;
dv.setFloat64(V(esp+0x54),fp[top],true);top--;
F[V(esi+0x15c)>>2]=fp[top];top--;
F[V(esi+0x160)>>2]=fp[top];top--;
fp[top+1]=I[V(edi+0x8)>>2];top++;
fp[top+1]=I[V(edi+0x4)>>2];top++;
I[V(esp-=4)>>2]=ebp;
fp[top]=fp[top]+F[V(edi+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edi+0x14)>>2];
fp[top+1]=F[V(edi+0x24)>>2];top++;
fp[top+1]=F[V(edi+0x24)>>2];top++;
fp[top+1]=fp[top-3];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
dv.setFloat64(V(esp+0x68),fp[top],true);
fp[top+1]=dv.getFloat64(V(esp+0x68),true);top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x78),true);
fp[top+1]=F[V(edi+0xa0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x40),true);
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=-fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x70),true);
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top-1]=fp[top-1]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x34),true);
fp[top+1]=F[V(edi+0xa0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x60),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-5]=fp[top-5]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x58),true);
fp[top+1]=F[V(edi+0xa0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-6]=fp[top-6]-fp[top-0];top--;
fp[top-4]=fp[top-4]-fp[top-0];top--;
F[V(esp+0x48)>>2]=fp[top];
fp[top+1]=F[V(esp+0x48)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x78),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x70),true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-5]=fp[top-5]*fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-3]=fp[top-3]*fp[top-0];top--;
F[V(esi+0x164)>>2]=fp[top];top--;
F[V(esi+0x168)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esi+0x16c)>>2]=fp[top];top--;
F[V(esi+0x170)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=268463258; f10016f10();
ecx=I[V(ebx+0xc)>>2];
I[V(esi+0x19c)>>2]=eax;
ecx=(ecx+eax-0x1);
t=(ecx)-(0x8);
I[V(esi+0x1a0)>>2]=ecx;
if(t<=0){pc=0x10006cbc;continue;}
I[V(esi+0x1a0)>>2]=0x8;
case 0x10006cbc:
fp[top+1]=F[V(esi+0x3ec)>>2];top++;
fp[top+1]=F[V(esi+0x3f8)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x7c),true);
fp[top+1]=F[V(esi+0x3f0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x3c),true);
fp[top+1]=F[V(esi+0x3fc)>>2];top++;
fp[top+1]=F[V(esi+0x3ec)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x74),true);
fp[top+1]=dv.getFloat64(V(esp+0x3c),true);top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x84),true);
fp[top+1]=F[V(esi+0x3f0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
fp[top+1]=dv.getFloat64(V(esp+0x30),true);top++;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top-6]=fp[top-6]-fp[top-0];top--;
fp[top+1]=F[V(esi+0x3f4)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x5c),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=Math.abs(fp[top]);
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x6c),true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-6]=fp[top-6]-fp[top-0];top--;
fp[top+1]=F[V(esi+0x3f4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
F[V(esp+0x3c)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x54),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=Math.abs(fp[top]);
F[V(esp+0x44)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
tmp=F[V(esp+0x44)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
fp[top+1]=F[V(4*eax+0x10023010)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-4]=fp[top-4]-fp[top-0];top--;
eax=(eax&~65535)|(((sw)&65535)<<0);
fp[top-4]=fp[top-4]-fp[top-0];top--;
t=((eax>>8&255)&0x1);
fp[top-2]=fp[top-2]*fp[top-0];top--;
fp[top-2]=fp[top-2]-fp[top-0];top--;
F[V(esi+0x4b4)>>2]=fp[top];top--;
F[V(esi+0x4b8)>>2]=fp[top];top--;
if(!t){pc=0x10006d71;continue;}
fp[top+1]=F[V(esp+0x44)>>2];top++;
if(true){pc=0x10006d75;continue;}
case 0x10006d71:
fp[top+1]=F[V(esp+0x3c)>>2];top++;
case 0x10006d75:
fp[top]=fp[top]*F[V(edi+0x100)>>2];
fp[top]=fp[top]*F[V(0x10029188)>>2];
tmp=F[V(0x100230b8)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10006d96;continue;}
top--;
fp[top+1]=F[V(0x100230b8)>>2];top++;
case 0x10006d96:
ebp=Math.imul(ebp,I[V(esp+0x38)>>2]);
fp[top+1]=F[V(0x100230b8)>>2];top++;
eax=I[V(esi+0x1a0)>>2];
edx=I[V(ebx+0x10)>>2];
edi=(t=((edi)^(edi))|0);
I[V(esp+0x30)>>2]=edx;
t=(eax&eax);
I[V(esp+0x44)>>2]=ebp;
if(t<0){pc=0x10006e56;continue;}
ebp=0x8;
edx=(esi+0x8);
case 0x10006dc4:
eax=I[V(esi+0x19c)>>2];
t=(edi)-(eax);
if(t<0){pc=0x10006e43;continue;}
ebx=I[V(esi+0x4b0)>>2];
ecx=edi;
ecx=(t=((ecx)-(eax))|0);
eax=I[V(ebx+0x8)>>2];
ebx=I[V(ebx+0x4)>>2];
eax=(t=((eax)-(1))|0);
eax=(t=((eax)>>>((ecx>>0&255)))|0);
ecx=(edi+0x17);
ebx=(ebx+ebx-0x2);
ebx=(t=((ebx)<<((ecx>>0&255)))|0);
ecx=ebp;
eax=(t=((eax)|(ebx))|0);
I[V(edx+0x18)>>2]=eax;
eax=(eax<<(ecx>>0&255))|(eax>>>(32-(ecx>>0&255)));
ecx=I[V(0x10023008)>>2];
I[V(edx)>>2]=eax;
I[V(edx+0x4)>>2]=0x0;
F[V(edx+0x1c)>>2]=fp[top];
fp[top]=fp[top]*F[V(0x10023004)>>2];
fp[top+1]=F[V(0x100230b8)>>2];top++;
eax=I[V(esp+0x30)>>2];
fp[top-0]=fp[top-0]-fp[top-2];
F[V(edx+0x10)>>2]=fp[top];top--;
I[V(edx+0x14)>>2]=eax;
eax=I[V(edx+0x10)>>2];
t=(eax)-(ecx);
if(t>0){pc=0x10006e56;continue;}
eax=I[V(esp+0x44)>>2];
ebx=I[V(esp+0x30)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(0x10023004)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
ebx=(t=((ebx)+(eax))|0);
eax=(t=((eax)>>>(0x2))|0);
I[V(esp+0x30)>>2]=ebx;
I[V(esp+0x44)>>2]=eax;
case 0x10006e43:
eax=I[V(esi+0x1a0)>>2];
edi=(t=((edi)+(1))|0);
ebp=(t=((ebp)-(1))|0);
edx=(t=((edx)+(0x20))|0);
t=(edi)-(eax);
if(t<=0){pc=0x10006dc4;continue;}
case 0x10006e56:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
top--;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
top--;
esp=(t=((esp)+(0x7c))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10007040(){let pc=268464192,t=0,tmp=0; for(;;)switch(pc){
case 0x10007040:
I[V(esp-=4)>>2]=esi;
esi=ecx;
I[V(esp-=4)>>2]=edi;
edi=I[V(esi+0x128)>>2];
eax=I[V(esi+0x134)>>2];
I[V(esi+0x198)>>2]=-1;
ecx=I[V(edi+0x88)>>2];
ecx=(t=((ecx)+(1))|0);
I[V(edi+0x88)>>2]=ecx;
B[V(edi+0x4b)]=0xc;
t=(eax&eax);
if(t){pc=0x100070d5;continue;}
fp[top+1]=F[V(edi+0xa8)>>2];top++;
fp[top]=fp[top]/F[V(esi+0x154)>>2];
eax=round(fp[top--]);
t=(eax&eax);
I[V(esi+0x194)>>2]=eax;
ecx=0x2;
if(t>=0){pc=0x10007097;continue;}
eax=(-eax)|0;
I[V(esi+0x194)>>2]=eax;
case 0x10007097:
edi=I[V(edi+0x110)>>2];
eax=I[V(esi+0x194)>>2];
t=(eax)-(edi);
if(t>=0){pc=0x100070ad;continue;}
I[V(esi+0x194)>>2]=edi;
case 0x100070ad:
eax=I[V(esi+0x194)>>2];
eax=(t=((eax)>>(1))|0);
I[V(esi+0x194)>>2]=eax;
if(!t){pc=0x100070c8;continue;}
case 0x100070bd:
ecx=(t=((ecx)+(1))|0);
eax=(t=((eax)>>(1))|0);
I[V(esi+0x194)>>2]=eax;
if(t){pc=0x100070bd;continue;}
case 0x100070c8:
eax=0x1;
eax=(t=((eax)<<((ecx>>0&255)))|0);
I[V(esi+0x194)>>2]=eax;
case 0x100070d5:
ecx=esi;
I[V(esp-=4)>>2]=268464348; f10006750();
ecx=I[V(esi+0x4b0)>>2];
I[V(esi+0x1ac)>>2]=0x0;
t=(I[V(ecx+0x14)>>2]&0x1000000);
if(!t){pc=0x100070ff;continue;}
I[V(esi+0x1ac)>>2]=0x1;
case 0x100070ff:
eax=I[V(esi+0x128)>>2];
ecx=I[V(eax+0x58)>>2];
t=(ecx&ecx);
if(!t){pc=0x10007126;continue;}
ecx=I[V(esi+0x1ac)>>2];
edx=(t=((edx)^(edx))|0);
edx=(edx&~255)|(((B[V(eax+0x92)])&255)<<0);
eax=(edx+edx+0x2);
ecx=(t=((ecx)+(eax))|0);
I[V(esi+0x1ac)>>2]=ecx;
case 0x10007126:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f10005350(){let pc=268456784,t=0,tmp=0; for(;;)switch(pc){
case 0x10005350:
eax=I[V(ecx+0x4ac)>>2];
esp=(t=((esp)-(0x8))|0);
t=(eax&0x10000);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
I[V(ecx+0x13c)>>2]=0x1;
if(t){pc=0x10005487;continue;}
edx=I[V(ecx+0x144)>>2];
edi=(t=((edi)^(edi))|0);
t=(edx)-(edi);
if(t){pc=0x10005386;continue;}
t=((eax>>0&255)&0x2);
if(!t){pc=0x10005487;continue;}
case 0x10005386:
esi=I[V(ecx+0x130)>>2];
I[V(ecx+0x1b8)>>2]=edi;
t=(esi)-(edi);
I[V(ecx+0x1b4)>>2]=edi;
I[V(ecx+0x1b0)>>2]=edi;
edx=(esi-0x1);
if(t<=0){pc=0x1000543b;continue;}
ebx=-444;
eax=(ecx+0x1bc);
edx=(t=((edx)<<(0x5))|0);
ebx=(t=((ebx)-(ecx))|0);
I[V(esp+0x10)>>2]=esi;
case 0x100053bd:
fp[top+1]=F[V(eax+0x8)>>2];top++;
fp[top+1]=F[V(ecx+edx+0x1c0)>>2];top++;
fp[top]=fp[top]-F[V(eax+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(ecx+edx+0x1c4)>>2];
esi=(ecx+edx+0x1c4);
edi=(ecx+edx+0x1bc);
fp[top-1]=fp[top-1]*fp[top-0];top--;
ebp=(edx+0x1c0);
edx=(ebx+eax);
eax=(t=((eax)+(0x20))|0);
fp[top]=fp[top]+F[V(ecx+0x1b0)>>2];
F[V(ecx+0x1b0)>>2]=fp[top];top--;
fp[top+1]=F[V(esi)>>2];top++;
fp[top+1]=F[V(eax-0x20)>>2];top++;
fp[top]=fp[top]+F[V(edi)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(eax-0x18)>>2];
esi=I[V(esp+0x10)>>2];
fp[top-1]=fp[top-1]*fp[top-0];top--;
esi=(t=((esi)-(1))|0);
I[V(esp+0x10)>>2]=esi;
fp[top]=fp[top]+F[V(ecx+0x1b4)>>2];
F[V(ecx+0x1b4)>>2]=fp[top];top--;
fp[top+1]=F[V(edi)>>2];top++;
fp[top+1]=F[V(ecx+ebp)>>2];top++;
fp[top]=fp[top]+F[V(eax-0x1c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(eax-0x20)>>2];
fp[top-1]=fp[top-1]*fp[top-0];top--;
fp[top]=fp[top]+F[V(ecx+0x1b8)>>2];
F[V(ecx+0x1b8)>>2]=fp[top];top--;
if(t){pc=0x100053bd;continue;}
case 0x1000543b:
fp[top+1]=F[V(ecx+0x1b8)>>2];top++;
fp[top+1]=F[V(ecx+0x1b0)>>2];top++;
fp[top]=fp[top]*F[V(ecx+0x1bc)>>2];
fp[top+1]=F[V(ecx+0x1b4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(ecx+0x1c4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(ecx+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=F[V(0x100230bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1000547f;continue;}
eax=0x1;
if(true){pc=0x10005481;continue;}
case 0x1000547f:
eax=(t=((eax)^(eax))|0);
case 0x10005481:
I[V(ecx+0x13c)>>2]=eax;
case 0x10005487:
eax=I[V(ecx+0x13c)>>2];
t=(eax&eax);
if(t){pc=0x100054a7;continue;}
t=(I[V(ecx+0x4ac)>>2]&0x100000);
if(t){pc=0x100054a7;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
case 0x100054a7:
edx=I[V(ecx+0x128)>>2];
ebp=I[V(ecx+0x130)>>2];
ebx=(t=((ebx)^(ebx))|0);
fp[top+1]=F[V(edx+0x1c)>>2];top++;
fp[top]=-fp[top];
F[V(esp+0x10)>>2]=fp[top];top--;
eax=I[V(esp+0x10)>>2];
t=(ebp&ebp);
I[V(ecx+0x4bc)>>2]=eax;
if(t<=0){pc=0x100054e8;continue;}
esi=(ecx+0x1c4);
edi=ebp;
case 0x100054d4:
fp[top+1]=F[V(esi)>>2];top++;
tmp=F[V(esp+0x10)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x100054e2;continue;}
ebx=(t=((ebx)+(1))|0);
case 0x100054e2:
esi=(t=((esi)+(0x20))|0);
edi=(t=((edi)-(1))|0);
if(t){pc=0x100054d4;continue;}
case 0x100054e8:
t=(ebx&ebx);
if(t){pc=0x100054f6;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
case 0x100054f6:
t=(ebx)-(ebp);
if(t>=0){pc=0x10005508;continue;}
eax=I[V(ecx+0x14c)>>2];
eax=(eax&~255)|((((t=(((eax>>0&255))|(0x1))|0))&255)<<0);
I[V(ecx+0x14c)>>2]=eax;
case 0x10005508:
fp[top+1]=F[V(edx+0x20)>>2];top++;
fp[top]=-fp[top];
F[V(esp+0x10)>>2]=fp[top];top--;
eax=I[V(esp+0x10)>>2];
ebx=(t=((ebx)^(ebx))|0);
t=(ebp&ebp);
I[V(ecx+0x4c0)>>2]=eax;
if(t<=0){pc=0x1000553d;continue;}
esi=(ecx+0x1c4);
edi=ebp;
case 0x10005529:
fp[top+1]=F[V(esi)>>2];top++;
tmp=F[V(esp+0x10)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x10005537;continue;}
ebx=(t=((ebx)+(1))|0);
case 0x10005537:
esi=(t=((esi)+(0x20))|0);
edi=(t=((edi)-(1))|0);
if(t){pc=0x10005529;continue;}
case 0x1000553d:
t=(ebx&ebx);
if(t){pc=0x1000554b;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
case 0x1000554b:
t=(ebx)-(ebp);
if(t>=0){pc=0x1000555d;continue;}
eax=I[V(ecx+0x14c)>>2];
eax=(eax&~255)|((((t=(((eax>>0&255))|(0x2))|0))&255)<<0);
I[V(ecx+0x14c)>>2]=eax;
case 0x1000555d:
eax=I[V(edx+0x4)>>2];
esi=I[V(edx+0x6c)>>2];
esi=(t=((esi)-(eax))|0);
ebx=(t=((ebx)^(ebx))|0);
I[V(esp+0x14)>>2]=esi;
fp[top+1]=I[V(esp+0x14)>>2];top++;
t=(ebp&ebp);
fp[top]=fp[top]-F[V(edx+0x10)>>2];
fp[top]=fp[top]*F[V(edx+0x10c)>>2];
fp[top]=-fp[top];
F[V(esp+0x10)>>2]=fp[top];top--;
eax=I[V(esp+0x10)>>2];
I[V(ecx+0x4c4)>>2]=eax;
if(t<=0){pc=0x100055ab;continue;}
esi=(ecx+0x1c4);
edi=ebp;
case 0x10005594:
fp[top+1]=F[V(esi)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=F[V(esi-0x8)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x100055a5;continue;}
ebx=(t=((ebx)+(1))|0);
case 0x100055a5:
esi=(t=((esi)+(0x20))|0);
edi=(t=((edi)-(1))|0);
if(t){pc=0x10005594;continue;}
case 0x100055ab:
t=(ebx&ebx);
if(t){pc=0x100055b9;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
case 0x100055b9:
t=(ebx)-(ebp);
if(t>=0){pc=0x100055cb;continue;}
eax=I[V(ecx+0x14c)>>2];
eax=(eax&~255)|((((t=(((eax>>0&255))|(0x4))|0))&255)<<0);
I[V(ecx+0x14c)>>2]=eax;
case 0x100055cb:
eax=I[V(edx+0x74)>>2];
esi=I[V(edx+0x4)>>2];
eax=(t=((eax)-(esi))|0);
ebx=(t=((ebx)^(ebx))|0);
eax=(t=((eax)+(1))|0);
I[V(esp+0x14)>>2]=eax;
fp[top+1]=I[V(esp+0x14)>>2];top++;
t=(ebp&ebp);
fp[top]=fp[top]-F[V(edx+0x10)>>2];
fp[top]=fp[top]*F[V(edx+0x10c)>>2];
fp[top]=-fp[top];
F[V(esp+0x10)>>2]=fp[top];top--;
eax=I[V(esp+0x10)>>2];
I[V(ecx+0x4c8)>>2]=eax;
if(t<=0){pc=0x1000561a;continue;}
esi=(ecx+0x1c4);
edi=ebp;
case 0x10005603:
fp[top+1]=F[V(esi)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=F[V(esi-0x8)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x10005614;continue;}
ebx=(t=((ebx)+(1))|0);
case 0x10005614:
esi=(t=((esi)+(0x20))|0);
edi=(t=((edi)-(1))|0);
if(t){pc=0x10005603;continue;}
case 0x1000561a:
t=(ebx&ebx);
if(t){pc=0x10005628;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
case 0x10005628:
t=(ebx)-(ebp);
if(t>=0){pc=0x1000563a;continue;}
eax=I[V(ecx+0x14c)>>2];
eax=(eax&~255)|((((t=(((eax>>0&255))|(0x8))|0))&255)<<0);
I[V(ecx+0x14c)>>2]=eax;
case 0x1000563a:
edi=I[V(edx+0x8)>>2];
ebx=I[V(edx+0x70)>>2];
esi=edi;
eax=(t=((eax)^(eax))|0);
esi=(t=((esi)-(ebx))|0);
I[V(esp+0x10)>>2]=eax;
I[V(esp+0x14)>>2]=esi;
fp[top+1]=I[V(esp+0x14)>>2];top++;
t=(ebp&ebp);
fp[top]=fp[top]+F[V(edx+0x14)>>2];
fp[top]=fp[top]*F[V(edx+0x10c)>>2];
fp[top]=-fp[top];
F[V(esp+0x14)>>2]=fp[top];top--;
esi=I[V(esp+0x14)>>2];
I[V(ecx+0x4cc)>>2]=esi;
if(t<=0){pc=0x10005695;continue;}
esi=(ecx+0x1c4);
ebx=ebp;
case 0x10005677:
fp[top+1]=F[V(esi)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=F[V(esi-0x4)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x1000568b;continue;}
I[V(esp+0x10)>>2]=(t=((I[V(esp+0x10)>>2])+(1))|0);
case 0x1000568b:
esi=(t=((esi)+(0x20))|0);
ebx=(t=((ebx)-(1))|0);
if(t){pc=0x10005677;continue;}
eax=I[V(esp+0x10)>>2];
case 0x10005695:
t=(eax&eax);
if(t){pc=0x100056a3;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
case 0x100056a3:
t=(eax)-(ebp);
if(t>=0){pc=0x100056b5;continue;}
eax=I[V(ecx+0x14c)>>2];
eax=(eax&~255)|((((t=(((eax>>0&255))|(0x10))|0))&255)<<0);
I[V(ecx+0x14c)>>2]=eax;
case 0x100056b5:
eax=I[V(edx+0x78)>>2];
ebx=(t=((ebx)^(ebx))|0);
edi=(t=((edi)-(eax))|0);
edi=(t=((edi)-(1))|0);
I[V(esp+0x14)>>2]=edi;
fp[top+1]=I[V(esp+0x14)>>2];top++;
t=(ebp&ebp);
fp[top]=fp[top]+F[V(edx+0x14)>>2];
fp[top]=fp[top]*F[V(edx+0x10c)>>2];
fp[top]=-fp[top];
F[V(esp+0x14)>>2]=fp[top];top--;
edx=I[V(esp+0x14)>>2];
I[V(ecx+0x4d0)>>2]=edx;
if(t<=0){pc=0x10005701;continue;}
edx=(ecx+0x1c4);
esi=ebp;
case 0x100056ea:
fp[top+1]=F[V(edx)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=F[V(edx-0x4)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x100056fb;continue;}
ebx=(t=((ebx)+(1))|0);
case 0x100056fb:
edx=(t=((edx)+(0x20))|0);
esi=(t=((esi)-(1))|0);
if(t){pc=0x100056ea;continue;}
case 0x10005701:
t=(ebx&ebx);
if(t){pc=0x1000570f;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
case 0x1000570f:
t=(ebx)-(ebp);
if(t>=0){pc=0x10005721;continue;}
eax=I[V(ecx+0x14c)>>2];
eax=(eax&~255)|((((t=(((eax>>0&255))|(0x20))|0))&255)<<0);
I[V(ecx+0x14c)>>2]=eax;
case 0x10005721:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(eax&~255)|(((0x1)&255)<<0);
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10004eb0(){let pc=268455600,t=0,tmp=0; for(;;)switch(pc){
case 0x10004eb0:
eax=I[V(ecx+0x130)>>2];
I[V(esp-=4)>>2]=ebx;
ebx=(t=((ebx)^(ebx))|0);
t=(eax&eax);
if(t<=0){pc=0x10004f51;continue;}
I[V(esp-=4)>>2]=edi;
I[V(esp-=4)>>2]=esi;
eax=(ecx+0x1c0);
esi=(ecx+0x2fc);
case 0x10004ecf:
edi=I[V(ecx+0x128)>>2];
edx=(eax+0x4);
ebx=(t=((ebx)+(1))|0);
esi=(t=((esi)+(0x4))|0);
fp[top+1]=F[V(edx)>>2];top++;
fp[top+1]=F[V(edi+0x24)>>2];top++;
fp[top]=fp[top]/F[V(edx)>>2];
eax=(t=((eax)+(0x20))|0);
fp[top]=-fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top+1]=fp[top-1];top++;
fp[top+1]=fp[top-2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=-fp[top];
F[V(esi+0xc4)>>2]=fp[top];top--;
F[V(esi-0x4)>>2]=fp[top];top--;
edi=I[V(ecx+0x128)>>2];
fp[top]=fp[top]*F[V(eax-0x24)>>2];
fp[top+1]=I[V(edi+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edi+0x10)>>2];
fp[top+1]=fp[top-2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
F[V(eax-0x24)>>2]=fp[top];top--;
edi=I[V(ecx+0x128)>>2];
fp[top+1]=I[V(edi+0x8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(eax-0x20)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edi+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]-fp[top-0];top--;
F[V(eax-0x20)>>2]=fp[top];top--;
edi=I[V(ecx+0x128)>>2];
fp[top+1]=F[V(edi+0xa0)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-1];
fp[top]=F[V(edi+0x9c)>>2]-fp[top];
F[V(edx)>>2]=fp[top];top--;
t=(ebx)-(I[V(ecx+0x130)>>2]);
top--;
if(t<0){pc=0x10004ecf;continue;}
esi=I[V(esp)>>2];esp+=4;
edi=I[V(esp)>>2];esp+=4;
case 0x10004f51:
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f10004f60(){let pc=268455776,t=0,tmp=0; for(;;)switch(pc){
case 0x10004f60:
esp=(t=((esp)-(0x14))|0);
I[V(esp-=4)>>2]=ebx;
ebx=ecx;
I[V(esp-=4)>>2]=ebp;
edx=(t=((edx)^(edx))|0);
eax=I[V(ebx+0x128)>>2];
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
ecx=I[V(eax+0x58)>>2];
ecx=I[V(ecx)>>2];
I[V(esp+0x18)>>2]=ecx;
ecx=(t=((ecx)-(1))|0);
I[V(esp+0x1c)>>2]=ecx;
ecx=(t=((ecx)^(ecx))|0);
fp[top+1]=I[V(esp+0x1c)>>2];top++;
t=(B[V(eax+0x92)])-((ecx>>0&255));
fp[top]=fp[top]*F[V(0x10023000)>>2];
F[V(esp+0x10)>>2]=fp[top];top--;
fp[top+1]=F[V(0x10023074)>>2];top++;
fp[top]=fp[top]*F[V(0x10023000)>>2];
fp[top]=fp[top]*I[V(esp+0x18)>>2];
F[V(esp+0x14)>>2]=fp[top];top--;
if(t){pc=0x10004fb0;continue;}
ecx=0x3000;
case 0x10004fb0:
eax=I[V(ebx+0x4ac)>>2];
eax=(t=((eax)&(ecx))|0);
if(!t){pc=0x10005198;continue;}
t=(eax)-(0x1000);
if(!t){pc=0x100050b9;continue;}
t=(eax)-(0x2000);
if(t){pc=0x100051fa;continue;}
eax=I[V(ebx+0x130)>>2];
I[V(esp+0x1c)>>2]=edx;
t=(eax)-(edx);
if(t<=0){pc=0x100051fa;continue;}
edi=(ebx+0x1d8);
case 0x10004fec:
fp[top+1]=F[V(edi-0x14)>>2];top++;
fp[top]=fp[top]*F[V(0x10023000)>>2];
eax=round(fp[top--]);
edx=I[V(ebx+0x128)>>2];
I[V(esp+0x18)>>2]=eax;
ebp=(t=((ebp)|(-0x1))|0);
ecx=(t=((ecx)^(ecx))|0);
esi=I[V(edx+0x58)>>2];
I[V(esp+0x20)>>2]=ebp;
eax=I[V(esi)>>2];
edx=(eax-0x1);
t=(edx&edx);
if(t<=0){pc=0x10005034;continue;}
esi=(t=((esi)+(0x44))|0);
case 0x1000501c:
ebp=I[V(esp+0x18)>>2];
t=(ebp>>>0)-(I[V(esi)>>2]>>>0);
if(t<=0){pc=0x10005032;continue;}
ecx=(t=((ecx)+(1))|0);
esi=(t=((esi)+(0x8))|0);
t=(ecx)-(edx);
if(t<0){pc=0x1000501c;continue;}
ebp=I[V(esp+0x20)>>2];
if(true){pc=0x10005034;continue;}
case 0x10005032:
ebp=ecx;
case 0x10005034:
t=(ebp)-(-0x1);
I[V(esp+0x18)>>2]=eax;
if(t){pc=0x10005043;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
if(true){pc=0x1000505b;continue;}
case 0x10005043:
fp[top+1]=I[V(esp+0x18)>>2];top++;
eax=(t=((eax)-(ebp))|0);
I[V(esp+0x20)>>2]=eax;
fp[top+1]=I[V(esp+0x20)>>2];top++;
fp[top]=fp[top]*F[V(edi)>>2];
fp[top-1]=fp[top-1]-fp[top-0];top--;
fp[top]=fp[top]*F[V(0x10023000)>>2];
case 0x1000505b:
tmp=F[V(esp+0x14)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1000506e;continue;}
top--;
fp[top+1]=F[V(esp+0x14)>>2];top++;
if(true){pc=0x1000508f;continue;}
case 0x1000506e:
fp[top+1]=F[V(esp+0x10)>>2];top++;
fp[top]=fp[top]-F[V(esp+0x14)>>2];
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x18)>>2]=fp[top];top--;
tmp=F[V(esp+0x18)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1000508f;continue;}
top--;
fp[top+1]=F[V(esp+0x18)>>2];top++;
case 0x1000508f:
F[V(edi)>>2]=fp[top];
F[V(edi-0x4)>>2]=fp[top];
eax=I[V(esp+0x1c)>>2];
F[V(edi-0x8)>>2]=fp[top];top--;
ecx=I[V(ebx+0x130)>>2];
eax=(t=((eax)+(1))|0);
edi=(t=((edi)+(0x20))|0);
t=(eax)-(ecx);
I[V(esp+0x1c)>>2]=eax;
if(t<0){pc=0x10004fec;continue;}
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x14))|0);
esp+=4;return;
case 0x100050b9:
eax=I[V(ebx+0x130)>>2];
I[V(esp+0x1c)>>2]=edx;
t=(eax)-(edx);
if(t<=0){pc=0x100051fa;continue;}
edi=(ebx+0x1d8);
case 0x100050d1:
fp[top+1]=F[V(edi-0x14)>>2];top++;
fp[top]=fp[top]*F[V(0x10023000)>>2];
eax=round(fp[top--]);
edx=I[V(ebx+0x128)>>2];
ebp=(t=((ebp)|(-0x1))|0);
ecx=(t=((ecx)^(ecx))|0);
I[V(esp+0x18)>>2]=ebp;
esi=I[V(edx+0x58)>>2];
edx=I[V(esi)>>2];
edx=(t=((edx)-(1))|0);
t=(edx&edx);
if(t<=0){pc=0x1000510f;continue;}
esi=(t=((esi)+(0x44))|0);
case 0x100050fb:
t=(eax>>>0)-(I[V(esi)>>2]>>>0);
if(t<=0){pc=0x10005109;continue;}
ecx=(t=((ecx)+(1))|0);
esi=(t=((esi)+(0x8))|0);
t=(ecx)-(edx);
if(t<0){pc=0x100050fb;continue;}
if(true){pc=0x1000510f;continue;}
case 0x10005109:
ebp=ecx;
I[V(esp+0x18)>>2]=ebp;
case 0x1000510f:
t=(ebp)-(-0x1);
if(t){pc=0x1000511a;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
if(true){pc=0x10005124;continue;}
case 0x1000511a:
fp[top+1]=I[V(esp+0x18)>>2];top++;
fp[top]=fp[top]*F[V(0x10023000)>>2];
case 0x10005124:
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(edi)>>2];
fp[top-1]=fp[top-1]-fp[top-0];top--;
fp[top]=fp[top]*F[V(0x10023004)>>2];
tmp=F[V(esp+0x14)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1000514d;continue;}
top--;
fp[top+1]=F[V(esp+0x14)>>2];top++;
if(true){pc=0x1000516e;continue;}
case 0x1000514d:
fp[top+1]=F[V(esp+0x10)>>2];top++;
fp[top]=fp[top]-F[V(esp+0x14)>>2];
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x18)>>2]=fp[top];top--;
tmp=F[V(esp+0x18)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1000516e;continue;}
top--;
fp[top+1]=F[V(esp+0x18)>>2];top++;
case 0x1000516e:
F[V(edi)>>2]=fp[top];
F[V(edi-0x4)>>2]=fp[top];
eax=I[V(esp+0x1c)>>2];
F[V(edi-0x8)>>2]=fp[top];top--;
ecx=I[V(ebx+0x130)>>2];
eax=(t=((eax)+(1))|0);
edi=(t=((edi)+(0x20))|0);
t=(eax)-(ecx);
I[V(esp+0x1c)>>2]=eax;
if(t<0){pc=0x100050d1;continue;}
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x14))|0);
esp+=4;return;
case 0x10005198:
t=(I[V(ebx+0x130)>>2])-(edx);
if(t<=0){pc=0x100051fa;continue;}
ecx=(ebx+0x1d8);
case 0x100051a6:
fp[top+1]=F[V(esp+0x10)>>2];top++;
fp[top]=fp[top]*F[V(ecx)>>2];
fp[top]=F[V(esp+0x10)>>2]-fp[top];
tmp=F[V(esp+0x14)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x100051c3;continue;}
top--;
fp[top+1]=F[V(esp+0x14)>>2];top++;
if(true){pc=0x100051e4;continue;}
case 0x100051c3:
fp[top+1]=F[V(esp+0x10)>>2];top++;
fp[top]=fp[top]-F[V(esp+0x14)>>2];
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x18)>>2]=fp[top];top--;
tmp=F[V(esp+0x18)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x100051e4;continue;}
top--;
fp[top+1]=F[V(esp+0x18)>>2];top++;
case 0x100051e4:
F[V(ecx)>>2]=fp[top];
F[V(ecx-0x4)>>2]=fp[top];
F[V(ecx-0x8)>>2]=fp[top];top--;
eax=I[V(ebx+0x130)>>2];
edx=(t=((edx)+(1))|0);
ecx=(t=((ecx)+(0x20))|0);
t=(edx)-(eax);
if(t<0){pc=0x100051a6;continue;}
case 0x100051fa:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x14))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10005210(){let pc=268456464,t=0,tmp=0; for(;;)switch(pc){
case 0x10005210:
fp[top+1]=dv.getFloat64(V(0x100230d8),true);top++;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=esi;
fp[top+1]=dv.getFloat64(V(0x100230d8),true);top++;
esi=ecx;
I[V(esp-=4)>>2]=edi;
ebx=I[V(esi+0x130)>>2];
t=(ebx&ebx);
ecx=(ebx-0x1);
if(t<=0){pc=0x10005285;continue;}
edi=-448;
eax=(esi+0x1c0);
ecx=(t=((ecx)<<(0x5))|0);
edi=(t=((edi)-(esi))|0);
case 0x1000523e:
fp[top+1]=F[V(esi+ecx+0x1c0)>>2];top++;
fp[top+1]=F[V(esi+ecx+0x1bc)>>2];top++;
fp[top+1]=F[V(esi+ecx+0x1c4)>>2];top++;
fp[top]=fp[top]+F[V(eax+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(eax)>>2];
fp[top+1]=F[V(esi+ecx+0x1c0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(eax-0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-3]=fp[top-3]*fp[top-0];top--;
edx=(ecx+0x1c0);
ecx=(edi+eax);
fp[top-1]=fp[top-1]*fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-3]=fp[top-3]+fp[top-0];top--;
eax=(t=((eax)+(0x20))|0);
ebx=(t=((ebx)-(1))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
if(t){pc=0x1000523e;continue;}
case 0x10005285:
fp[top+1]=fp[top-0];top++;
fp[top]=Math.abs(fp[top]);
fp[top+1]=F[V(0x100230b0)>>2];top++;
fp[top+1]=fp[top-1];top++;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x100052a6;continue;}
top--;
top--;
top--;
eax=(eax&~255)|(((0x1)&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x100052a6:
eax=I[V(esi+0x144)>>2];
t=(eax&eax);
if(!t){pc=0x100052f4;continue;}
eax=I[V(esi+0x128)>>2];
ecx=(ecx&~255)|(((B[V(eax+0x92)])&255)<<0);
t=((ecx>>0&255)&(ecx>>0&255));
if(t){pc=0x100052f4;continue;}
fp[top+1]=F[V(0x10023004)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-1];
fp[top+1]=F[V(eax+0x104)>>2];top++;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
top--;
if(t){pc=0x100052f6;continue;}
eax=I[V(esi+0x4b0)>>2];
I[V(esi+0x144)>>2]=0x0;
ecx=I[V(eax+0x18)>>2];
I[V(esi+0x150)>>2]=ecx;
if(true){pc=0x100052f6;continue;}
case 0x100052f4:
top--;
case 0x100052f6:
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]/fp[top-1];
fp[top]=-fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
top--;
fp[top+1]=fp[top-0];top++;
fp[top+1]=F[V(0x100230b4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=Math.abs(fp[top]);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
F[V(esi+0x154)>>2]=fp[top];
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10005327;continue;}
I[V(esi+0x134)>>2]=0x1;
case 0x10005327:
fp[top+1]=F[V(0x10023000)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-1];
eax=round(fp[top--]);
t=(eax&eax);
top--;
I[V(esi+0x188)>>2]=eax;
if(t>=0){pc=0x10005347;continue;}
eax=(t=((eax)+(1))|0);
I[V(esi+0x188)>>2]=eax;
case 0x10005347:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f100033a0(){let pc=268448672,t=0,tmp=0; for(;;)switch(pc){
case 0x100033a0:
esp=(t=((esp)-(0x22c))|0);
edx=ecx;
eax=I[V(edx+0x14c)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
t=(eax&eax);
I[V(esp-=4)>>2]=edi;
if(!t){pc=0x10004e9d;continue;}
t=((eax>>0&255)&0x1);
B[V(esp+0x13)]=0x0;
if(!t){pc=0x1000380b;continue;}
ecx=I[V(edx+0x130)>>2];
I[V(esp+0x1c)>>2]=0x0;
B[V(esp+0x30)]=0x1;
edi=(ecx-0x1);
ebp=edi;
ebp=(t=((ebp)<<(0x5))|0);
fp[top+1]=F[V(edx+ebp+0x1c4)>>2];top++;
tmp=F[V(edx+0x4bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x100033fb;continue;}
B[V(esp+0x30)]=0x0;
case 0x100033fb:
t=(ecx&ecx);
if(t<=0){pc=0x10003798;continue;}
eax=(esp+0x64);
esi=(edx+0x328);
I[V(esp+0x28)>>2]=eax;
eax=(esp+0x60);
I[V(esp+0x24)>>2]=eax;
eax=(esp+0x5c);
I[V(esp+0x18)>>2]=eax;
eax=(esp+0x114);
I[V(esp+0x34)>>2]=eax;
eax=(esp+0x110);
I[V(esp+0x20)>>2]=eax;
eax=(esp+0x118);
I[V(esp+0x38)>>2]=eax;
eax=(esp+0x100);
I[V(esp+0x40)>>2]=eax;
eax=(esp+0xfc);
I[V(esp+0x3c)>>2]=eax;
eax=(esp+0x104);
I[V(esp+0x2c)>>2]=eax;
eax=-452;
eax=(t=((eax)-(edx))|0);
I[V(esp+0x48)>>2]=esi;
I[V(esp+0x4c)>>2]=eax;
eax=-808;
edi=(t=((edi)<<(0x4))|0);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x44)>>2]=edi;
ebx=(edx+0x1c4);
I[V(esp+0x58)>>2]=eax;
I[V(esp+0x50)>>2]=ecx;
case 0x1000348e:
eax=(eax&~255)|(((B[V(esp+0x30)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x1000354f;continue;}
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x100034ca;continue;}
eax=I[V(esp+0x18)>>2];
ecx=(edx+edi+0x324);
esi=I[V(edx+edi+0x324)>>2];
I[V(eax)>>2]=esi;
esi=I[V(ecx+0x4)>>2];
I[V(eax+0x4)>>2]=esi;
esi=I[V(ecx+0x8)>>2];
I[V(eax+0x8)>>2]=esi;
ecx=I[V(ecx+0xc)>>2];
I[V(eax+0xc)>>2]=ecx;
case 0x100034ca:
eax=I[V(esp+0x3c)>>2];
esi=(edx+ebp+0x1bc);
ecx=0x8;
edi=eax;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=I[V(esp+0x1c)>>2];
edi=I[V(esp+0x2c)>>2];
ecx=(t=((ecx)+(1))|0);
esi=I[V(esp+0x20)>>2];
I[V(esp+0x1c)>>2]=ecx;
ecx=0x20;
eax=(t=((eax)+(ecx))|0);
edi=(t=((edi)+(ecx))|0);
I[V(esp+0x3c)>>2]=eax;
eax=I[V(esp+0x40)>>2];
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x2c)>>2]=edi;
edi=I[V(esp+0x38)>>2];
I[V(esp+0x40)>>2]=eax;
eax=I[V(esp+0x34)>>2];
edi=(t=((edi)+(ecx))|0);
esi=(t=((esi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
ecx=I[V(esp+0x28)>>2];
I[V(esp+0x38)>>2]=edi;
edi=I[V(esp+0x18)>>2];
I[V(esp+0x20)>>2]=esi;
esi=I[V(esp+0x24)>>2];
I[V(esp+0x34)>>2]=eax;
eax=0x10;
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x18)>>2]=edi;
edi=I[V(esp+0x44)>>2];
I[V(esp+0x24)>>2]=esi;
esi=I[V(esp+0x48)>>2];
I[V(esp+0x28)>>2]=ecx;
case 0x1000354f:
fp[top+1]=F[V(ebx)>>2];top++;
tmp=F[V(edx+0x4bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10003565;continue;}
eax=0x1;
if(true){pc=0x10003567;continue;}
case 0x10003565:
eax=(t=((eax)^(eax))|0);
case 0x10003567:
ecx=I[V(esp+0x30)>>2];
ecx=(t=((ecx)&(0xff))|0);
t=(eax)-(ecx);
if(!t){pc=0x1000376d;continue;}
fp[top+1]=F[V(ebx)>>2];top++;
fp[top+1]=F[V(edx+0x4bc)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebp+0x1c4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1c4)>>2];
fp[top+1]=F[V(ebx-0x8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]/fp[top-0];top--;
ecx=I[V(0x10025058)>>2];
eax=I[V(edx+0x4bc)>>2];
t=(ecx&ecx);
ecx=I[V(esp+0x2c)>>2];
I[V(ecx)>>2]=eax;
eax=I[V(esp+0x3c)>>2];
ecx=I[V(esp+0x40)>>2];
fp[top+1]=F[V(ebx-0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1bc)>>2];
fp[top+1]=F[V(ebx+0x14)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
F[V(esp+0x14)>>2]=fp[top];top--;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
eax=I[V(esp+0x38)>>2];
fp[top]=fp[top]+F[V(edx+ebp+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx)>>2]=fp[top];top--;
F[V(eax)>>2]=fp[top];top--;
if(!t){pc=0x100036e8;continue;}
fp[top+1]=F[V(ebx+0x10)>>2];top++;
fp[top+1]=F[V(ebx+0xc)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebp+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=(edx+ebp+0x1d0);
ebp=(edx+ebp+0x1d4);
ecx=I[V(edx+0x148)>>2];
eax=I[V(esp+0x34)>>2];
t=(ecx&ecx);
ecx=I[V(esp+0x20)>>2];
F[V(ecx)>>2]=fp[top];top--;
F[V(eax)>>2]=fp[top];top--;
if(!t){pc=0x100036e8;continue;}
fp[top+1]=F[V(esi-0x4)>>2];top++;
fp[top+1]=F[V(esi)>>2];top++;
fp[top+1]=F[V(esi+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+edi+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+edi+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+edi+0x32c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+edi+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+edi+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=(edx+edi+0x324);
ecx=(edx+edi+0x328);
edi=(edx+edi+0x32c);
ecx=I[V(esp+0x18)>>2];
eax=I[V(esp+0x24)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x28)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edi)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(eax)>>2]=fp[top];top--;
F[V(ecx)>>2]=fp[top];top--;
case 0x100036e8:
edi=I[V(esp+0x1c)>>2];
esi=I[V(esp+0x2c)>>2];
ecx=I[V(esp+0x3c)>>2];
ebp=I[V(esp+0x40)>>2];
eax=0x20;
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp+0x1c)>>2]=edi;
edi=I[V(esp+0x38)>>2];
I[V(esp+0x2c)>>2]=esi;
esi=I[V(esp+0x20)>>2];
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x3c)>>2]=ecx;
ecx=I[V(esp+0x34)>>2];
ebp=(t=((ebp)+(eax))|0);
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp+0x40)>>2]=ebp;
ebp=I[V(esp+0x18)>>2];
I[V(esp+0x38)>>2]=edi;
edi=I[V(esp+0x24)>>2];
I[V(esp+0x20)>>2]=esi;
esi=I[V(esp+0x28)>>2];
ecx=(t=((ecx)+(eax))|0);
eax=0x10;
I[V(esp+0x34)>>2]=ecx;
ecx=(ecx&~255)|(((B[V(esp+0x30)])&255)<<0);
ebp=(t=((ebp)+(eax))|0);
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
eax=(t=((eax)^(eax))|0);
I[V(esp+0x28)>>2]=esi;
esi=I[V(esp+0x48)>>2];
I[V(esp+0x18)>>2]=ebp;
t=((ecx>>0&255)&(ecx>>0&255));
eax=(eax&~255)|(((+(!t))&255)<<0);
I[V(esp+0x24)>>2]=edi;
B[V(esp+0x13)]=0x1;
B[V(esp+0x30)]=(eax>>0&255);
case 0x1000376d:
eax=I[V(esp+0x58)>>2];
ecx=I[V(esp+0x4c)>>2];
edi=(eax+esi);
eax=I[V(esp+0x50)>>2];
ebp=(ecx+ebx);
ebx=(t=((ebx)+(0x20))|0);
esi=(t=((esi)+(0x10))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x44)>>2]=edi;
I[V(esp+0x48)>>2]=esi;
I[V(esp+0x50)>>2]=eax;
if(t){pc=0x1000348e;continue;}
case 0x10003798:
eax=I[V(esp+0x1c)>>2];
t=(eax&eax);
I[V(edx+0x130)>>2]=eax;
if(t){pc=0x100037b3;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x22c))|0);
esp+=4;return;
case 0x100037b3:
eax=(eax&~255)|(((B[V(esp+0x13)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x1000380b;continue;}
eax=I[V(esp+0x1c)>>2];
esi=(esp+0xfc);
ecx=eax;
edi=(edx+0x1bc);
ecx=(t=((ecx)<<(0x5))|0);
ebx=ecx;
B[V(esp+0x13)]=0x0;
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=ebx;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=I[V(edx+0x148)>>2];
t=(ecx&ecx);
if(!t){pc=0x1000380b;continue;}
ecx=eax;
esi=(esp+0x5c);
ecx=(t=((ecx)<<(0x4))|0);
eax=ecx;
edi=(edx+0x324);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x1000380b:
t=(B[V(edx+0x14c)]&0x4);
if(!t){pc=0x10003ca6;continue;}
edi=I[V(edx+0x130)>>2];
ebx=(t=((ebx)^(ebx))|0);
I[V(esp+0x1c)>>2]=ebx;
B[V(esp+0x30)]=0x1;
ecx=(edi-0x1);
esi=ecx;
esi=(t=((esi)<<(0x5))|0);
fp[top+1]=F[V(edx+esi+0x1c4)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x4c4)>>2];
tmp=F[V(edx+esi+0x1bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10003850;continue;}
B[V(esp+0x30)]=(ebx>>0&255);
case 0x10003850:
t=(edi&edi);
if(t<=0){pc=0x10003c3b;continue;}
eax=(esp+0x60);
ebx=esi;
I[V(esp+0x3c)>>2]=eax;
eax=(esp+0x114);
I[V(esp+0x40)>>2]=eax;
eax=(esp+0x118);
ecx=(t=((ecx)<<(0x4))|0);
I[V(esp+0x20)>>2]=eax;
I[V(esp+0x48)>>2]=ecx;
eax=(esp+0xfc);
ecx=(esp+0x64);
I[V(esp+0x24)>>2]=eax;
I[V(esp+0x2c)>>2]=ecx;
eax=(edx+0x328);
ecx=(esp+0x5c);
I[V(esp+0x44)>>2]=eax;
I[V(esp+0x18)>>2]=ecx;
eax=-444;
ecx=(esp+0x110);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x38)>>2]=ecx;
ecx=(esp+0x100);
I[V(esp+0x4c)>>2]=eax;
eax=-808;
I[V(esp+0x34)>>2]=ecx;
ecx=(esp+0x104);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x28)>>2]=ecx;
ebp=(edx+0x1bc);
I[V(esp+0x58)>>2]=eax;
I[V(esp+0x54)>>2]=edi;
case 0x100038e5:
eax=(eax&~255)|(((B[V(esp+0x30)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x1000399d;continue;}
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x10003920;continue;}
ecx=I[V(esp+0x48)>>2];
eax=(edx+ecx+0x324);
ecx=I[V(esp+0x18)>>2];
esi=I[V(eax)>>2];
I[V(ecx)>>2]=esi;
esi=I[V(eax+0x4)>>2];
I[V(ecx+0x4)>>2]=esi;
esi=I[V(eax+0x8)>>2];
I[V(ecx+0x8)>>2]=esi;
eax=I[V(eax+0xc)>>2];
I[V(ecx+0xc)>>2]=eax;
case 0x10003920:
eax=I[V(esp+0x24)>>2];
esi=(edx+ebx+0x1bc);
ecx=0x8;
edi=eax;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=I[V(esp+0x1c)>>2];
edi=I[V(esp+0x28)>>2];
ecx=(t=((ecx)+(1))|0);
esi=I[V(esp+0x38)>>2];
I[V(esp+0x1c)>>2]=ecx;
ecx=0x20;
eax=(t=((eax)+(ecx))|0);
edi=(t=((edi)+(ecx))|0);
I[V(esp+0x24)>>2]=eax;
eax=I[V(esp+0x34)>>2];
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x28)>>2]=edi;
edi=I[V(esp+0x20)>>2];
I[V(esp+0x34)>>2]=eax;
eax=I[V(esp+0x40)>>2];
edi=(t=((edi)+(ecx))|0);
esi=(t=((esi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
ecx=I[V(esp+0x2c)>>2];
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x18)>>2];
I[V(esp+0x38)>>2]=esi;
esi=I[V(esp+0x3c)>>2];
I[V(esp+0x40)>>2]=eax;
eax=0x10;
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x18)>>2]=edi;
I[V(esp+0x3c)>>2]=esi;
I[V(esp+0x2c)>>2]=ecx;
case 0x1000399d:
fp[top+1]=F[V(ebp+0x8)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x4c4)>>2];
tmp=F[V(ebp)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x100039b7;continue;}
eax=0x1;
if(true){pc=0x100039b9;continue;}
case 0x100039b7:
eax=(t=((eax)^(eax))|0);
case 0x100039b9:
ecx=I[V(esp+0x30)>>2];
ecx=(t=((ecx)&(0xff))|0);
t=(eax)-(ecx);
if(!t){pc=0x10003c01;continue;}
fp[top+1]=F[V(ebp+0x8)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebx+0x1c4)>>2];
fp[top+1]=F[V(ebp+0x8)>>2];top++;
fp[top+1]=F[V(edx+ebx+0x1c4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x4c4)>>2];
fp[top+1]=F[V(edx+ebx+0x1c4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+ebx+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ebp)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(ebp)>>2];
fp[top+1]=F[V(ebp+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]+F[V(edx+ebx+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(edx+0x4c4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=F[V(0x100230b8)>>2]/fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
eax=I[V(0x10025058)>>2];
ecx=I[V(esp+0x24)>>2];
t=(eax&eax);
eax=I[V(esp+0x28)>>2];
fp[top]=F[V(edx+ebx+0x1bc)>>2]-fp[top];
fp[top+1]=F[V(ebp+0x1c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]-F[V(edx+ebx+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebx+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0x14)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x50)>>2]=fp[top];
fp[top]=fp[top]*F[V(edx+0x4c4)>>2];
fp[top+1]=F[V(esp+0x50)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+ebx+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
eax=I[V(esp+0x34)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x20)>>2];
fp[top]=fp[top]+F[V(edx+ebx+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx)>>2]=fp[top];top--;
top--;
if(!t){pc=0x10003b7e;continue;}
fp[top+1]=F[V(ebp+0x18)>>2];top++;
fp[top+1]=F[V(ebp+0x14)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebx+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebx+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebx+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebx+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=(edx+ebx+0x1d0);
ebx=(edx+ebx+0x1d4);
ecx=I[V(edx+0x148)>>2];
eax=I[V(esp+0x38)>>2];
t=(ecx&ecx);
F[V(eax)>>2]=fp[top];top--;
ecx=I[V(esp+0x40)>>2];
F[V(ecx)>>2]=fp[top];top--;
if(!t){pc=0x10003b7e;continue;}
eax=I[V(esp+0x44)>>2];
fp[top+1]=F[V(eax-0x4)>>2];top++;
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
eax=I[V(esp+0x48)>>2];
fp[top]=fp[top]-F[V(edx+eax+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+eax+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+eax+0x32c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+eax+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+eax+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
ecx=(edx+eax+0x324);
esi=(edx+eax+0x328);
eax=(edx+eax+0x32c);
ecx=I[V(esp+0x18)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x2c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=I[V(esp+0x3c)>>2];
F[V(eax)>>2]=fp[top];top--;
F[V(ecx)>>2]=fp[top];top--;
case 0x10003b7e:
esi=I[V(esp+0x28)>>2];
eax=I[V(esp+0x24)>>2];
edi=I[V(esp+0x1c)>>2];
ebx=I[V(esp+0x34)>>2];
ecx=0x20;
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x28)>>2]=esi;
esi=I[V(esp+0x38)>>2];
I[V(esp+0x24)>>2]=eax;
eax=I[V(esp+0x40)>>2];
ebx=(t=((ebx)+(ecx))|0);
esi=(t=((esi)+(ecx))|0);
I[V(esp+0x1c)>>2]=edi;
edi=I[V(esp+0x20)>>2];
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x34)>>2]=ebx;
ebx=I[V(esp+0x18)>>2];
I[V(esp+0x38)>>2]=esi;
I[V(esp+0x40)>>2]=eax;
eax=I[V(esp+0x2c)>>2];
esi=0x10;
edi=(t=((edi)+(ecx))|0);
ebx=(t=((ebx)+(esi))|0);
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x3c)>>2];
eax=(t=((eax)+(esi))|0);
I[V(esp+0x18)>>2]=ebx;
ebx=(ebx&~255)|(((B[V(esp+0x30)])&255)<<0);
I[V(esp+0x2c)>>2]=eax;
edi=(t=((edi)+(esi))|0);
eax=(t=((eax)^(eax))|0);
I[V(esp+0x3c)>>2]=edi;
t=((ebx>>0&255)&(ebx>>0&255));
eax=(eax&~255)|(((+(!t))&255)<<0);
B[V(esp+0x13)]=0x1;
B[V(esp+0x30)]=(eax>>0&255);
if(true){pc=0x10003c0b;continue;}
case 0x10003c01:
esi=0x10;
ecx=0x20;
case 0x10003c0b:
eax=I[V(esp+0x4c)>>2];
edi=I[V(esp+0x58)>>2];
ebx=(eax+ebp);
eax=I[V(esp+0x44)>>2];
edi=(t=((edi)+(eax))|0);
eax=(t=((eax)+(esi))|0);
I[V(esp+0x44)>>2]=eax;
eax=I[V(esp+0x54)>>2];
ebp=(t=((ebp)+(ecx))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x48)>>2]=edi;
I[V(esp+0x54)>>2]=eax;
if(t){pc=0x100038e5;continue;}
ebx=I[V(esp+0x1c)>>2];
case 0x10003c3b:
t=(ebx&ebx);
I[V(edx+0x130)>>2]=ebx;
if(t){pc=0x10003c52;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x22c))|0);
esp+=4;return;
case 0x10003c52:
eax=(eax&~255)|(((B[V(esp+0x13)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x10003ca6;continue;}
ecx=ebx;
esi=(esp+0xfc);
ecx=(t=((ecx)<<(0x5))|0);
eax=ecx;
edi=(edx+0x1bc);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
B[V(esp+0x13)]=0x0;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x10003ca6;continue;}
ecx=ebx;
esi=(esp+0x5c);
ecx=(t=((ecx)<<(0x4))|0);
eax=ecx;
edi=(edx+0x324);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x10003ca6:
t=(B[V(edx+0x14c)]&0x8);
if(!t){pc=0x10004142;continue;}
edi=I[V(edx+0x130)>>2];
ebx=(t=((ebx)^(ebx))|0);
I[V(esp+0x1c)>>2]=ebx;
B[V(esp+0x30)]=0x1;
ecx=(edi-0x1);
esi=ecx;
esi=(t=((esi)<<(0x5))|0);
fp[top+1]=F[V(edx+esi+0x1c4)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x4c8)>>2];
tmp=F[V(edx+esi+0x1bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10003ceb;continue;}
B[V(esp+0x30)]=(ebx>>0&255);
case 0x10003ceb:
t=(edi&edi);
if(t<=0){pc=0x100040d7;continue;}
eax=(esp+0x60);
ebx=esi;
I[V(esp+0x3c)>>2]=eax;
eax=(esp+0x114);
I[V(esp+0x40)>>2]=eax;
eax=(esp+0x118);
ecx=(t=((ecx)<<(0x4))|0);
I[V(esp+0x20)>>2]=eax;
I[V(esp+0x44)>>2]=ecx;
eax=(esp+0xfc);
ecx=(esp+0x64);
I[V(esp+0x24)>>2]=eax;
I[V(esp+0x2c)>>2]=ecx;
eax=(edx+0x328);
ecx=(esp+0x5c);
I[V(esp+0x48)>>2]=eax;
I[V(esp+0x18)>>2]=ecx;
eax=-444;
ecx=(esp+0x110);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x38)>>2]=ecx;
ecx=(esp+0x100);
I[V(esp+0x4c)>>2]=eax;
eax=-808;
I[V(esp+0x34)>>2]=ecx;
ecx=(esp+0x104);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x28)>>2]=ecx;
ebp=(edx+0x1bc);
I[V(esp+0x58)>>2]=eax;
I[V(esp+0x50)>>2]=edi;
case 0x10003d80:
eax=(eax&~255)|(((B[V(esp+0x30)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x10003e38;continue;}
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x10003dbb;continue;}
ecx=I[V(esp+0x44)>>2];
eax=(edx+ecx+0x324);
ecx=I[V(esp+0x18)>>2];
esi=I[V(eax)>>2];
I[V(ecx)>>2]=esi;
esi=I[V(eax+0x4)>>2];
I[V(ecx+0x4)>>2]=esi;
esi=I[V(eax+0x8)>>2];
I[V(ecx+0x8)>>2]=esi;
eax=I[V(eax+0xc)>>2];
I[V(ecx+0xc)>>2]=eax;
case 0x10003dbb:
eax=I[V(esp+0x24)>>2];
esi=(edx+ebx+0x1bc);
ecx=0x8;
edi=eax;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=I[V(esp+0x1c)>>2];
edi=I[V(esp+0x28)>>2];
ecx=(t=((ecx)+(1))|0);
esi=I[V(esp+0x38)>>2];
I[V(esp+0x1c)>>2]=ecx;
ecx=0x20;
eax=(t=((eax)+(ecx))|0);
edi=(t=((edi)+(ecx))|0);
I[V(esp+0x24)>>2]=eax;
eax=I[V(esp+0x34)>>2];
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x28)>>2]=edi;
edi=I[V(esp+0x20)>>2];
I[V(esp+0x34)>>2]=eax;
eax=I[V(esp+0x40)>>2];
edi=(t=((edi)+(ecx))|0);
esi=(t=((esi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
ecx=I[V(esp+0x2c)>>2];
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x18)>>2];
I[V(esp+0x38)>>2]=esi;
esi=I[V(esp+0x3c)>>2];
I[V(esp+0x40)>>2]=eax;
eax=0x10;
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x18)>>2]=edi;
I[V(esp+0x3c)>>2]=esi;
I[V(esp+0x2c)>>2]=ecx;
case 0x10003e38:
fp[top+1]=F[V(ebp+0x8)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x4c8)>>2];
tmp=F[V(ebp)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x10003e52;continue;}
eax=0x1;
if(true){pc=0x10003e54;continue;}
case 0x10003e52:
eax=(t=((eax)^(eax))|0);
case 0x10003e54:
ecx=I[V(esp+0x30)>>2];
ecx=(t=((ecx)&(0xff))|0);
t=(eax)-(ecx);
if(!t){pc=0x1000409c;continue;}
fp[top+1]=F[V(ebp+0x8)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebx+0x1c4)>>2];
fp[top+1]=F[V(ebp+0x8)>>2];top++;
fp[top+1]=F[V(ebp)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x4c8)>>2];
fp[top+1]=F[V(edx+ebx+0x1c4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+ebx+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ebp)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(edx+ebx+0x1c4)>>2];
fp[top+1]=F[V(ebp+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]+F[V(edx+ebx+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(edx+0x4c8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=F[V(0x100230b8)>>2]/fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
eax=I[V(0x10025058)>>2];
ecx=I[V(esp+0x24)>>2];
t=(eax&eax);
eax=I[V(esp+0x28)>>2];
fp[top]=F[V(edx+ebx+0x1bc)>>2]-fp[top];
fp[top+1]=F[V(ebp+0x1c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]-F[V(edx+ebx+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebx+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0x14)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x54)>>2]=fp[top];
fp[top]=fp[top]*F[V(edx+0x4c8)>>2];
fp[top+1]=F[V(esp+0x54)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+ebx+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
eax=I[V(esp+0x34)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x20)>>2];
fp[top]=fp[top]+F[V(edx+ebx+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx)>>2]=fp[top];top--;
top--;
if(!t){pc=0x10004019;continue;}
fp[top+1]=F[V(ebp+0x18)>>2];top++;
fp[top+1]=F[V(ebp+0x14)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebx+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebx+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebx+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebx+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=(edx+ebx+0x1d0);
ebx=(edx+ebx+0x1d4);
ecx=I[V(edx+0x148)>>2];
eax=I[V(esp+0x38)>>2];
t=(ecx&ecx);
F[V(eax)>>2]=fp[top];top--;
ecx=I[V(esp+0x40)>>2];
F[V(ecx)>>2]=fp[top];top--;
if(!t){pc=0x10004019;continue;}
eax=I[V(esp+0x48)>>2];
fp[top+1]=F[V(eax-0x4)>>2];top++;
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
eax=I[V(esp+0x44)>>2];
fp[top]=fp[top]-F[V(edx+eax+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+eax+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+eax+0x32c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+eax+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+eax+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
ecx=(edx+eax+0x324);
esi=(edx+eax+0x328);
eax=(edx+eax+0x32c);
ecx=I[V(esp+0x18)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x2c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=I[V(esp+0x3c)>>2];
F[V(eax)>>2]=fp[top];top--;
F[V(ecx)>>2]=fp[top];top--;
case 0x10004019:
esi=I[V(esp+0x1c)>>2];
ecx=I[V(esp+0x28)>>2];
eax=I[V(esp+0x24)>>2];
esi=(t=((esi)+(1))|0);
ebx=I[V(esp+0x34)>>2];
I[V(esp+0x1c)>>2]=esi;
esi=0x20;
edi=I[V(esp+0x20)>>2];
ecx=(t=((ecx)+(esi))|0);
eax=(t=((eax)+(esi))|0);
I[V(esp+0x28)>>2]=ecx;
ecx=I[V(esp+0x38)>>2];
I[V(esp+0x24)>>2]=eax;
eax=I[V(esp+0x40)>>2];
ebx=(t=((ebx)+(esi))|0);
ecx=(t=((ecx)+(esi))|0);
eax=(t=((eax)+(esi))|0);
I[V(esp+0x34)>>2]=ebx;
ebx=I[V(esp+0x18)>>2];
I[V(esp+0x38)>>2]=ecx;
I[V(esp+0x40)>>2]=eax;
eax=I[V(esp+0x2c)>>2];
ecx=0x10;
edi=(t=((edi)+(esi))|0);
ebx=(t=((ebx)+(ecx))|0);
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x3c)>>2];
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x18)>>2]=ebx;
ebx=(ebx&~255)|(((B[V(esp+0x30)])&255)<<0);
I[V(esp+0x2c)>>2]=eax;
edi=(t=((edi)+(ecx))|0);
eax=(t=((eax)^(eax))|0);
I[V(esp+0x3c)>>2]=edi;
t=((ebx>>0&255)&(ebx>>0&255));
eax=(eax&~255)|(((+(!t))&255)<<0);
B[V(esp+0x13)]=0x1;
B[V(esp+0x30)]=(eax>>0&255);
if(true){pc=0x100040a6;continue;}
case 0x1000409c:
esi=0x20;
ecx=0x10;
case 0x100040a6:
eax=I[V(esp+0x4c)>>2];
edi=I[V(esp+0x58)>>2];
ebx=(ebp+eax);
eax=I[V(esp+0x48)>>2];
edi=(t=((edi)+(eax))|0);
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x48)>>2]=eax;
eax=I[V(esp+0x50)>>2];
ebp=(t=((ebp)+(esi))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x44)>>2]=edi;
I[V(esp+0x50)>>2]=eax;
if(t){pc=0x10003d80;continue;}
ebx=I[V(esp+0x1c)>>2];
case 0x100040d7:
t=(ebx&ebx);
I[V(edx+0x130)>>2]=ebx;
if(t){pc=0x100040ee;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x22c))|0);
esp+=4;return;
case 0x100040ee:
eax=(eax&~255)|(((B[V(esp+0x13)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x10004142;continue;}
ecx=ebx;
esi=(esp+0xfc);
ecx=(t=((ecx)<<(0x5))|0);
eax=ecx;
edi=(edx+0x1bc);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
B[V(esp+0x13)]=0x0;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x10004142;continue;}
ecx=ebx;
esi=(esp+0x5c);
ecx=(t=((ecx)<<(0x4))|0);
eax=ecx;
edi=(edx+0x324);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x10004142:
t=(B[V(edx+0x14c)]&0x10);
if(!t){pc=0x100045d0;continue;}
esi=I[V(edx+0x130)>>2];
ebx=(t=((ebx)^(ebx))|0);
I[V(esp+0x1c)>>2]=ebx;
B[V(esp+0x30)]=0x1;
ecx=(esi-0x1);
ebp=ecx;
ebp=(t=((ebp)<<(0x5))|0);
eax=(ecx+0xe);
fp[top+1]=F[V(edx+ebp+0x1c4)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x4cc)>>2];
eax=(t=((eax)<<(0x5))|0);
tmp=F[V(eax+edx)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10004189;continue;}
B[V(esp+0x30)]=(ebx>>0&255);
case 0x10004189:
t=(esi&esi);
if(t<=0){pc=0x10004565;continue;}
eax=(esp+0x60);
ebx=(edx+0x1c0);
I[V(esp+0x3c)>>2]=eax;
eax=(esp+0x114);
I[V(esp+0x40)>>2]=eax;
eax=(esp+0x118);
ecx=(t=((ecx)<<(0x4))|0);
I[V(esp+0x20)>>2]=eax;
I[V(esp+0x4c)>>2]=ecx;
eax=(esp+0x100);
ecx=(esp+0x64);
I[V(esp+0x24)>>2]=eax;
I[V(esp+0x2c)>>2]=ecx;
eax=(edx+0x328);
ecx=(esp+0x5c);
I[V(esp+0x44)>>2]=eax;
I[V(esp+0x18)>>2]=ecx;
eax=-448;
ecx=(esp+0x110);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x38)>>2]=ecx;
ecx=(esp+0xfc);
I[V(esp+0x48)>>2]=eax;
eax=-808;
I[V(esp+0x34)>>2]=ecx;
ecx=(esp+0x104);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x28)>>2]=ecx;
I[V(esp+0x58)>>2]=eax;
I[V(esp+0x50)>>2]=esi;
case 0x1000421c:
eax=(eax&~255)|(((B[V(esp+0x30)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x100042d4;continue;}
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x10004257;continue;}
ecx=I[V(esp+0x4c)>>2];
eax=(edx+ecx+0x324);
ecx=I[V(esp+0x18)>>2];
esi=I[V(eax)>>2];
I[V(ecx)>>2]=esi;
esi=I[V(eax+0x4)>>2];
I[V(ecx+0x4)>>2]=esi;
esi=I[V(eax+0x8)>>2];
I[V(ecx+0x8)>>2]=esi;
eax=I[V(eax+0xc)>>2];
I[V(ecx+0xc)>>2]=eax;
case 0x10004257:
eax=I[V(esp+0x34)>>2];
esi=(edx+ebp+0x1bc);
ecx=0x8;
edi=eax;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
edi=I[V(esp+0x1c)>>2];
esi=I[V(esp+0x28)>>2];
edi=(t=((edi)+(1))|0);
ecx=0x20;
I[V(esp+0x1c)>>2]=edi;
edi=I[V(esp+0x24)>>2];
esi=(t=((esi)+(ecx))|0);
edi=(t=((edi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x28)>>2]=esi;
esi=I[V(esp+0x38)>>2];
I[V(esp+0x24)>>2]=edi;
edi=I[V(esp+0x20)>>2];
I[V(esp+0x34)>>2]=eax;
eax=I[V(esp+0x40)>>2];
edi=(t=((edi)+(ecx))|0);
esi=(t=((esi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
ecx=I[V(esp+0x2c)>>2];
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x18)>>2];
I[V(esp+0x38)>>2]=esi;
esi=I[V(esp+0x3c)>>2];
I[V(esp+0x40)>>2]=eax;
eax=0x10;
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x18)>>2]=edi;
I[V(esp+0x3c)>>2]=esi;
I[V(esp+0x2c)>>2]=ecx;
case 0x100042d4:
fp[top+1]=F[V(ebx+0x4)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x4cc)>>2];
tmp=F[V(ebx)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x100042ed;continue;}
eax=0x1;
if(true){pc=0x100042ef;continue;}
case 0x100042ed:
eax=(t=((eax)^(eax))|0);
case 0x100042ef:
ecx=I[V(esp+0x30)>>2];
ecx=(t=((ecx)&(0xff))|0);
t=(eax)-(ecx);
if(!t){pc=0x10004533;continue;}
fp[top+1]=F[V(ebx+0x4)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebp+0x1c4)>>2];
fp[top+1]=F[V(edx+ebp+0x1c4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(edx+0x4cc)>>2];
fp[top+1]=F[V(edx+ebp+0x1c4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(ebx)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ebx)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x4cc)>>2];
fp[top+1]=F[V(ebx-0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1c0)>>2];
fp[top+1]=F[V(edx+ebp+0x1c0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=F[V(0x100230b8)>>2]/fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=I[V(0x10025058)>>2];
ecx=I[V(esp+0x24)>>2];
t=(eax&eax);
eax=I[V(esp+0x28)>>2];
fp[top]=fp[top]*F[V(ebx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=F[V(edx+ebp+0x1c0)>>2]-fp[top];
fp[top+1]=F[V(ebx+0x18)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-3]=fp[top-3]-fp[top-0];top--;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0x14)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
F[V(esp+0x54)>>2]=fp[top];
fp[top]=fp[top]*F[V(edx+0x4cc)>>2];
fp[top+1]=F[V(esp+0x54)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(eax)>>2]=fp[top];top--;
eax=I[V(esp+0x34)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x20)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx)>>2]=fp[top];top--;
top--;
if(!t){pc=0x100044b2;continue;}
fp[top+1]=F[V(ebx+0x14)>>2];top++;
fp[top+1]=F[V(ebx+0x10)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebp+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=(edx+ebp+0x1d0);
ebp=(edx+ebp+0x1d4);
ecx=I[V(edx+0x148)>>2];
eax=I[V(esp+0x38)>>2];
t=(ecx&ecx);
F[V(eax)>>2]=fp[top];top--;
ecx=I[V(esp+0x40)>>2];
F[V(ecx)>>2]=fp[top];top--;
if(!t){pc=0x100044b2;continue;}
eax=I[V(esp+0x44)>>2];
fp[top+1]=F[V(eax-0x4)>>2];top++;
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
eax=I[V(esp+0x4c)>>2];
fp[top]=fp[top]-F[V(edx+eax+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+eax+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+eax+0x32c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+eax+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+eax+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
ecx=(edx+eax+0x324);
esi=(edx+eax+0x328);
eax=(edx+eax+0x32c);
ecx=I[V(esp+0x18)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x2c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=I[V(esp+0x3c)>>2];
F[V(eax)>>2]=fp[top];top--;
F[V(ecx)>>2]=fp[top];top--;
case 0x100044b2:
edi=I[V(esp+0x1c)>>2];
esi=I[V(esp+0x28)>>2];
ecx=I[V(esp+0x24)>>2];
ebp=I[V(esp+0x34)>>2];
eax=0x20;
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp+0x1c)>>2]=edi;
edi=I[V(esp+0x20)>>2];
I[V(esp+0x28)>>2]=esi;
esi=I[V(esp+0x38)>>2];
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x24)>>2]=ecx;
ecx=I[V(esp+0x40)>>2];
ebp=(t=((ebp)+(eax))|0);
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp+0x34)>>2]=ebp;
ebp=I[V(esp+0x18)>>2];
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x3c)>>2];
I[V(esp+0x38)>>2]=esi;
esi=I[V(esp+0x2c)>>2];
ecx=(t=((ecx)+(eax))|0);
eax=0x10;
I[V(esp+0x40)>>2]=ecx;
ecx=(ecx&~255)|(((B[V(esp+0x30)])&255)<<0);
ebp=(t=((ebp)+(eax))|0);
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
eax=(t=((eax)^(eax))|0);
I[V(esp+0x18)>>2]=ebp;
t=((ecx>>0&255)&(ecx>>0&255));
eax=(eax&~255)|(((+(!t))&255)<<0);
I[V(esp+0x3c)>>2]=edi;
I[V(esp+0x2c)>>2]=esi;
B[V(esp+0x13)]=0x1;
B[V(esp+0x30)]=(eax>>0&255);
case 0x10004533:
ecx=I[V(esp+0x48)>>2];
eax=I[V(esp+0x44)>>2];
ebp=(ecx+ebx);
ecx=I[V(esp+0x58)>>2];
ecx=(t=((ecx)+(eax))|0);
eax=(t=((eax)+(0x10))|0);
I[V(esp+0x44)>>2]=eax;
eax=I[V(esp+0x50)>>2];
ebx=(t=((ebx)+(0x20))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x4c)>>2]=ecx;
I[V(esp+0x50)>>2]=eax;
if(t){pc=0x1000421c;continue;}
ebx=I[V(esp+0x1c)>>2];
case 0x10004565:
t=(ebx&ebx);
I[V(edx+0x130)>>2]=ebx;
if(t){pc=0x1000457c;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x22c))|0);
esp+=4;return;
case 0x1000457c:
eax=(eax&~255)|(((B[V(esp+0x13)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x100045d0;continue;}
ecx=ebx;
esi=(esp+0xfc);
ecx=(t=((ecx)<<(0x5))|0);
eax=ecx;
edi=(edx+0x1bc);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
B[V(esp+0x13)]=0x0;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x100045d0;continue;}
ecx=ebx;
esi=(esp+0x5c);
ecx=(t=((ecx)<<(0x4))|0);
eax=ecx;
edi=(edx+0x324);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x100045d0:
t=(B[V(edx+0x14c)]&0x20);
if(!t){pc=0x10004a5e;continue;}
esi=I[V(edx+0x130)>>2];
ebx=(t=((ebx)^(ebx))|0);
I[V(esp+0x1c)>>2]=ebx;
B[V(esp+0x30)]=0x1;
ecx=(esi-0x1);
ebp=ecx;
ebp=(t=((ebp)<<(0x5))|0);
eax=(ecx+0xe);
fp[top+1]=F[V(edx+ebp+0x1c4)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x4d0)>>2];
eax=(t=((eax)<<(0x5))|0);
tmp=F[V(eax+edx)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10004617;continue;}
B[V(esp+0x30)]=(ebx>>0&255);
case 0x10004617:
t=(esi&esi);
if(t<=0){pc=0x100049f3;continue;}
eax=(esp+0x60);
ebx=(edx+0x1c0);
I[V(esp+0x3c)>>2]=eax;
eax=(esp+0x114);
I[V(esp+0x40)>>2]=eax;
eax=(esp+0x118);
ecx=(t=((ecx)<<(0x4))|0);
I[V(esp+0x20)>>2]=eax;
I[V(esp+0x4c)>>2]=ecx;
eax=(esp+0x100);
ecx=(esp+0x64);
I[V(esp+0x24)>>2]=eax;
I[V(esp+0x2c)>>2]=ecx;
eax=(edx+0x328);
ecx=(esp+0x5c);
I[V(esp+0x44)>>2]=eax;
I[V(esp+0x18)>>2]=ecx;
eax=-448;
ecx=(esp+0x110);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x38)>>2]=ecx;
ecx=(esp+0xfc);
I[V(esp+0x48)>>2]=eax;
eax=-808;
I[V(esp+0x34)>>2]=ecx;
ecx=(esp+0x104);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x28)>>2]=ecx;
I[V(esp+0x58)>>2]=eax;
I[V(esp+0x50)>>2]=esi;
case 0x100046aa:
eax=(eax&~255)|(((B[V(esp+0x30)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x10004762;continue;}
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x100046e5;continue;}
ecx=I[V(esp+0x4c)>>2];
eax=(edx+ecx+0x324);
ecx=I[V(esp+0x18)>>2];
esi=I[V(eax)>>2];
I[V(ecx)>>2]=esi;
esi=I[V(eax+0x4)>>2];
I[V(ecx+0x4)>>2]=esi;
esi=I[V(eax+0x8)>>2];
I[V(ecx+0x8)>>2]=esi;
eax=I[V(eax+0xc)>>2];
I[V(ecx+0xc)>>2]=eax;
case 0x100046e5:
eax=I[V(esp+0x34)>>2];
esi=(edx+ebp+0x1bc);
ecx=0x8;
edi=eax;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
edi=I[V(esp+0x1c)>>2];
esi=I[V(esp+0x28)>>2];
edi=(t=((edi)+(1))|0);
ecx=0x20;
I[V(esp+0x1c)>>2]=edi;
edi=I[V(esp+0x24)>>2];
esi=(t=((esi)+(ecx))|0);
edi=(t=((edi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x28)>>2]=esi;
esi=I[V(esp+0x38)>>2];
I[V(esp+0x24)>>2]=edi;
edi=I[V(esp+0x20)>>2];
I[V(esp+0x34)>>2]=eax;
eax=I[V(esp+0x40)>>2];
edi=(t=((edi)+(ecx))|0);
esi=(t=((esi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
ecx=I[V(esp+0x2c)>>2];
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x18)>>2];
I[V(esp+0x38)>>2]=esi;
esi=I[V(esp+0x3c)>>2];
I[V(esp+0x40)>>2]=eax;
eax=0x10;
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x18)>>2]=edi;
I[V(esp+0x3c)>>2]=esi;
I[V(esp+0x2c)>>2]=ecx;
case 0x10004762:
fp[top+1]=F[V(ebx+0x4)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x4d0)>>2];
tmp=F[V(ebx)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x1000477b;continue;}
eax=0x1;
if(true){pc=0x1000477d;continue;}
case 0x1000477b:
eax=(t=((eax)^(eax))|0);
case 0x1000477d:
ecx=I[V(esp+0x30)>>2];
ecx=(t=((ecx)&(0xff))|0);
t=(eax)-(ecx);
if(!t){pc=0x100049c1;continue;}
fp[top+1]=F[V(ebx+0x4)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebp+0x1c4)>>2];
fp[top+1]=F[V(ebx)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(edx+0x4d0)>>2];
fp[top+1]=F[V(edx+ebp+0x1c4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+ebp+0x1c4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ebx)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x4d0)>>2];
fp[top+1]=F[V(ebx-0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1c0)>>2];
fp[top+1]=F[V(edx+ebp+0x1c0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=F[V(0x100230b8)>>2]/fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=I[V(0x10025058)>>2];
ecx=I[V(esp+0x24)>>2];
t=(eax&eax);
eax=I[V(esp+0x28)>>2];
fp[top]=fp[top]*F[V(ebx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=F[V(edx+ebp+0x1c0)>>2]-fp[top];
fp[top+1]=F[V(ebx+0x18)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-3]=fp[top-3]-fp[top-0];top--;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0x14)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
F[V(esp+0x54)>>2]=fp[top];
fp[top]=fp[top]*F[V(edx+0x4d0)>>2];
fp[top+1]=F[V(esp+0x54)>>2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(eax)>>2]=fp[top];top--;
eax=I[V(esp+0x34)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x20)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx)>>2]=fp[top];top--;
top--;
if(!t){pc=0x10004940;continue;}
fp[top+1]=F[V(ebx+0x14)>>2];top++;
fp[top+1]=F[V(ebx+0x10)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebp+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=(edx+ebp+0x1d0);
ebp=(edx+ebp+0x1d4);
ecx=I[V(edx+0x148)>>2];
eax=I[V(esp+0x38)>>2];
t=(ecx&ecx);
F[V(eax)>>2]=fp[top];top--;
ecx=I[V(esp+0x40)>>2];
F[V(ecx)>>2]=fp[top];top--;
if(!t){pc=0x10004940;continue;}
eax=I[V(esp+0x44)>>2];
fp[top+1]=F[V(eax-0x4)>>2];top++;
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
eax=I[V(esp+0x4c)>>2];
fp[top]=fp[top]-F[V(edx+eax+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+eax+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+eax+0x32c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+eax+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+eax+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
ecx=(edx+eax+0x324);
esi=(edx+eax+0x328);
eax=(edx+eax+0x32c);
ecx=I[V(esp+0x18)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x2c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=I[V(esp+0x3c)>>2];
F[V(eax)>>2]=fp[top];top--;
F[V(ecx)>>2]=fp[top];top--;
case 0x10004940:
edi=I[V(esp+0x1c)>>2];
esi=I[V(esp+0x28)>>2];
ecx=I[V(esp+0x24)>>2];
ebp=I[V(esp+0x34)>>2];
eax=0x20;
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp+0x1c)>>2]=edi;
edi=I[V(esp+0x20)>>2];
I[V(esp+0x28)>>2]=esi;
esi=I[V(esp+0x38)>>2];
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x24)>>2]=ecx;
ecx=I[V(esp+0x40)>>2];
ebp=(t=((ebp)+(eax))|0);
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp+0x34)>>2]=ebp;
ebp=I[V(esp+0x18)>>2];
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x3c)>>2];
I[V(esp+0x38)>>2]=esi;
esi=I[V(esp+0x2c)>>2];
ecx=(t=((ecx)+(eax))|0);
eax=0x10;
I[V(esp+0x40)>>2]=ecx;
ecx=(ecx&~255)|(((B[V(esp+0x30)])&255)<<0);
ebp=(t=((ebp)+(eax))|0);
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
eax=(t=((eax)^(eax))|0);
I[V(esp+0x18)>>2]=ebp;
t=((ecx>>0&255)&(ecx>>0&255));
eax=(eax&~255)|(((+(!t))&255)<<0);
I[V(esp+0x3c)>>2]=edi;
I[V(esp+0x2c)>>2]=esi;
B[V(esp+0x13)]=0x1;
B[V(esp+0x30)]=(eax>>0&255);
case 0x100049c1:
ecx=I[V(esp+0x48)>>2];
eax=I[V(esp+0x44)>>2];
ebp=(ebx+ecx);
ecx=I[V(esp+0x58)>>2];
ecx=(t=((ecx)+(eax))|0);
eax=(t=((eax)+(0x10))|0);
I[V(esp+0x44)>>2]=eax;
eax=I[V(esp+0x50)>>2];
ebx=(t=((ebx)+(0x20))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x4c)>>2]=ecx;
I[V(esp+0x50)>>2]=eax;
if(t){pc=0x100046aa;continue;}
ebx=I[V(esp+0x1c)>>2];
case 0x100049f3:
t=(ebx&ebx);
I[V(edx+0x130)>>2]=ebx;
if(t){pc=0x10004a0a;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x22c))|0);
esp+=4;return;
case 0x10004a0a:
eax=(eax&~255)|(((B[V(esp+0x13)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x10004a5e;continue;}
ecx=ebx;
esi=(esp+0xfc);
ecx=(t=((ecx)<<(0x5))|0);
eax=ecx;
edi=(edx+0x1bc);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
B[V(esp+0x13)]=0x0;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
eax=I[V(edx+0x148)>>2];
t=(eax&eax);
if(!t){pc=0x10004a5e;continue;}
ecx=ebx;
esi=(esp+0x5c);
ecx=(t=((ecx)<<(0x4))|0);
eax=ecx;
edi=(edx+0x324);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=eax;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x10004a5e:
t=(B[V(edx+0x14c)]&0x2);
if(!t){pc=0x10004e9d;continue;}
ecx=I[V(edx+0x130)>>2];
esi=(t=((esi)^(esi))|0);
I[V(esp+0x1c)>>2]=esi;
B[V(esp+0x30)]=0x1;
edi=(ecx-0x1);
ebp=edi;
ebp=(t=((ebp)<<(0x5))|0);
fp[top+1]=F[V(edx+ebp+0x1c4)>>2];top++;
tmp=F[V(edx+0x4c0)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10004a9d;continue;}
B[V(esp+0x30)]=0x0;
case 0x10004a9d:
t=(ecx&ecx);
if(t<=0){pc=0x10004e33;continue;}
eax=(esp+0x64);
esi=(edx+0x328);
I[V(esp+0x2c)>>2]=eax;
eax=(esp+0x60);
I[V(esp+0x3c)>>2]=eax;
eax=(esp+0x5c);
I[V(esp+0x18)>>2]=eax;
eax=(esp+0x114);
I[V(esp+0x40)>>2]=eax;
eax=(esp+0x110);
I[V(esp+0x38)>>2]=eax;
eax=(esp+0x118);
I[V(esp+0x20)>>2]=eax;
eax=(esp+0x100);
I[V(esp+0x34)>>2]=eax;
eax=(esp+0xfc);
I[V(esp+0x24)>>2]=eax;
eax=(esp+0x104);
I[V(esp+0x28)>>2]=eax;
eax=-452;
eax=(t=((eax)-(edx))|0);
I[V(esp+0x48)>>2]=esi;
I[V(esp+0x4c)>>2]=eax;
eax=-808;
edi=(t=((edi)<<(0x4))|0);
eax=(t=((eax)-(edx))|0);
I[V(esp+0x44)>>2]=edi;
ebx=(edx+0x1c4);
I[V(esp+0x58)>>2]=eax;
I[V(esp+0x54)>>2]=ecx;
case 0x10004b30:
eax=(eax&~255)|(((B[V(esp+0x30)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x10004be6;continue;}
ecx=I[V(esp+0x44)>>2];
eax=(edx+ecx+0x324);
ecx=I[V(esp+0x18)>>2];
esi=I[V(eax)>>2];
I[V(ecx)>>2]=esi;
esi=I[V(eax+0x4)>>2];
I[V(ecx+0x4)>>2]=esi;
esi=I[V(eax+0x8)>>2];
I[V(ecx+0x8)>>2]=esi;
esi=(edx+ebp+0x1bc);
eax=I[V(eax+0xc)>>2];
I[V(ecx+0xc)>>2]=eax;
eax=I[V(esp+0x24)>>2];
ecx=0x8;
edi=eax;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=I[V(esp+0x1c)>>2];
edi=I[V(esp+0x28)>>2];
ecx=(t=((ecx)+(1))|0);
esi=I[V(esp+0x38)>>2];
I[V(esp+0x1c)>>2]=ecx;
ecx=0x20;
eax=(t=((eax)+(ecx))|0);
edi=(t=((edi)+(ecx))|0);
I[V(esp+0x24)>>2]=eax;
eax=I[V(esp+0x34)>>2];
eax=(t=((eax)+(ecx))|0);
I[V(esp+0x28)>>2]=edi;
edi=I[V(esp+0x20)>>2];
I[V(esp+0x34)>>2]=eax;
eax=I[V(esp+0x40)>>2];
edi=(t=((edi)+(ecx))|0);
esi=(t=((esi)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
ecx=I[V(esp+0x2c)>>2];
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x18)>>2];
I[V(esp+0x38)>>2]=esi;
esi=I[V(esp+0x3c)>>2];
I[V(esp+0x40)>>2]=eax;
eax=0x10;
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x18)>>2]=edi;
edi=I[V(esp+0x44)>>2];
I[V(esp+0x3c)>>2]=esi;
esi=I[V(esp+0x48)>>2];
I[V(esp+0x2c)>>2]=ecx;
case 0x10004be6:
fp[top+1]=F[V(ebx)>>2];top++;
tmp=F[V(edx+0x4c0)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x10004bfc;continue;}
eax=0x1;
if(true){pc=0x10004bfe;continue;}
case 0x10004bfc:
eax=(t=((eax)^(eax))|0);
case 0x10004bfe:
ecx=I[V(esp+0x30)>>2];
ecx=(t=((ecx)&(0xff))|0);
t=(eax)-(ecx);
if(!t){pc=0x10004e04;continue;}
fp[top+1]=F[V(ebx)>>2];top++;
fp[top+1]=F[V(edx+0x4c0)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebp+0x1c4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1c4)>>2];
fp[top+1]=F[V(ebx-0x8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]/fp[top-0];top--;
ecx=I[V(0x10025058)>>2];
eax=I[V(edx+0x4c0)>>2];
t=(ecx&ecx);
ecx=I[V(esp+0x28)>>2];
I[V(ecx)>>2]=eax;
eax=I[V(esp+0x24)>>2];
ecx=I[V(esp+0x34)>>2];
fp[top+1]=F[V(ebx-0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1bc)>>2];
fp[top+1]=F[V(ebx+0x14)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
F[V(esp+0x14)>>2]=fp[top];top--;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1bc)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1c0)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
eax=I[V(esp+0x20)>>2];
fp[top]=fp[top]+F[V(edx+ebp+0x1d8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx)>>2]=fp[top];top--;
F[V(eax)>>2]=fp[top];top--;
if(!t){pc=0x10004d7f;continue;}
fp[top+1]=F[V(ebx+0x10)>>2];top++;
fp[top+1]=F[V(ebx+0xc)>>2];top++;
fp[top]=fp[top]-F[V(edx+ebp+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ebp+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edx+ebp+0x1d4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=(edx+ebp+0x1d0);
ebp=(edx+ebp+0x1d4);
ecx=I[V(edx+0x148)>>2];
eax=I[V(esp+0x40)>>2];
t=(ecx&ecx);
ecx=I[V(esp+0x38)>>2];
F[V(ecx)>>2]=fp[top];top--;
F[V(eax)>>2]=fp[top];top--;
if(!t){pc=0x10004d7f;continue;}
fp[top+1]=F[V(esi-0x4)>>2];top++;
fp[top+1]=F[V(esi)>>2];top++;
fp[top+1]=F[V(esi+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+edi+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+edi+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+edi+0x32c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+edi+0x324)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(edx+edi+0x328)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=(edx+edi+0x324);
ecx=(edx+edi+0x328);
edi=(edx+edi+0x32c);
ecx=I[V(esp+0x18)>>2];
eax=I[V(esp+0x3c)>>2];
F[V(ecx)>>2]=fp[top];top--;
ecx=I[V(esp+0x2c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(edi)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(eax)>>2]=fp[top];top--;
F[V(ecx)>>2]=fp[top];top--;
case 0x10004d7f:
edi=I[V(esp+0x1c)>>2];
esi=I[V(esp+0x28)>>2];
ecx=I[V(esp+0x24)>>2];
ebp=I[V(esp+0x34)>>2];
eax=0x20;
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp+0x1c)>>2]=edi;
edi=I[V(esp+0x20)>>2];
I[V(esp+0x28)>>2]=esi;
esi=I[V(esp+0x38)>>2];
ecx=(t=((ecx)+(eax))|0);
I[V(esp+0x24)>>2]=ecx;
ecx=I[V(esp+0x40)>>2];
ebp=(t=((ebp)+(eax))|0);
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp+0x34)>>2]=ebp;
ebp=I[V(esp+0x18)>>2];
I[V(esp+0x20)>>2]=edi;
edi=I[V(esp+0x3c)>>2];
I[V(esp+0x38)>>2]=esi;
esi=I[V(esp+0x2c)>>2];
ecx=(t=((ecx)+(eax))|0);
eax=0x10;
I[V(esp+0x40)>>2]=ecx;
ecx=(ecx&~255)|(((B[V(esp+0x30)])&255)<<0);
ebp=(t=((ebp)+(eax))|0);
edi=(t=((edi)+(eax))|0);
esi=(t=((esi)+(eax))|0);
eax=(t=((eax)^(eax))|0);
I[V(esp+0x2c)>>2]=esi;
esi=I[V(esp+0x48)>>2];
I[V(esp+0x18)>>2]=ebp;
t=((ecx>>0&255)&(ecx>>0&255));
eax=(eax&~255)|(((+(!t))&255)<<0);
I[V(esp+0x3c)>>2]=edi;
B[V(esp+0x13)]=0x1;
B[V(esp+0x30)]=(eax>>0&255);
case 0x10004e04:
eax=I[V(esp+0x58)>>2];
ecx=I[V(esp+0x4c)>>2];
edi=(esi+eax);
eax=I[V(esp+0x54)>>2];
ebp=(ebx+ecx);
ebx=(t=((ebx)+(0x20))|0);
esi=(t=((esi)+(0x10))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x44)>>2]=edi;
I[V(esp+0x48)>>2]=esi;
I[V(esp+0x54)>>2]=eax;
if(t){pc=0x10004b30;continue;}
esi=I[V(esp+0x1c)>>2];
case 0x10004e33:
t=(esi&esi);
I[V(edx+0x130)>>2]=esi;
if(t){pc=0x10004e4a;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x22c))|0);
esp+=4;return;
case 0x10004e4a:
eax=(eax&~255)|(((B[V(esp+0x13)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x10004e9d;continue;}
eax=I[V(esp+0x1c)>>2];
esi=(esp+0xfc);
ecx=eax;
edi=(edx+0x1bc);
ecx=(t=((ecx)<<(0x5))|0);
ebx=ecx;
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=ebx;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=I[V(edx+0x148)>>2];
t=(ecx&ecx);
if(!t){pc=0x10004e9d;continue;}
ecx=eax;
edi=(edx+0x324);
ecx=(t=((ecx)<<(0x4))|0);
edx=ecx;
esi=(esp+0x5c);
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=edx;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x10004e9d:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(eax&~255)|(((0x1)&255)<<0);
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x22c))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10015220(){let pc=268522016,t=0,tmp=0; for(;;)switch(pc){
case 0x10015220:
I[V(esp-=4)>>2]=ebp;
ebp=esp;
esp=(t=((esp)-(0x14))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
I[V(ebp-0x14)>>2]=ecx;
eax=I[V(ebp-0x14)>>2];
ecx=I[V(eax+0x4ac)>>2];
ecx=(t=((ecx)&(0x1000000))|0);
t=(ecx&ecx);
if(!t){pc=0x10015260;continue;}
edx=I[V(ebp+0xc)>>2];
I[V(esp-=4)>>2]=edx;
eax=I[V(ebp-0x14)>>2];
eax=(t=((eax)+(0x3ec))|0);
I[V(esp-=4)>>2]=eax;
ecx=I[V(ebp+0x8)>>2];
I[V(esp-=4)>>2]=ecx;
edx=I[V(ebp-0x14)>>2];
eax=I[V(edx+0x128)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=268522078; f10001a60();
if(true){pc=0x10015280;continue;}
case 0x10015260:
ecx=I[V(ebp+0xc)>>2];
ecx=(t=((ecx)<<(0x5))|0);
esi=I[V(ebp+0x8)>>2];
edi=I[V(ebp-0x14)>>2];
edi=(t=((edi)+(0x3ec))|0);
edx=ecx;
ecx=(t=((ecx)>>>(0x2))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=edx;
ecx=(t=((ecx)&(0x3))|0);
tmp=ecx*1;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x10015280:
I[V(ebp-0x4)>>2]=0x0;
if(true){pc=0x10015292;continue;}
case 0x10015289:
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)+(0x1))|0);
I[V(ebp-0x4)>>2]=eax;
case 0x10015292:
ecx=I[V(ebp-0x4)>>2];
t=(ecx)-(I[V(ebp+0xc)>>2]);
if(t>=0){pc=0x1001550a;continue;}
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x5))|0);
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)<<(0x4))|0);
ecx=I[V(ebp-0x14)>>2];
esi=I[V(ebp-0x14)>>2];
edx=I[V(esi+edx+0x3ec)>>2];
I[V(ecx+eax+0x46c)>>2]=edx;
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)<<(0x5))|0);
ecx=I[V(ebp-0x4)>>2];
ecx=(t=((ecx)<<(0x4))|0);
edx=I[V(ebp-0x14)>>2];
esi=I[V(ebp-0x14)>>2];
eax=I[V(esi+eax+0x3f0)>>2];
I[V(edx+ecx+0x470)>>2]=eax;
ecx=I[V(ebp-0x4)>>2];
ecx=(t=((ecx)<<(0x5))|0);
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x4))|0);
eax=I[V(ebp-0x14)>>2];
esi=I[V(ebp-0x14)>>2];
ecx=I[V(esi+ecx+0x3f4)>>2];
I[V(eax+edx+0x474)>>2]=ecx;
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x4))|0);
eax=I[V(ebp-0x14)>>2];
I[V(eax+edx+0x478)>>2]=0x0;
ecx=I[V(ebp-0x4)>>2];
ecx=(t=((ecx)<<(0x5))|0);
edx=I[V(ebp-0x14)>>2];
eax=I[V(edx+0x128)>>2];
edx=I[V(ebp-0x14)>>2];
fp[top+1]=F[V(edx+ecx+0x3ec)>>2];top++;
fp[top]=fp[top]-F[V(eax+0x30)>>2];
F[V(ebp-0x10)>>2]=fp[top];top--;
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)<<(0x5))|0);
ecx=I[V(ebp-0x14)>>2];
edx=I[V(ecx+0x128)>>2];
ecx=I[V(ebp-0x14)>>2];
fp[top+1]=F[V(ecx+eax+0x3f0)>>2];top++;
fp[top]=fp[top]-F[V(edx+0x34)>>2];
F[V(ebp-0x8)>>2]=fp[top];top--;
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x5))|0);
eax=I[V(ebp-0x14)>>2];
ecx=I[V(eax+0x128)>>2];
eax=I[V(ebp-0x14)>>2];
fp[top+1]=F[V(eax+edx+0x3f4)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x38)>>2];
F[V(ebp-0xc)>>2]=fp[top];top--;
ecx=I[V(ebp-0x14)>>2];
edx=I[V(ecx+0x128)>>2];
fp[top+1]=F[V(ebp-0x10)>>2];top++;
fp[top]=fp[top]*F[V(edx+0xac)>>2];
eax=I[V(ebp-0x14)>>2];
ecx=I[V(eax+0x128)>>2];
fp[top+1]=F[V(ebp-0x8)>>2];top++;
fp[top]=fp[top]*F[V(ecx+0xb0)>>2];
fp[top-1]=fp[top-1]+fp[top-0];top--;
edx=I[V(ebp-0x14)>>2];
eax=I[V(edx+0x128)>>2];
fp[top+1]=F[V(ebp-0xc)>>2];top++;
fp[top]=fp[top]*F[V(eax+0xb4)>>2];
fp[top-1]=fp[top-1]+fp[top-0];top--;
ecx=I[V(ebp-0x4)>>2];
ecx=(t=((ecx)<<(0x5))|0);
edx=I[V(ebp-0x14)>>2];
F[V(edx+ecx+0x1bc)>>2]=fp[top];top--;
eax=I[V(ebp-0x14)>>2];
ecx=I[V(eax+0x128)>>2];
fp[top+1]=F[V(ebp-0x10)>>2];top++;
fp[top]=fp[top]*F[V(ecx+0xc4)>>2];
edx=I[V(ebp-0x14)>>2];
eax=I[V(edx+0x128)>>2];
fp[top+1]=F[V(ebp-0x8)>>2];top++;
fp[top]=fp[top]*F[V(eax+0xc8)>>2];
fp[top-1]=fp[top-1]+fp[top-0];top--;
ecx=I[V(ebp-0x14)>>2];
edx=I[V(ecx+0x128)>>2];
fp[top+1]=F[V(ebp-0xc)>>2];top++;
fp[top]=fp[top]*F[V(edx+0xcc)>>2];
fp[top-1]=fp[top-1]+fp[top-0];top--;
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)<<(0x5))|0);
ecx=I[V(ebp-0x14)>>2];
F[V(ecx+eax+0x1c0)>>2]=fp[top];top--;
edx=I[V(ebp-0x14)>>2];
eax=I[V(edx+0x128)>>2];
fp[top+1]=F[V(ebp-0x10)>>2];top++;
fp[top]=fp[top]*F[V(eax+0xb8)>>2];
ecx=I[V(ebp-0x14)>>2];
edx=I[V(ecx+0x128)>>2];
fp[top+1]=F[V(ebp-0x8)>>2];top++;
fp[top]=fp[top]*F[V(edx+0xbc)>>2];
fp[top-1]=fp[top-1]+fp[top-0];top--;
eax=I[V(ebp-0x14)>>2];
ecx=I[V(eax+0x128)>>2];
fp[top+1]=F[V(ebp-0xc)>>2];top++;
fp[top]=fp[top]*F[V(ecx+0xc0)>>2];
fp[top-1]=fp[top-1]+fp[top-0];top--;
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x5))|0);
eax=I[V(ebp-0x14)>>2];
F[V(eax+edx+0x1c4)>>2]=fp[top];top--;
ecx=I[V(ebp-0x4)>>2];
ecx=(t=((ecx)<<(0x5))|0);
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x5))|0);
eax=I[V(ebp-0x14)>>2];
esi=I[V(ebp+0x8)>>2];
ecx=I[V(esi+ecx+0x14)>>2];
I[V(eax+edx+0x1d0)>>2]=ecx;
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x5))|0);
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)<<(0x5))|0);
ecx=I[V(ebp-0x14)>>2];
esi=I[V(ebp+0x8)>>2];
edx=I[V(esi+edx+0x18)>>2];
I[V(ecx+eax+0x1d4)>>2]=edx;
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)<<(0x5))|0);
ecx=I[V(ebp-0x4)>>2];
ecx=(t=((ecx)<<(0x5))|0);
edx=I[V(ebp-0x14)>>2];
esi=I[V(ebp+0x8)>>2];
eax=I[V(esi+eax+0x1c)>>2];
I[V(edx+ecx+0x1d8)>>2]=eax;
ecx=I[V(ebp-0x4)>>2];
ecx=(t=((ecx)<<(0x5))|0);
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x5))|0);
eax=I[V(ebp-0x14)>>2];
esi=I[V(ebp+0x8)>>2];
ecx=I[V(esi+ecx+0xc)>>2];
I[V(eax+edx+0x1c8)>>2]=ecx;
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x5))|0);
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)<<(0x5))|0);
ecx=I[V(ebp-0x14)>>2];
esi=I[V(ebp+0x8)>>2];
edx=I[V(esi+edx+0x10)>>2];
I[V(ecx+eax+0x1cc)>>2]=edx;
eax=I[V(ebp-0x4)>>2];
eax=(t=((eax)<<(0x5))|0);
ecx=I[V(ebp-0x14)>>2];
esi=(ecx+eax+0x1bc);
edx=I[V(ebp-0x4)>>2];
edx=(t=((edx)<<(0x5))|0);
eax=I[V(ebp-0x14)>>2];
edi=(eax+edx+0x3ec);
ecx=0x8;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
if(true){pc=0x10015289;continue;}
case 0x1001550a:
ecx=I[V(ebp-0x14)>>2];
edx=I[V(ebp+0xc)>>2];
I[V(ecx+0x130)>>2]=edx;
eax=I[V(ebp-0x14)>>2];
ecx=I[V(ebp+0xc)>>2];
I[V(eax+0x138)>>2]=ecx;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
esp=ebp;
ebp=I[V(esp)>>2];esp+=4;
esp+=12;return;
default:throw Error("unreachable");}}
function f10006420(){let pc=268461088,t=0,tmp=0; for(;;)switch(pc){
case 0x10006420:
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
esi=ecx;
ebx=(t=((ebx)^(ebx))|0);
ebp=(t=((ebp)^(ebp))|0);
t=(I[V(esi+0x1a8)>>2])-(ebx);
if(t<=0){pc=0x100065be;continue;}
I[V(esp-=4)>>2]=edi;
edi=(esi+0x4f0);
case 0x1000643c:
eax=I[V(edi+0x14)>>2];
I[V(esi+0x158)>>2]=eax;
ecx=I[V(edi)>>2];
I[V(esi+0x17c)>>2]=ecx;
edx=I[V(edi+0x4)>>2];
I[V(esi+0x180)>>2]=edx;
eax=I[V(edi+0x10)>>2];
I[V(esi+0x184)>>2]=eax;
eax=I[V(esi+0x4ac)>>2];
eax=(t=((eax)&(0x32))|0);
if(!t){pc=0x100064c6;continue;}
t=(eax)-(0x20);
I[V(esi+0x1a4)>>2]=ebx;
if(t){pc=0x10006488;continue;}
ecx=edx;
edx=I[V(esi+0x17c)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
ecx=esi;
I[V(esp-=4)>>2]=268461190; f10007ea0();
if(true){pc=0x100064b9;continue;}
case 0x10006488:
t=(eax)-(0x2);
if(t){pc=0x100064a4;continue;}
eax=I[V(esi+0x180)>>2];
ecx=I[V(esi+0x17c)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
ecx=esi;
I[V(esp-=4)>>2]=268461218; f100079e0();
if(true){pc=0x100064b9;continue;}
case 0x100064a4:
edx=I[V(esi+0x180)>>2];
eax=I[V(esi+0x17c)>>2];
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
ecx=esi;
I[V(esp-=4)>>2]=268461241; f10008290();
case 0x100064b9:
t=((eax>>0&255))-((ebx>>0&255));
if(t){pc=0x100064e8;continue;}
I[V(esp-=4)>>2]=0x2b;
I[V(esp-=4)>>2]=268461252; f10009690();
if(true){pc=0x100064e8;continue;}
case 0x100064c6:
ecx=I[V(esi+0x17c)>>2];
edx=I[V(esi+0x180)>>2];
I[V(esi+0x1a4)>>2]=0x1;
I[V(esi+0x5508)>>2]=ecx;
I[V(esi+0x550c)>>2]=edx;
case 0x100064e8:
t=(I[V(esi+0x1a4)>>2])-(ebx);
if(!t){pc=0x100065ab;continue;}
eax=I[V(esi+0x128)>>2];
t=(I[V(eax+0x58)>>2])-(ebx);
if(!t){pc=0x10006535;continue;}
fp[top+1]=F[V(edi+0xc)>>2];top++;
fp[top]=fp[top]-F[V(edi+0x8)>>2];
fp[top]=fp[top]*F[V(edi+0x1c)>>2];
eax=round(fp[top--]);
t=(eax)-(ebx);
I[V(esi+0x190)>>2]=eax;
if(t>=0){pc=0x1000651e;continue;}
eax=(t=((eax)+(1))|0);
I[V(esi+0x190)>>2]=eax;
case 0x1000651e:
fp[top+1]=F[V(edi+0xc)>>2];top++;
fp[top]=fp[top]-F[V(edi+0x8)>>2];
fp[top]=fp[top]*F[V(edi+0x18)>>2];
fp[top]=fp[top]+F[V(edi+0x8)>>2];
eax=round(fp[top--]);
I[V(esi+0x18c)>>2]=eax;
case 0x10006535:
t=(I[V(esi+0x144)>>2])-(ebx);
if(t){pc=0x10006546;continue;}
ecx=esi;
I[V(esp-=4)>>2]=268461380; f10006f80();
if(true){pc=0x100065ab;continue;}
case 0x10006546:
t=(I[V(esi+0x140)>>2])-(ebx);
if(!t){pc=0x1000655b;continue;}
ecx=esi;
I[V(esi+0x140)>>2]=ebx;
I[V(esp-=4)>>2]=268461403; f10007040();
case 0x1000655b:
fp[top+1]=I[V(esi+0x158)>>2];top++;
fp[top+1]=F[V(esi+0x168)>>2];top++;
fp[top+1]=F[V(esi+0x164)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(esi+0x16c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(esi+0x170)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esi+0x174)>>2]=fp[top];top--;
eax=I[V(esi+0x134)>>2];
ecx=esi;
F[V(esi+0x178)>>2]=fp[top];top--;
t=(eax)-(ebx);
top--;
if(!t){pc=0x100065a6;continue;}
I[V(esp-=4)>>2]=268461476; f10007130();
if(true){pc=0x100065ab;continue;}
case 0x100065a6:
I[V(esp-=4)>>2]=268461483; f100074a0();
case 0x100065ab:
eax=I[V(esi+0x1a8)>>2];
ebp=(t=((ebp)+(1))|0);
edi=(t=((edi)+(0x20))|0);
t=(ebp)-(eax);
if(t<0){pc=0x1000643c;continue;}
edi=I[V(esp)>>2];esp+=4;
case 0x100065be:
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f100074a0(){let pc=268465312,t=0,tmp=0; for(;;)switch(pc){
case 0x100074a0:
I[V(esp-=4)>>2]=ebp;
ebp=esp;
esp=(t=((esp)-(0x44))|0);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
esi=ecx;
I[V(ebp-0x38)>>2]=0x0;
I[V(ebp-0x28)>>2]=0x0;
I[V(ebp-0x30)>>2]=-2147483648;
I[V(ebp-0x2c)>>2]=-1;
W[V(ebp-0x20)>>1]=cw;
eax=I[V(ebp-0x20)>>2];
ecx=eax;
eax=(eax&~65280)|((((t=(((eax>>8&255))&(-0x4))|0))&255)<<8);
I[V(ebp-0x20)>>2]=eax;
cw=W[V(ebp-0x20)>>1];
eax=I[V(esi+0x1a4)>>2];
I[V(ebp-0x44)>>2]=ecx;
t=(eax&eax);
I[V(ebp-0x20)>>2]=0x0;
I[V(ebp-0x40)>>2]=eax;
if(t<=0){pc=0x10007953;continue;}
fp[top+1]=F[V(ebp-0x38)>>2];top++;
ecx=(esi+0x5508);
I[V(ebp-0x1c)>>2]=ecx;
if(true){pc=0x10007504;continue;}
case 0x10007501:
ecx=I[V(ebp-0x1c)>>2];
case 0x10007504:
edx=I[V(ecx+0x4)>>2];
eax=I[V(ecx)>>2];
ebx=I[V(esi+0x194)>>2];
edx=(t=((edx)+(1))|0);
ecx=edx;
I[V(ebp-0x8)>>2]=eax;
ecx=(t=((ecx)-(eax))|0);
I[V(ebp-0x14)>>2]=edx;
t=(ecx)-(ebx);
I[V(ebp-0x10)>>2]=ecx;
if(t<=0){pc=0x10007563;continue;}
edi=I[V(esi+0x1a4)>>2];
edx=(edi+0x1);
I[V(esi+0x1a4)>>2]=edx;
edx=(ebx+ebx);
t=(ecx)-(edx);
if(t<=0){pc=0x1000753b;continue;}
ecx=ebx;
if(true){pc=0x1000753d;continue;}
case 0x1000753b:
ecx=(t=((ecx)>>(1))|0);
case 0x1000753d:
I[V(ebp-0x10)>>2]=ecx;
edx=(ecx+eax);
ecx=edi;
I[V(ebp-0x14)>>2]=edx;
ecx=(t=((ecx)<<(0x6))|0);
ecx=(t=((ecx)+(esi))|0);
ebx=(edx-0x1);
I[V(ecx+0x5508)>>2]=eax;
I[V(ecx+0x550c)>>2]=ebx;
ecx=I[V(ebp-0x1c)>>2];
I[V(ecx)>>2]=edx;
if(true){pc=0x10007575;continue;}
case 0x10007563:
edi=I[V(ebp-0x20)>>2];
ecx=I[V(ebp-0x1c)>>2];
ebx=edi;
ebx=(t=((ebx)+(1))|0);
ecx=(t=((ecx)+(0x40))|0);
I[V(ebp-0x20)>>2]=ebx;
I[V(ebp-0x1c)>>2]=ecx;
case 0x10007575:
ebx=I[V(esi+0x17c)>>2];
ecx=(edx+eax);
ecx=(t=((ecx)>>(1))|0);
I[V(ebp-0x3c)>>2]=ecx;
ecx=(t=((ecx)-(ebx))|0);
I[V(ebp-0x38)>>2]=ecx;
ecx=I[V(esi+0x19c)>>2];
fp[top+1]=I[V(ebp-0x38)>>2];top++;
ebx=I[V(esi+0x1a0)>>2];
I[V(esi+0x198)>>2]=ecx;
edi=(t=((edi)<<(0x6))|0);
fp[top]=Math.fround(fp[top]*F[V(esi+0x154)>>2]);
t=(ecx)-(ebx);
edi=(edi+esi+0x54f0);
fp[top]=Math.fround(fp[top]+F[V(esi+0x184)>>2]);
F[V(ebp-0x34)>>2]=fp[top];top--;
if(t>=0){pc=0x100075e3;continue;}
case 0x100075ba:
ecx=I[V(esi+0x198)>>2];
ebx=I[V(ebp-0x34)>>2];
ecx=(t=((ecx)<<(0x5))|0);
t=(ebx)-(I[V(ecx+esi+0x18)>>2]);
if(t<=0){pc=0x100075e3;continue;}
ecx=I[V(esi+0x198)>>2];
ebx=I[V(esi+0x1a0)>>2];
ecx=(t=((ecx)+(1))|0);
t=(ecx)-(ebx);
I[V(esi+0x198)>>2]=ecx;
if(t<0){pc=0x100075ba;continue;}
case 0x100075e3:
ebx=I[V(esi+0x198)>>2];
ecx=ebx;
ecx=(t=((ecx)<<(0x5))|0);
ecx=(t=((ecx)+(esi))|0);
I[V(ebp-0x24)>>2]=ecx;
ecx=(t=((ecx)+(0x8))|0);
I[V(edi+0x20)>>2]=ecx;
ecx=I[V(ebp-0x30)>>2];
t=(ecx)-(eax);
if(t){pc=0x10007610;continue;}
t=(I[V(ebp-0x2c)>>2])-(ebx);
if(t){pc=0x10007610;continue;}
ecx=I[V(ebp-0x28)>>2];
F[V(ebp-0x8)>>2]=fp[top];top--;
I[V(ebp-0xc)>>2]=ecx;
if(true){pc=0x10007675;continue;}
case 0x10007610:
edx=I[V(esi+0x128)>>2];
ecx=eax;
top--;
fp[top+1]=F[V(edx+0x9c)>>2];top++;
edx=I[V(esi+0x17c)>>2];
I[V(ebp-0x2c)>>2]=ebx;
fp[top]=Math.fround(fp[top]-F[V(esi+0x184)>>2]);
ecx=(t=((ecx)-(edx))|0);
edx=I[V(ebp-0x24)>>2];
I[V(ebp-0x38)>>2]=ecx;
fp[top+1]=I[V(ebp-0x38)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(esi+0x154)>>2]);
fp[top-1]=Math.fround(fp[top-1]-fp[top-0]);top--;
fp[top]=Math.fround(F[V(edx+0x24)>>2]/fp[top]);
edx=I[V(ebp-0x14)>>2];
fp[top+1]=I[V(ebp-0x8)>>2];top++;
fp[top+1]=F[V(esi+0x15c)>>2];top++;
fp[top-0]=Math.fround(fp[top-0]*fp[top-1]);
fp[top]=Math.fround(fp[top]+F[V(esi+0x174)>>2]);
fp[top-0]=Math.fround(fp[top-0]*fp[top-2]);
F[V(ebp-0x8)>>2]=fp[top];top--;
fp[top+1]=F[V(esi+0x160)>>2];top++;
fp[top-0]=Math.fround(fp[top-0]*fp[top-1]);
fp[top]=Math.fround(fp[top]+F[V(esi+0x178)>>2]);
fp[top-0]=Math.fround(fp[top-0]*fp[top-2]);
F[V(ebp-0xc)>>2]=fp[top];top--;
top--;
top--;
case 0x10007675:
ecx=I[V(esi+0x128)>>2];
fp[top+1]=F[V(ecx+0x9c)>>2];top++;
ecx=I[V(esi+0x17c)>>2];
fp[top]=Math.fround(fp[top]-F[V(esi+0x184)>>2]);
edx=(t=((edx)-(ecx))|0);
ecx=I[V(ebp-0x24)>>2];
I[V(ebp-0x38)>>2]=edx;
edx=I[V(esi+0x158)>>2];
fp[top+1]=I[V(ebp-0x38)>>2];top++;
edx=(t=((edx)<<(0x4))|0);
fp[top]=Math.fround(fp[top]*F[V(esi+0x154)>>2]);
fp[top-1]=Math.fround(fp[top-1]-fp[top-0]);top--;
fp[top]=Math.fround(F[V(ecx+0x24)>>2]/fp[top]);
ecx=I[V(esi+0x128)>>2];
edx=I[V(edx+ecx+0x138)>>2];
edx=(t=((edx)+(eax))|0);
I[V(edi+0x28)>>2]=edx;
edx=I[V(ecx+0x58)>>2];
t=(edx&edx);
if(!t){pc=0x100076f0;continue;}
edx=I[V(edx+0x48)>>2];
I[V(edi+0x24)>>2]=edx;
edx=(edx&~255)|(((B[V(ecx+0x92)])&255)<<0);
t=((edx>>0&255)&(edx>>0&255));
if(t){pc=0x100076f0;continue;}
eax=(t=((eax)-(I[V(esi+0x17c)>>2]))|0);
edx=I[V(esi+0x190)>>2];
I[V(edi+0x38)>>2]=edx;
eax=Math.imul(eax,edx);
eax=(t=((eax)+(I[V(esi+0x18c)>>2]))|0);
I[V(edi+0x34)>>2]=eax;
case 0x100076f0:
eax=I[V(ebp-0x10)>>2];
edx=I[V(0x100291b8)>>2];
t=(eax)-(0x8);
I[V(edi+0x30)>>2]=eax;
fp[top+1]=F[V(edx+4*eax+0x4)>>2];top++;
edx=I[V(ebp-0x14)>>2];
F[V(ebp-0x4)>>2]=fp[top];top--;
fp[top+1]=I[V(ebp-0x14)>>2];top++;
fp[top+1]=F[V(esi+0x15c)>>2];top++;
I[V(ebp-0x30)>>2]=edx;
fp[top-0]=Math.fround(fp[top-0]*fp[top-1]);
fp[top]=Math.fround(fp[top]+F[V(esi+0x174)>>2]);
fp[top-0]=Math.fround(fp[top-0]*fp[top-2]);
F[V(ebp-0x10)>>2]=fp[top];top--;
fp[top+1]=F[V(esi+0x160)>>2];top++;
fp[top-0]=Math.fround(fp[top-0]*fp[top-1]);
fp[top]=Math.fround(fp[top]+F[V(esi+0x178)>>2]);
fp[top-0]=Math.fround(fp[top-0]*fp[top-2]);
F[V(ebp-0x14)>>2]=fp[top];top--;
top--;
top--;
if(t>=0){pc=0x10007771;continue;}
fp[top+1]=F[V(ebp-0x10)>>2];top++;
fp[top+1]=F[V(ebp-0x10)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(ebp-0x8)>>2]);
eax=I[V(ebp-0x14)>>2];
I[V(ebp-0x18)>>2]=0x0;
I[V(ebp-0x28)>>2]=eax;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x4)>>2]);
F[V(ebp-0x38)>>2]=fp[top];top--;
fp[top+1]=F[V(ebp-0x14)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(ebp-0xc)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x4)>>2]);
F[V(ebp-0x14)>>2]=fp[top];top--;
fp[top+1]=F[V(0x100230bc)>>2];top++;
fp[top+1]=F[V(ebp-0x38)>>2];top++;
if(true){pc=0x10007811;continue;}
case 0x10007771:
fp[top+1]=F[V(ecx+0x9c)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(ebp-0x34)>>2]);
ecx=I[V(ebp-0x24)>>2];
edx=I[V(ebp-0x14)>>2];
I[V(ebp-0x28)>>2]=edx;
fp[top]=Math.fround(F[V(ecx+0x24)>>2]/fp[top]);
F[V(ebp-0x18)>>2]=fp[top];top--;
fp[top+1]=F[V(ebp-0x10)>>2];top++;
fp[top+1]=I[V(ebp-0x3c)>>2];top++;
F[V(ebp-0x34)>>2]=fp[top];top--;
fp[top+1]=F[V(esi+0x15c)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x34)>>2]);
fp[top]=Math.fround(fp[top]+F[V(esi+0x174)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x18)>>2]);
F[V(ebp-0x24)>>2]=fp[top];top--;
fp[top+1]=F[V(ebp-0x4)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x4)>>2]);
fp[top]=Math.fround(fp[top]*F[V(0x100230f4)>>2]);
F[V(ebp-0x38)>>2]=fp[top];top--;
fp[top+1]=F[V(ebp-0x8)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(ebp-0x24)>>2]);
fp[top]=Math.fround(fp[top]-F[V(ebp-0x24)>>2]);
fp[top]=Math.fround(fp[top]+F[V(ebp-0x10)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x38)>>2]);
fp[top+1]=F[V(ebp-0x24)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(ebp-0x8)>>2]);
fp[top]=Math.fround(fp[top]*F[V(0x100230f8)>>2]);
fp[top]=Math.fround(F[V(ebp-0x8)>>2]-fp[top]);
fp[top]=Math.fround(fp[top]-F[V(ebp-0x10)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x4)>>2]);
fp[top+1]=F[V(esi+0x160)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x34)>>2]);
fp[top]=Math.fround(fp[top]+F[V(esi+0x178)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x18)>>2]);
fp[top+1]=F[V(ebp-0xc)>>2];top++;
fp[top-0]=Math.fround(fp[top-0]-fp[top-1]);
fp[top-0]=Math.fround(fp[top-0]-fp[top-1]);
fp[top]=Math.fround(fp[top]+F[V(ebp-0x14)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x38)>>2]);
F[V(ebp-0x18)>>2]=fp[top];top--;
fp[top]=Math.fround(fp[top]-F[V(ebp-0xc)>>2]);
fp[top]=Math.fround(fp[top]*F[V(0x100230f8)>>2]);
fp[top]=Math.fround(F[V(ebp-0xc)>>2]-fp[top]);
fp[top]=Math.fround(fp[top]-F[V(ebp-0x14)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x4)>>2]);
F[V(ebp-0x14)>>2]=fp[top];top--;
case 0x10007811:
fp[top+1]=F[V(ebp-0x8)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(4*ebx+0x10023010)>>2]);
fp[top]=Math.fround(fp[top]+F[V(esi+0x4b4)>>2]);
eax=round(fp[top--]);
ecx=I[V(esi+0x19c)>>2];
I[V(ebp-0x38)>>2]=eax;
eax=ebx;
eax=(t=((eax)-(ecx))|0);
fp[top+1]=F[V(4*eax+0x10023060)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(esi+0x4b8)>>2]);
fp[top]=Math.fround(fp[top]+F[V(ebp-0xc)>>2]);
eax=round(fp[top--]);
I[V(ebp-0x24)>>2]=eax;
eax=(eax&~255)|(((B[V(0x100291a4)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x100078b6;continue;}
fp[top+1]=fp[top-1];top++;
fp[top]=Math.fround(fp[top]*F[V(0x1002306c)>>2]);
ecx=I[V(ebp-0x38)>>2];
I[V(edi)>>2]=ecx;
fp[top-0]=Math.fround(fp[top-0]+fp[top-1]);
fp[top]=Math.fround(fp[top]*F[V(4*ebx+0x10023010)>>2]);
eax=round(fp[top--]);
top--;
fp[top+1]=F[V(ebp-0x18)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(0x1002306c)>>2]);
edx=I[V(ebp-0x24)>>2];
I[V(edi+0x8)>>2]=eax;
I[V(edi+0x4)>>2]=edx;
fp[top]=Math.fround(fp[top]+F[V(ebp-0x14)>>2]);
eax=round(fp[top--]);
fp[top]=Math.fround(fp[top]*F[V(0x10023068)>>2]);
I[V(edi+0xc)>>2]=eax;
fp[top]=Math.fround(fp[top]*F[V(4*ebx+0x10023010)>>2]);
eax=round(fp[top--]);
fp[top+1]=F[V(ebp-0x18)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(0x10023068)>>2]);
I[V(edi+0x10)>>2]=eax;
eax=round(fp[top--]);
if(true){pc=0x10007942;continue;}
case 0x100078b6:
eax=I[V(ebp-0x38)>>2];
ecx=(t=((ecx)^(ecx))|0);
fp[top+1]=fp[top-1];top++;
fp[top]=Math.fround(fp[top]*F[V(0x10023004)>>2]);
ecx=(ecx&~255)|(((B[V(ebp-0x22)])&255)<<0);
eax=(t=((eax)<<(0x8))|0);
fp[top-0]=Math.fround(fp[top-0]+fp[top-1]);
ecx=(t=((ecx)|(eax))|0);
I[V(edi)>>2]=ecx;
fp[top]=Math.fround(fp[top]*F[V(4*ebx+0x10023010)>>2]);
eax=round(fp[top--]);
top--;
fp[top+1]=F[V(ebp-0x18)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(0x10023004)>>2]);
I[V(ebp-0x3c)>>2]=eax;
eax=I[V(ebp-0x24)>>2];
eax=(t=((eax)<<(0x10))|0);
fp[top]=Math.fround(fp[top]+F[V(ebp-0x14)>>2]);
I[V(edi+0x4)>>2]=eax;
I[V(edi+0x2c)>>2]=ebx;
eax=round(fp[top--]);
fp[top]=Math.fround(fp[top]*F[V(4*ebx+0x10023010)>>2]);
I[V(ebp-0x38)>>2]=eax;
eax=I[V(ebp-0x3c)>>2];
edx=(t=((edx)^(edx))|0);
edx=(edx&~255)|(((B[V(ebp-0x36)])&255)<<0);
eax=(t=((eax)<<(0x8))|0);
edx=(t=((edx)|(eax))|0);
I[V(edi+0x8)>>2]=edx;
eax=round(fp[top--]);
fp[top+1]=F[V(ebp-0x18)>>2];top++;
ebx=eax;
eax=I[V(ebp-0x38)>>2];
eax=(t=((eax)<<(0x10))|0);
I[V(edi+0xc)>>2]=eax;
eax=round(fp[top--]);
I[V(ebp-0x3c)>>2]=eax;
ecx=(t=((ecx)^(ecx))|0);
ecx=(ecx&~255)|(((B[V(ebp-0x3a)])&255)<<0);
ebx=(t=((ebx)<<(0x8))|0);
ecx=(t=((ecx)|(ebx))|0);
I[V(edi+0x10)>>2]=ecx;
eax=(t=((eax)<<(0x10))|0);
case 0x10007942:
edx=I[V(ebp-0x40)>>2];
I[V(edi+0x14)>>2]=eax;
t=(I[V(ebp-0x20)>>2])-(edx);
if(t<0){pc=0x10007501;continue;}
top--;
case 0x10007953:
cw=W[V(ebp-0x44)>>1];
eax=(eax&~255)|(((B[V(0x100291a4)])&255)<<0);
t=((eax>>0&255)&(eax>>0&255));
if(!t){pc=0x100079a0;continue;}
eax=I[V(esi+0x1ac)>>2];
edi=(t=((edi)^(edi))|0);
ecx=I[V(4*eax+0x10029240)>>2];
eax=I[V(esi+0x1a4)>>2];
t=(eax&eax);
I[V(ebp-0x44)>>2]=ecx;
if(t<=0){pc=0x10007993;continue;}
ebx=(esi+0x54f0);
case 0x10007981:
I[V(esp-=4)>>2]=ebx;
blit(I[V(ebp-0x44)>>2],I[V(esp)>>2]);esp+=4;
eax=I[V(esi+0x1a4)>>2];
edi=(t=((edi)+(1))|0);
ebx=(t=((ebx)+(0x40))|0);
t=(edi)-(eax);
if(t<0){pc=0x10007981;continue;}
case 0x10007993:
blit(I[V(0x100291c4)>>2],I[V(esp)>>2]);esp+=4;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=ebp;
ebp=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x100079a0:
eax=I[V(esi+0x1a4)>>2];
ebx=(t=((ebx)^(ebx))|0);
t=(eax&eax);
if(t<=0){pc=0x100079d4;continue;}
edi=(esi+0x54f0);
case 0x100079b2:
edx=I[V(edi+0x2c)>>2];
eax=I[V(esi+0x1ac)>>2];
I[V(esp-=4)>>2]=edi;
ecx=(eax+8*edx);
blit(I[V(4*ecx+0x10029260)>>2],I[V(esp)>>2]);esp+=4;
eax=I[V(esi+0x1a4)>>2];
ebx=(t=((ebx)+(1))|0);
edi=(t=((edi)+(0x40))|0);
t=(ebx)-(eax);
if(t<0){pc=0x100079b2;continue;}
case 0x100079d4:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=ebp;
ebp=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f10007130(){let pc=268464432,t=0,tmp=0; for(;;)switch(pc){
case 0x10007130:
esp=(t=((esp)-(0x1c))|0);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
esi=ecx;
I[V(esp-=4)>>2]=edi;
eax=I[V(esi+0x184)>>2];
ecx=I[V(esi+0x1a0)>>2];
I[V(esp+0x18)>>2]=eax;
eax=I[V(esi+0x19c)>>2];
t=(eax)-(ecx);
I[V(esi+0x198)>>2]=eax;
if(t>=0){pc=0x10007179;continue;}
edx=I[V(esp+0x18)>>2];
case 0x1000715d:
eax=I[V(esi+0x198)>>2];
edi=eax;
edi=(t=((edi)<<(0x5))|0);
t=(edx)-(I[V(edi+esi+0x18)>>2]);
if(t<=0){pc=0x10007179;continue;}
eax=(t=((eax)+(1))|0);
t=(eax)-(ecx);
I[V(esi+0x198)>>2]=eax;
if(t<0){pc=0x1000715d;continue;}
case 0x10007179:
ebx=I[V(esi+0x198)>>2];
ebp=I[V(esi+0x128)>>2];
ecx=ebx;
fp[top+1]=F[V(ebp+0x9c)>>2];top++;
fp[top]=fp[top]-F[V(esi+0x184)>>2];
ecx=(t=((ecx)<<(0x5))|0);
eax=(ecx+esi);
fp[top]=F[V(eax+0x24)>>2]/fp[top];
I[V(esp+0x14)>>2]=eax;
F[V(esp+0x10)>>2]=fp[top];
fp[top]=fp[top]*F[V(esi+0x15c)>>2];
eax=round(fp[top--]);
fp[top+1]=F[V(esp+0x10)>>2];top++;
fp[top]=fp[top]*F[V(esi+0x160)>>2];
edi=eax;
ecx=ebx;
edi=(t=((edi)<<((ecx>>0&255)))|0);
I[V(esp+0x28)>>2]=edi;
eax=round(fp[top--]);
ecx=(ecx&~255)|(((B[V(0x100291a4)])&255)<<0);
I[V(esp+0x18)>>2]=eax;
t=((ecx>>0&255)&(ecx>>0&255));
if(!t){pc=0x10007336;continue;}
eax=I[V(esi+0x1a4)>>2];
t=(eax&eax);
if(t<=0){pc=0x100072f8;continue;}
edx=I[V(esi+0x158)>>2];
edi=(esi+0x550c);
edx=(t=((edx)<<(0x4))|0);
ecx=(edx+ebp+0x138);
edx=I[V(esp+0x14)>>2];
I[V(esp+0x1c)>>2]=ecx;
ecx=I[V(esi+0x19c)>>2];
ebp=I[V(ebp+0x58)>>2];
edx=(t=((edx)+(0x8))|0);
ebx=(t=((ebx)-(ecx))|0);
I[V(esp+0x24)>>2]=edx;
I[V(esp+0x14)>>2]=eax;
fp[top+1]=F[V(4*ebx+0x10023060)>>2];top++;
fp[top]=fp[top]*F[V(esi+0x4b8)>>2];
case 0x10007229:
ebx=I[V(edi-0x4)>>2];
eax=I[V(edi)>>2];
I[V(esp+0x20)>>2]=ebx;
edx=I[V(esp+0x1c)>>2];
fp[top+1]=I[V(esp+0x20)>>2];top++;
eax=(t=((eax)-(ebx))|0);
ecx=ebx;
eax=(t=((eax)+(1))|0);
fp[top+1]=fp[top-0];top++;
fp[top]=fp[top]*F[V(esi+0x15c)>>2];
I[V(edi+0x14)>>2]=eax;
eax=I[V(edx)>>2];
ecx=(t=((ecx)+(eax))|0);
eax=I[V(esi+0x198)>>2];
fp[top]=fp[top]+F[V(esi+0x174)>>2];
I[V(edi+0xc)>>2]=ecx;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
fp[top]=fp[top]*F[V(4*eax+0x10023010)>>2];
fp[top]=fp[top]+F[V(esi+0x4b4)>>2];
eax=round(fp[top--]);
fp[top]=fp[top]*F[V(esi+0x160)>>2];
ecx=I[V(esp+0x28)>>2];
edx=I[V(esp+0x18)>>2];
I[V(edi-0x1c)>>2]=eax;
eax=I[V(esp+0x24)>>2];
fp[top]=fp[top]+F[V(esi+0x178)>>2];
I[V(edi+0x4)>>2]=eax;
eax=(t=((eax)^(eax))|0);
I[V(edi-0x14)>>2]=ecx;
I[V(edi-0x10)>>2]=edx;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
I[V(edi-0x8)>>2]=eax;
I[V(edi-0xc)>>2]=eax;
fp[top-0]=fp[top-0]+fp[top-1];
eax=round(fp[top--]);
t=(ebp&ebp);
I[V(edi-0x18)>>2]=eax;
if(!t){pc=0x100072e4;continue;}
eax=I[V(ebp+0x48)>>2];
I[V(edi+0x8)>>2]=eax;
eax=I[V(esi+0x128)>>2];
ecx=(ecx&~255)|(((B[V(eax+0x92)])&255)<<0);
t=((ecx>>0&255)&(ecx>>0&255));
if(t){pc=0x100072e4;continue;}
ecx=I[V(esi+0x17c)>>2];
eax=I[V(esi+0x190)>>2];
ebx=(t=((ebx)-(ecx))|0);
I[V(edi+0x1c)>>2]=eax;
ebx=Math.imul(ebx,eax);
ebx=(t=((ebx)+(I[V(esi+0x18c)>>2]))|0);
I[V(edi+0x18)>>2]=ebx;
case 0x100072e4:
eax=I[V(esp+0x14)>>2];
edi=(t=((edi)+(0x40))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x14)>>2]=eax;
if(t){pc=0x10007229;continue;}
top--;
case 0x100072f8:
ecx=I[V(esi+0x1ac)>>2];
eax=I[V(esi+0x1a4)>>2];
edi=(t=((edi)^(edi))|0);
ebp=I[V(4*ecx+0x10029240)>>2];
t=(eax&eax);
if(t<=0){pc=0x10007328;continue;}
ebx=(esi+0x54f0);
case 0x10007317:
I[V(esp-=4)>>2]=ebx;
blit(ebp,I[V(esp)>>2]);esp+=4;
eax=I[V(esi+0x1a4)>>2];
edi=(t=((edi)+(1))|0);
ebx=(t=((ebx)+(0x40))|0);
t=(edi)-(eax);
if(t<0){pc=0x10007317;continue;}
case 0x10007328:
blit(I[V(0x100291c4)>>2],I[V(esp)>>2]);esp+=4;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=4;return;
case 0x10007336:
edx=I[V(esi+0x1ac)>>2];
I[V(esp+0x14)>>2]=0x0;
ecx=(edx+8*ebx);
edx=I[V(4*ecx+0x10029260)>>2];
ecx=I[V(esi+0x1a4)>>2];
t=(ecx&ecx);
I[V(esp+0x1c)>>2]=edx;
if(t<=0){pc=0x10007494;continue;}
eax=(t=((eax)<<(0x10))|0);
I[V(esp+0x24)>>2]=eax;
eax=(t=((eax)^(eax))|0);
eax=(eax&~255)|(((B[V(esp+0x1a)])&255)<<0);
edi=(t=((edi)<<(0x8))|0);
edi=(t=((edi)|(eax))|0);
I[V(esp+0x20)>>2]=edi;
edi=(esi+0x5514);
case 0x1000737c:
ecx=I[V(esi+0x128)>>2];
eax=I[V(edi-0xc)>>2];
I[V(esp+0x28)>>2]=eax;
edx=I[V(ecx+0x58)>>2];
t=(edx&edx);
if(!t){pc=0x100073be;continue;}
edx=I[V(edx+0x48)>>2];
I[V(edi)>>2]=edx;
edx=(edx&~255)|(((B[V(ecx+0x92)])&255)<<0);
t=((edx>>0&255)&(edx>>0&255));
if(t){pc=0x100073be;continue;}
ebp=I[V(esi+0x17c)>>2];
edx=I[V(esi+0x190)>>2];
ebx=eax;
I[V(edi+0x14)>>2]=edx;
ebx=(t=((ebx)-(ebp))|0);
ebx=Math.imul(ebx,edx);
ebx=(t=((ebx)+(I[V(esi+0x18c)>>2]))|0);
I[V(edi+0x10)>>2]=ebx;
case 0x100073be:
fp[top+1]=I[V(esp+0x28)>>2];top++;
edx=I[V(esi+0x158)>>2];
ebp=I[V(esi+0x198)>>2];
edx=(t=((edx)<<(0x4))|0);
fp[top+1]=fp[top-0];top++;
fp[top]=fp[top]*F[V(esi+0x15c)>>2];
ecx=I[V(edx+ecx+0x138)>>2];
edx=I[V(edi-0x8)>>2];
ecx=(t=((ecx)+(eax))|0);
edx=(t=((edx)-(eax))|0);
fp[top]=fp[top]+F[V(esi+0x174)>>2];
eax=ebp;
I[V(edi+0x4)>>2]=ecx;
eax=(t=((eax)<<(0x5))|0);
fp[top]=fp[top]*F[V(4*ebp+0x10023010)>>2];
edx=(t=((edx)+(1))|0);
ecx=(eax+esi+0x8);
I[V(edi+0xc)>>2]=edx;
I[V(edi-0x4)>>2]=ecx;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
fp[top]=fp[top]+F[V(esi+0x4b4)>>2];
eax=round(fp[top--]);
fp[top]=fp[top]*F[V(esi+0x160)>>2];
ebx=eax;
eax=(t=((eax)^(eax))|0);
I[V(edi-0x14)>>2]=eax;
I[V(edi-0x10)>>2]=eax;
eax=I[V(esp+0x20)>>2];
edx=I[V(esp+0x24)>>2];
fp[top]=fp[top]+F[V(esi+0x178)>>2];
I[V(edi-0x1c)>>2]=eax;
eax=I[V(esi+0x19c)>>2];
ebp=(t=((ebp)-(eax))|0);
I[V(edi-0x18)>>2]=edx;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
fp[top+1]=F[V(4*ebp+0x10023060)>>2];top++;
fp[top]=fp[top]*F[V(esi+0x4b8)>>2];
fp[top-1]=fp[top-1]+fp[top-0];top--;
eax=round(fp[top--]);
I[V(esp+0x28)>>2]=eax;
ecx=(t=((ecx)^(ecx))|0);
ecx=(ecx&~255)|(((B[V(esp+0x2a)])&255)<<0);
ebp=(edi-0x24);
ebx=(t=((ebx)<<(0x8))|0);
ecx=(t=((ecx)|(ebx))|0);
I[V(esp-=4)>>2]=ebp;
eax=(t=((eax)<<(0x10))|0);
I[V(ebp)>>2]=ecx;
I[V(edi-0x20)>>2]=eax;
blit(I[V(esp+0x20)>>2],I[V(esp)>>2]);esp+=4;
eax=I[V(esp+0x14)>>2];
ecx=I[V(esi+0x1a4)>>2];
eax=(t=((eax)+(1))|0);
edi=(t=((edi)+(0x40))|0);
t=(eax)-(ecx);
I[V(esp+0x14)>>2]=eax;
if(t<0){pc=0x1000737c;continue;}
case 0x10007494:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10005bf0(){let pc=268458992,t=0,tmp=0; for(;;)switch(pc){
case 0x10005bf0:
I[V(esp-=4)>>2]=ebp;
ebp=esp;
esp=(t=((esp)-(0x5c))|0);
fp[top+1]=F[V(0x100230e8)>>2];top++;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=esi;
F[V(ebp-0x1c)>>2]=fp[top];
esi=ecx;
I[V(esp-=4)>>2]=edi;
ecx=(t=((ecx)^(ecx))|0);
ebx=I[V(esi+0x130)>>2];
t=(ebx&ebx);
if(t<=0){pc=0x10006023;continue;}
edi=I[V(ebp-0x40)>>2];
edx=(esi+0x1c0);
case 0x10005c1d:
tmp=F[V(edx)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10005c2c;continue;}
top--;
fp[top+1]=F[V(edx)>>2];top++;
edi=ecx;
case 0x10005c2c:
ecx=(t=((ecx)+(1))|0);
edx=(t=((edx)+(0x20))|0);
t=(ecx)-(ebx);
if(t<0){pc=0x10005c1d;continue;}
F[V(ebp-0x1c)>>2]=fp[top];top--;
case 0x10005c37:
W[V(ebp-0x14)>>1]=cw;
eax=I[V(ebp-0x14)>>2];
ecx=eax;
eax=(eax&~65280)|((((t=(((eax>>8&255))&(-0x4))|0))&255)<<8);
I[V(ebp-0x14)>>2]=eax;
cw=W[V(ebp-0x14)>>1];
fp[top+1]=F[V(ebp-0x1c)>>2];top++;
I[V(ebp-0x24)>>2]=edi;
I[V(ebp-0x20)>>2]=edi;
edi=I[V(esi+0x130)>>2];
I[V(ebp-0x44)>>2]=ecx;
I[V(ebp-0x8)>>2]=edi;
eax=round(fp[top--]);
edx=eax;
eax=I[V(esi+0x128)>>2];
I[V(ebp-0x4)>>2]=edx;
ecx=I[V(eax+0x70)>>2];
t=(edx)-(ecx);
if(t>=0){pc=0x10005c77;continue;}
I[V(ebp-0x4)>>2]=ecx;
case 0x10005c77:
eax=(eax&~255)|(((B[V(eax+0x93)])&255)<<0);
ecx=0x1;
fp[top+1]=F[V(0x100230b8)>>2];top++;
t=((eax>>0&255)&(eax>>0&255));
I[V(ebp-0x40)>>2]=ecx;
if(!t){pc=0x10005caf;continue;}
top--;
fp[top+1]=F[V(0x100230c4)>>2];top++;
t=((eax>>0&255))-((ecx>>0&255));
eax=I[V(ebp-0x4)>>2];
I[V(ebp-0x40)>>2]=0x2;
if(t){pc=0x10005caa;continue;}
eax=(t=((eax)+(1))|0);
eax=(eax&~255)|((((t=(((eax>>0&255))&(-0x2))|0))&255)<<0);
if(true){pc=0x10005cac;continue;}
case 0x10005caa:
eax=(t=((eax)|(ecx))|0);
case 0x10005cac:
I[V(ebp-0x4)>>2]=eax;
case 0x10005caf:
ecx=I[V(ebp-0x4)>>2];
edx=I[V(esi+0x13c)>>2];
eax=(ecx-0x1);
ecx=(edx+edx-0x1);
I[V(ebp-0x10)>>2]=eax;
I[V(ebp-0xc)>>2]=eax;
eax=(t=((eax)^(eax))|0);
I[V(ebp-0x28)>>2]=ecx;
t=(edi&edi);
I[V(ebp-0x14)>>2]=eax;
if(t<=0){pc=0x10006008;continue;}
fp[top+1]=F[V(ebp-0x54)>>2];top++;
fp[top+1]=F[V(ebp-0x5c)>>2];top++;
fp[top+1]=F[V(ebp-0x4c)>>2];top++;
fp[top+1]=F[V(ebp-0x48)>>2];top++;
case 0x10005ce1:
edx=I[V(ebp-0x4)>>2];
eax=I[V(ebp-0xc)>>2];
t=(eax)-(edx);
if(t>0){pc=0x10005df1;continue;}
case 0x10005cef:
eax=I[V(ebp-0x8)>>2];
t=(eax&eax);
if(t<=0){pc=0x10005df1;continue;}
eax=I[V(ebp-0x28)>>2];
ecx=I[V(ebp-0x20)>>2];
top--;
top--;
edi=(eax+ecx);
top--;
t=(edi&edi);
top--;
if(t>=0){pc=0x10005d16;continue;}
edi=I[V(esi+0x130)>>2];
edi=(t=((edi)-(1))|0);
case 0x10005d16:
t=(edi)-(I[V(esi+0x130)>>2]);
if(t<0){pc=0x10005d20;continue;}
edi=(t=((edi)^(edi))|0);
case 0x10005d20:
edx=(edi+0xe);
ecx=(t=((ecx)+(0xe))|0);
edx=(t=((edx)<<(0x5))|0);
ecx=(t=((ecx)<<(0x5))|0);
fp[top+1]=F[V(edx+esi)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(ecx+esi)>>2]);
eax=(edx+esi);
ebx=(ecx+esi);
fp[top]=Math.fround(fp[top]-F[V(0x100230ec)>>2]);
fp[top-0]=Math.fround(fp[top-1]/fp[top-0]);
F[V(ebp-0x18)>>2]=fp[top];top--;
fp[top+1]=F[V(eax)>>2];top++;
eax=round(fp[top--]);
edx=eax;
eax=I[V(esi+0x128)>>2];
I[V(ebp-0xc)>>2]=edx;
eax=I[V(eax+0x78)>>2];
t=(edx)-(eax);
if(t<=0){pc=0x10005d62;continue;}
eax=(t=((eax)+(1))|0);
I[V(ebp-0xc)>>2]=eax;
edx=eax;
case 0x10005d62:
fp[top+1]=I[V(ebp-0x4)>>2];top++;
ecx=I[V(ebp-0x8)>>2];
eax=I[V(ebp-0x20)>>2];
ecx=(t=((ecx)-(1))|0);
I[V(ebp-0x20)>>2]=edi;
fp[top]=Math.fround(fp[top]+F[V(0x10023004)>>2]);
I[V(ebp-0x8)>>2]=ecx;
ecx=edi;
ecx=(t=((ecx)<<(0x5))|0);
fp[top]=Math.fround(fp[top]-F[V(ebx)>>2]);
ecx=(t=((ecx)+(esi))|0);
eax=(t=((eax)<<(0x5))|0);
eax=(t=((eax)+(esi))|0);
F[V(ebp-0x1c)>>2]=fp[top];top--;
fp[top+1]=F[V(ecx+0x1bc)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(eax+0x1bc)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x18)>>2]);
F[V(ebp-0x2c)>>2]=fp[top];top--;
fp[top+1]=F[V(ebp-0x1c)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x2c)>>2]);
fp[top]=Math.fround(fp[top]+F[V(eax+0x1bc)>>2]);
fp[top+1]=F[V(ecx+0x1c4)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(eax+0x1c4)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x18)>>2]);
F[V(ebp-0x34)>>2]=fp[top];top--;
fp[top+1]=F[V(ebp-0x1c)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x34)>>2]);
fp[top]=Math.fround(fp[top]+F[V(eax+0x1c4)>>2]);
fp[top+1]=F[V(ecx+0x1d8)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(eax+0x1d8)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x18)>>2]);
F[V(ebp-0x18)>>2]=fp[top];top--;
fp[top+1]=F[V(ebp-0x1c)>>2];top++;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x18)>>2]);
fp[top]=Math.fround(fp[top]+F[V(eax+0x1d8)>>2]);
eax=I[V(ebp-0x4)>>2];
fp[top+1]=F[V(ebp-0x48)>>2];top++;
t=(edx)-(eax);
if(t<=0){pc=0x10005cef;continue;}
case 0x10005df1:
ecx=I[V(ebp-0x4)>>2];
eax=I[V(ebp-0x10)>>2];
t=(eax)-(ecx);
if(t>0){pc=0x10005ef6;continue;}
case 0x10005dff:
eax=I[V(ebp-0x8)>>2];
t=(eax&eax);
if(t<=0){pc=0x10005ef3;continue;}
ecx=I[V(ebp-0x24)>>2];
eax=I[V(ebp-0x28)>>2];
edi=ecx;
edi=(t=((edi)-(eax))|0);
top--;
if(t>=0){pc=0x10005e1f;continue;}
edi=I[V(esi+0x130)>>2];
edi=(t=((edi)-(1))|0);
case 0x10005e1f:
t=(edi)-(I[V(esi+0x130)>>2]);
if(t<0){pc=0x10005e29;continue;}
edi=(t=((edi)^(edi))|0);
case 0x10005e29:
edx=(edi+0xe);
ecx=(t=((ecx)+(0xe))|0);
edx=(t=((edx)<<(0x5))|0);
ecx=(t=((ecx)<<(0x5))|0);
fp[top+1]=F[V(edx+esi)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(ecx+esi)>>2]);
eax=(edx+esi);
ebx=(ecx+esi);
fp[top]=Math.fround(fp[top]-F[V(0x100230ec)>>2]);
fp[top-0]=Math.fround(fp[top-4]/fp[top-0]);
F[V(ebp-0x1c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax)>>2];top++;
eax=round(fp[top--]);
edx=eax;
eax=I[V(esi+0x128)>>2];
I[V(ebp-0x10)>>2]=edx;
eax=I[V(eax+0x78)>>2];
t=(edx)-(eax);
if(t<=0){pc=0x10005e6b;continue;}
eax=(t=((eax)+(1))|0);
I[V(ebp-0x10)>>2]=eax;
edx=eax;
case 0x10005e6b:
ecx=I[V(ebp-0x8)>>2];
eax=I[V(ebp-0x24)>>2];
fp[top+1]=I[V(ebp-0x4)>>2];top++;
ecx=(t=((ecx)-(1))|0);
I[V(ebp-0x24)>>2]=edi;
I[V(ebp-0x8)>>2]=ecx;
ecx=edi;
fp[top]=Math.fround(fp[top]+F[V(0x10023004)>>2]);
ecx=(t=((ecx)<<(0x5))|0);
ecx=(t=((ecx)+(esi))|0);
fp[top]=Math.fround(fp[top]-F[V(ebx)>>2]);
fp[top+1]=F[V(ecx+0x1bc)>>2];top++;
eax=(t=((eax)<<(0x5))|0);
eax=(t=((eax)+(esi))|0);
fp[top]=Math.fround(fp[top]-F[V(eax+0x1bc)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x1c)>>2]);
F[V(ebp-0x30)>>2]=fp[top];top--;
fp[top+1]=fp[top-0];top++;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x30)>>2]);
fp[top]=Math.fround(fp[top]+F[V(eax+0x1bc)>>2]);
F[V(ebp-0x50)>>2]=fp[top];top--;
fp[top+1]=F[V(ecx+0x1c4)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(eax+0x1c4)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x1c)>>2]);
F[V(ebp-0x38)>>2]=fp[top];top--;
fp[top+1]=fp[top-0];top++;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x38)>>2]);
fp[top]=Math.fround(fp[top]+F[V(eax+0x1c4)>>2]);
F[V(ebp-0x58)>>2]=fp[top];top--;
fp[top+1]=F[V(ecx+0x1d8)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(eax+0x1d8)>>2]);
fp[top]=Math.fround(fp[top]*F[V(ebp-0x1c)>>2]);
F[V(ebp-0x3c)>>2]=fp[top];top--;
fp[top]=Math.fround(fp[top]*F[V(ebp-0x3c)>>2]);
fp[top]=Math.fround(fp[top]+F[V(eax+0x1d8)>>2]);
t=(edx)-(I[V(ebp-0x4)>>2]);
if(t<=0){pc=0x10005dff;continue;}
case 0x10005ef3:
F[V(ebp-0x48)>>2]=fp[top];
case 0x10005ef6:
ecx=I[V(ebp-0xc)>>2];
eax=I[V(ebp-0x4)>>2];
t=(eax)-(ecx);
if(t>=0){pc=0x10005fee;continue;}
edx=I[V(ebp-0x14)>>2];
edx=(t=((edx)<<(0x5))|0);
edi=(edx+esi+0x4f4);
case 0x10005f11:
eax=I[V(ebp-0x10)>>2];
ecx=I[V(ebp-0x4)>>2];
t=(ecx)-(eax);
if(t>=0){pc=0x10005feb;continue;}
fp[top+1]=fp[top-3];top++;
eax=round(fp[top--]);
fp[top+1]=F[V(ebp-0x50)>>2];top++;
fp[top]=Math.fround(fp[top]-F[V(0x100230b8)>>2]);
ebx=eax;
I[V(ebp-0x1c)>>2]=ebx;
eax=round(fp[top--]);
ecx=I[V(esi+0x128)>>2];
edx=I[V(ecx+0x6c)>>2];
t=(ebx)-(edx);
if(t>=0){pc=0x10005f4b;continue;}
ebx=edx;
I[V(ebp-0x1c)>>2]=ebx;
case 0x10005f4b:
ecx=I[V(ecx+0x74)>>2];
t=(eax)-(ecx);
if(t<=0){pc=0x10005f54;continue;}
eax=ecx;
case 0x10005f54:
t=(ebx)-(eax);
if(t>0){pc=0x10005fab;continue;}
fp[top+1]=F[V(ebp-0x50)>>2];top++;
fp[top-0]=Math.fround(fp[top-0]-fp[top-4]);
I[V(edi-0x4)>>2]=ebx;
I[V(edi)>>2]=eax;
eax=I[V(ebp-0x4)>>2];
edx=I[V(ebp-0x14)>>2];
fp[top]=Math.fround(fp[top]-F[V(0x100230ec)>>2]);
I[V(edi+0x10)>>2]=eax;
edx=(t=((edx)+(1))|0);
I[V(ebp-0x14)>>2]=edx;
edi=(t=((edi)+(0x20))|0);
fp[top]=Math.fround(F[V(0x100230b8)>>2]/fp[top]);
fp[top+1]=fp[top-2];top++;
F[V(edi-0x1c)>>2]=fp[top];top--;
fp[top+1]=fp[top-1];top++;
F[V(edi-0x18)>>2]=fp[top];top--;
F[V(edi-0x8)>>2]=fp[top];
fp[top+1]=I[V(ebp-0x1c)>>2];top++;
fp[top]=Math.fround(fp[top]+F[V(0x10023004)>>2]);
fp[top-0]=Math.fround(fp[top-0]-fp[top-5]);
fp[top-1]=Math.fround(fp[top-1]*fp[top-0]);top--;
F[V(edi-0xc)>>2]=fp[top];
fp[top+1]=F[V(ebp-0x58)>>2];top++;
fp[top-0]=Math.fround(fp[top-0]-fp[top-4]);
fp[top-0]=Math.fround(fp[top-0]*fp[top-1]);
fp[top-0]=Math.fround(fp[top-0]+fp[top-4]);
F[V(edi-0x14)>>2]=fp[top];top--;
top--;
if(true){pc=0x10005fae;continue;}
case 0x10005fab:
eax=I[V(ebp-0x4)>>2];
case 0x10005fae:
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=Math.fround(fp[top]+F[V(ebp-0x2c)>>2]);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top+1]=F[V(ebp-0x50)>>2];top++;
fp[top]=Math.fround(fp[top]+F[V(ebp-0x30)>>2]);
edx=I[V(ebp-0x40)>>2];
ecx=I[V(ebp-0xc)>>2];
eax=(t=((eax)+(edx))|0);
t=(eax)-(ecx);
I[V(ebp-0x4)>>2]=eax;
F[V(ebp-0x50)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=Math.fround(fp[top]+F[V(ebp-0x34)>>2]);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top+1]=F[V(ebp-0x58)>>2];top++;
fp[top]=Math.fround(fp[top]+F[V(ebp-0x38)>>2]);
F[V(ebp-0x58)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=Math.fround(fp[top]+F[V(ebp-0x18)>>2]);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=Math.fround(fp[top]+F[V(ebp-0x3c)>>2]);
if(t<0){pc=0x10005f11;continue;}
case 0x10005feb:
F[V(ebp-0x48)>>2]=fp[top];
case 0x10005fee:
eax=I[V(ebp-0x8)>>2];
t=(eax&eax);
if(t>0){pc=0x10005ce1;continue;}
top--;
eax=I[V(ebp-0x14)>>2];
top--;
top--;
top--;
top--;
if(true){pc=0x1000600a;continue;}
case 0x10006008:
top--;
case 0x1000600a:
cw=W[V(ebp-0x44)>>1];
ecx=(t=((ecx)^(ecx))|0);
I[V(esi+0x1a8)>>2]=eax;
t=(eax&eax);
ecx=(ecx&~255)|(((+(t!==0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
eax=(eax&~255)|((((ecx>>0&255))&255)<<0);
ebx=I[V(esp)>>2];esp+=4;
esp=ebp;
ebp=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x10006023:
edi=I[V(ebp-0x40)>>2];
top--;
if(true){pc=0x10005c37;continue;}
default:throw Error("unreachable");}}
function f10007ea0(){let pc=268467872,t=0,tmp=0; for(;;)switch(pc){
case 0x10007ea0:
I[V(esp-=4)>>2]=ecx;
eax=I[V(ecx+0x158)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
edi=I[V(ecx+0x128)>>2];
eax=(t=((eax)<<(0x4))|0);
esi=I[V(edi+0x5c)>>2];
ebx=I[V(esp+0x18)>>2];
edx=I[V(eax+edi+0x13c)>>2];
eax=I[V(edx)>>2];
eax=(t=((eax)+(esi))|0);
t=(ebx)-(eax);
if(t<0){pc=0x10007ed7;continue;}
case 0x10007eca:
edx=I[V(edx+0xc)>>2];
esi=eax;
eax=I[V(edx)>>2];
eax=(t=((eax)+(esi))|0);
t=(ebx)-(eax);
if(t>=0){pc=0x10007eca;continue;}
case 0x10007ed7:
eax=I[V(edi+0x108)>>2];
ebp=0x3f800000;
I[V(esp+0x18)>>2]=eax;
eax=I[V(edx+0x4)>>2];
t=(eax)-(ebp);
if(t){pc=0x100080de;continue;}
fp[top+1]=F[V(edx+0x8)>>2];top++;
tmp=F[V(0x100230bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x100080de;continue;}
ebp=ebx;
ebp=(t=((ebp)-(esi))|0);
t=(ebp&ebp);
if(t<=0){pc=0x10007f40;continue;}
esi=I[V(esp+0x18)>>2];
edi=I[V(esi+0x4)>>2];
eax=I[V(esi)>>2];
edi=(t=((edi)-(1))|0);
I[V(esi+0x4)>>2]=edi;
if(t>=0){pc=0x10007f26;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
ecx=I[V(esp)>>2];esp+=4;
esp+=12;return;
case 0x10007f26:
edi=I[V(eax+0xc)>>2];
I[V(esi)>>2]=edi;
esi=I[V(edx+0xc)>>2];
I[V(eax+0xc)>>2]=esi;
esi=I[V(edx)>>2];
esi=(t=((esi)-(ebp))|0);
I[V(edx+0xc)>>2]=eax;
I[V(eax)>>2]=esi;
I[V(edx)>>2]=ebp;
edx=eax;
esi=ebx;
case 0x10007f40:
edi=I[V(esp+0x1c)>>2];
case 0x10007f44:
ebx=I[V(ecx+0x17c)>>2];
eax=esi;
eax=(t=((eax)-(ebx))|0);
ebx=I[V(edx)>>2];
I[V(esp+0x10)>>2]=eax;
eax=I[V(ecx+0x154)>>2];
fp[top+1]=I[V(esp+0x10)>>2];top++;
ebp=esi;
esi=(t=((esi)+(ebx))|0);
t=(edi)-(esi);
I[V(edx+0x8)>>2]=eax;
fp[top]=fp[top]*F[V(ecx+0x154)>>2];
fp[top]=fp[top]+F[V(ecx+0x184)>>2];
F[V(edx+0x4)>>2]=fp[top];top--;
if(t<0){pc=0x1000806b;continue;}
case 0x10007f7c:
edi=I[V(edx+0xc)>>2];
t=(edi&edi);
if(!t){pc=0x10007fbf;continue;}
t=(I[V(edi+0x4)>>2])-(0x3f800000);
if(t){pc=0x10007fbf;continue;}
fp[top+1]=F[V(edi+0x8)>>2];top++;
tmp=F[V(0x100230bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x10007fbf;continue;}
eax=I[V(edi)>>2];
eax=(t=((eax)+(ebx))|0);
I[V(edx)>>2]=eax;
eax=I[V(edi+0xc)>>2];
I[V(edx+0xc)>>2]=eax;
eax=I[V(esp+0x18)>>2];
esi=I[V(eax)>>2];
I[V(eax)>>2]=edi;
I[V(edi+0xc)>>2]=esi;
esi=I[V(eax+0x4)>>2];
esi=(t=((esi)+(1))|0);
I[V(eax+0x4)>>2]=esi;
if(true){pc=0x10008057;continue;}
case 0x10007fbf:
edx=I[V(ecx+0x1a4)>>2];
eax=(esi-0x1);
edx=(t=((edx)<<(0x6))|0);
I[V(edx+ecx+0x5508)>>2]=ebp;
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)<<(0x6))|0);
I[V(edx+ecx+0x550c)>>2]=eax;
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)+(1))|0);
t=(edi&edi);
I[V(ecx+0x1a4)>>2]=edx;
if(!t){pc=0x100080d4;continue;}
edx=edi;
case 0x10007ff9:
edi=I[V(edx)>>2];
eax=I[V(esp+0x1c)>>2];
esi=(t=((esi)+(edi))|0);
t=(esi)-(eax);
if(t>=0){pc=0x100080d4;continue;}
edx=I[V(edx+0xc)>>2];
t=(edx&edx);
if(!t){pc=0x100080d4;continue;}
t=(I[V(edx+0x4)>>2])-(0x3f800000);
if(t){pc=0x10007ff9;continue;}
fp[top+1]=F[V(edx+0x8)>>2];top++;
tmp=F[V(0x100230bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x10007ff9;continue;}
eax=I[V(ecx+0x17c)>>2];
ebp=esi;
esi=(t=((esi)-(eax))|0);
eax=I[V(ecx+0x154)>>2];
I[V(esp+0x10)>>2]=esi;
I[V(edx+0x8)>>2]=eax;
fp[top+1]=I[V(esp+0x10)>>2];top++;
fp[top]=fp[top]*F[V(ecx+0x154)>>2];
fp[top]=fp[top]+F[V(ecx+0x184)>>2];
F[V(edx+0x4)>>2]=fp[top];top--;
case 0x10008057:
ebx=I[V(edx)>>2];
eax=I[V(esp+0x1c)>>2];
esi=(ebp+ebx);
t=(eax)-(esi);
if(t>=0){pc=0x10007f7c;continue;}
edi=eax;
case 0x1000806b:
esi=(t=((esi)-(edi))|0);
esi=(t=((esi)-(1))|0);
t=(esi&esi);
if(t<=0){pc=0x100080a7;continue;}
ebx=I[V(esp+0x18)>>2];
I[V(ebx+0x4)>>2]=(t=((I[V(ebx+0x4)>>2])-(1))|0);
eax=I[V(ebx)>>2];
if(t>=0){pc=0x10008087;continue;}
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
ecx=I[V(esp)>>2];esp+=4;
esp+=12;return;
case 0x10008087:
I[V(eax)>>2]=esi;
I[V(edx)>>2]=(t=((I[V(edx)>>2])-(esi))|0);
esi=I[V(eax+0xc)>>2];
I[V(eax+0x8)>>2]=0x0;
I[V(ebx)>>2]=esi;
esi=I[V(edx+0xc)>>2];
I[V(eax+0xc)>>2]=esi;
I[V(edx+0xc)>>2]=eax;
I[V(eax+0x4)>>2]=0x3f800000;
case 0x100080a7:
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)<<(0x6))|0);
I[V(edx+ecx+0x5508)>>2]=ebp;
eax=I[V(ecx+0x1a4)>>2];
eax=(t=((eax)<<(0x6))|0);
I[V(eax+ecx+0x550c)>>2]=edi;
eax=I[V(ecx+0x1a4)>>2];
eax=(t=((eax)+(1))|0);
I[V(ecx+0x1a4)>>2]=eax;
case 0x100080d4:
eax=(eax&~255)|(((0x1)&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
ecx=I[V(esp)>>2];esp+=4;
esp+=12;return;
case 0x100080de:
edi=I[V(edx)>>2];
esi=(t=((esi)+(edi))|0);
edi=I[V(esp+0x1c)>>2];
t=(esi)-(edi);
if(t>=0){pc=0x100080d4;continue;}
case 0x100080ea:
edx=I[V(edx+0xc)>>2];
t=(edx&edx);
if(!t){pc=0x100080d4;continue;}
t=(I[V(edx+0x4)>>2])-(ebp);
if(t){pc=0x1000810a;continue;}
fp[top+1]=F[V(edx+0x8)>>2];top++;
tmp=F[V(0x100230bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(t){pc=0x10007f44;continue;}
case 0x1000810a:
esi=(t=((esi)+(I[V(edx)>>2]))|0);
t=(esi)-(edi);
if(t<0){pc=0x100080ea;continue;}
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(eax&~255)|(((0x1)&255)<<0);
ebx=I[V(esp)>>2];esp+=4;
ecx=I[V(esp)>>2];esp+=4;
esp+=12;return;
default:throw Error("unreachable");}}
function f100079e0(){let pc=268466656,t=0,tmp=0; for(;;)switch(pc){
case 0x100079e0:
esp=(t=((esp)-(0x18))|0);
eax=I[V(ecx+0x158)>>2];
I[V(esp-=4)>>2]=ebx;
fp[top+1]=I[V(ecx+0x17c)>>2];top++;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
esi=I[V(ecx+0x128)>>2];
ebp=I[V(esp+0x28)>>2];
fp[top]=fp[top]*F[V(ecx+0x154)>>2];
eax=(t=((eax)<<(0x4))|0);
I[V(esp-=4)>>2]=edi;
edi=I[V(esi+0x5c)>>2];
edx=I[V(eax+esi+0x13c)>>2];
I[V(esp+0x10)>>2]=edi;
fp[top]=F[V(ecx+0x184)>>2]-fp[top];
eax=I[V(edx)>>2];
eax=(t=((eax)+(edi))|0);
F[V(esp+0x18)>>2]=fp[top];top--;
t=(ebp)-(eax);
if(t<0){pc=0x10007a37;continue;}
case 0x10007a26:
edx=I[V(edx+0xc)>>2];
edi=eax;
I[V(esp+0x10)>>2]=edi;
eax=I[V(edx)>>2];
eax=(t=((eax)+(edi))|0);
t=(ebp)-(eax);
if(t>=0){pc=0x10007a26;continue;}
case 0x10007a37:
eax=I[V(esi+0x108)>>2];
ebx=I[V(esp+0x30)>>2];
I[V(esp+0x14)>>2]=eax;
eax=I[V(edx)>>2];
I[V(esp+0x24)>>2]=eax;
eax=(t=((eax)+(edi))|0);
t=(ebx)-(eax);
if(t>=0){pc=0x10007a53;continue;}
eax=ebx;
case 0x10007a53:
eax=(t=((eax)+(ebp))|0);
eax=(t=((eax)>>(1))|0);
I[V(esp+0x1c)>>2]=eax;
eax=(t=((eax)-(edi))|0);
fp[top+1]=I[V(esp+0x1c)>>2];top++;
I[V(esp+0x20)>>2]=eax;
fp[top]=fp[top]*F[V(ecx+0x154)>>2];
fp[top]=fp[top]+F[V(esp+0x18)>>2];
fp[top+1]=I[V(esp+0x20)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x8)>>2];
fp[top]=fp[top]+F[V(edx+0x4)>>2];
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10007aeb;continue;}
eax=I[V(edx+0x4)>>2];
ebp=(t=((ebp)-(edi))|0);
fp[top+1]=F[V(edx+0x8)>>2];top++;
t=(ebp&ebp);
esi=edi;
I[V(esp+0x20)>>2]=eax;
I[V(esp+0x1c)>>2]=ebp;
if(t<=0){pc=0x10007adb;continue;}
edi=I[V(esp+0x14)>>2];
ebp=I[V(edi+0x4)>>2];
eax=I[V(edi)>>2];
ebp=(t=((ebp)-(1))|0);
I[V(edi+0x4)>>2]=ebp;
if(t>=0){pc=0x10007ab5;continue;}
top--;
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x18))|0);
esp+=12;return;
case 0x10007ab5:
ebp=I[V(eax+0xc)>>2];
I[V(edi)>>2]=ebp;
edi=I[V(edx+0xc)>>2];
ebp=I[V(esp+0x1c)>>2];
I[V(eax+0xc)>>2]=edi;
edi=I[V(esp+0x24)>>2];
I[V(edx+0xc)>>2]=eax;
edi=(t=((edi)-(ebp))|0);
I[V(edx)>>2]=ebp;
I[V(eax)>>2]=edi;
edi=I[V(esp+0x2c)>>2];
edx=eax;
I[V(esp+0x10)>>2]=edi;
case 0x10007adb:
fp[top+1]=I[V(esp+0x10)>>2];top++;
fp[top]=fp[top]*F[V(ecx+0x154)>>2];
fp[top]=fp[top]+F[V(esp+0x18)>>2];
if(true){pc=0x10007b5b;continue;}
case 0x10007aeb:
edi=(t=((edi)+(I[V(edx)>>2]))|0);
t=(edi)-(ebx);
I[V(esp+0x10)>>2]=edi;
if(t>=0){pc=0x10007cce;continue;}
edx=I[V(edx+0xc)>>2];
t=(edx&edx);
if(!t){pc=0x10007cce;continue;}
esi=I[V(edx)>>2];
eax=ebx;
eax=(t=((eax)-(edi))|0);
t=(eax)-(esi);
if(t<=0){pc=0x10007b10;continue;}
eax=esi;
case 0x10007b10:
fp[top+1]=F[V(ecx+0x154)>>2];top++;
fp[top+1]=I[V(esp+0x10)>>2];top++;
eax=(t=((eax)>>(1))|0);
I[V(esp+0x2c)>>2]=eax;
fp[top]=fp[top]*F[V(ecx+0x154)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(esp+0x18)>>2];
fp[top+1]=I[V(esp+0x2c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x2c)>>2]=fp[top];top--;
fp[top-1]=fp[top-1]*fp[top-0];top--;
fp[top]=fp[top]+F[V(esp+0x2c)>>2];
tmp=F[V(edx+0x4)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10007aeb;continue;}
eax=I[V(edx+0x4)>>2];
esi=edi;
fp[top+1]=F[V(edx+0x8)>>2];top++;
fp[top+1]=F[V(esp+0x2c)>>2];top++;
I[V(esp+0x20)>>2]=eax;
case 0x10007b5b:
eax=I[V(ecx+0x154)>>2];
F[V(edx+0x4)>>2]=fp[top];top--;
I[V(edx+0x8)>>2]=eax;
eax=edi;
I[V(esp+0x2c)>>2]=eax;
case 0x10007b6d:
ebp=I[V(edx)>>2];
edi=(eax+ebp);
t=(ebx)-(edi);
I[V(esp+0x10)>>2]=edi;
if(t<0){pc=0x10007c3e;continue;}
esi=I[V(edx+0xc)>>2];
t=(esi&esi);
top--;
if(!t){pc=0x10007bff;continue;}
fp[top+1]=I[V(esp+0x10)>>2];top++;
eax=ebx;
ebx=I[V(esi)>>2];
eax=(t=((eax)-(edi))|0);
fp[top]=fp[top]*F[V(ecx+0x154)>>2];
t=(eax)-(ebx);
fp[top]=fp[top]+F[V(esp+0x18)>>2];
if(t<=0){pc=0x10007ba1;continue;}
eax=ebx;
case 0x10007ba1:
fp[top+1]=F[V(ecx+0x154)>>2];top++;
fp[top]=fp[top]-F[V(esi+0x8)>>2];
eax=(t=((eax)>>(1))|0);
I[V(esp+0x24)>>2]=eax;
fp[top]=fp[top]*I[V(esp+0x24)>>2];
fp[top-0]=fp[top-0]+fp[top-1];
tmp=F[V(esi+0x4)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
top--;
if(!t){pc=0x10007bf7;continue;}
eax=I[V(esi+0xc)>>2];
ebx=(t=((ebx)+(ebp))|0);
I[V(edx+0xc)>>2]=eax;
eax=I[V(esp+0x14)>>2];
I[V(edx)>>2]=ebx;
ebx=I[V(eax)>>2];
I[V(eax)>>2]=esi;
I[V(esi+0xc)>>2]=ebx;
ebx=I[V(eax+0x4)>>2];
fp[top+1]=F[V(esi+0x8)>>2];top++;
ebx=(t=((ebx)+(1))|0);
I[V(eax+0x4)>>2]=ebx;
eax=I[V(esi+0x4)>>2];
ebx=I[V(esp+0x30)>>2];
I[V(esp+0x20)>>2]=eax;
eax=I[V(esp+0x2c)>>2];
esi=edi;
if(true){pc=0x10007b6d;continue;}
case 0x10007bf7:
eax=I[V(esp+0x2c)>>2];
ebx=I[V(esp+0x30)>>2];
case 0x10007bff:
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)<<(0x6))|0);
I[V(edx+ecx+0x5508)>>2]=eax;
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)<<(0x6))|0);
eax=(edi-0x1);
I[V(edx+ecx+0x550c)>>2]=eax;
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)+(1))|0);
t=(esi&esi);
I[V(ecx+0x1a4)>>2]=edx;
if(!t){pc=0x10007cce;continue;}
edx=esi;
if(true){pc=0x10007aeb;continue;}
case 0x10007c3e:
edi=(t=((edi)-(ebx))|0);
edi=(t=((edi)-(1))|0);
t=(edi&edi);
if(t<=0){pc=0x10007c9f;continue;}
ebp=I[V(esp+0x14)>>2];
ebp=I[V(ebp)>>2];
I[V(esp+0x2c)>>2]=ebp;
ebp=I[V(esp+0x14)>>2];
I[V(ebp+0x4)>>2]=(t=((I[V(ebp+0x4)>>2])-(1))|0);
if(t>=0){pc=0x10007c67;continue;}
top--;
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x18))|0);
esp+=12;return;
case 0x10007c67:
ebp=I[V(esp+0x2c)>>2];
I[V(ebp)>>2]=edi;
I[V(edx)>>2]=(t=((I[V(edx)>>2])-(edi))|0);
edi=I[V(ebp+0xc)>>2];
ebp=I[V(esp+0x14)>>2];
I[V(ebp)>>2]=edi;
edi=I[V(esp+0x2c)>>2];
ebp=I[V(edx+0xc)>>2];
F[V(edi+0x8)>>2]=fp[top];
I[V(edi+0xc)>>2]=ebp;
I[V(edx+0xc)>>2]=edi;
edx=ebx;
edx=(t=((edx)-(esi))|0);
I[V(esp+0x2c)>>2]=edx;
fp[top+1]=I[V(esp+0x2c)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-1];
fp[top]=fp[top]+F[V(esp+0x20)>>2];
F[V(edi+0x4)>>2]=fp[top];top--;
case 0x10007c9f:
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)<<(0x6))|0);
top--;
I[V(edx+ecx+0x5508)>>2]=eax;
eax=I[V(ecx+0x1a4)>>2];
eax=(t=((eax)<<(0x6))|0);
I[V(eax+ecx+0x550c)>>2]=ebx;
eax=I[V(ecx+0x1a4)>>2];
eax=(t=((eax)+(1))|0);
I[V(ecx+0x1a4)>>2]=eax;
case 0x10007cce:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(eax&~255)|(((0x1)&255)<<0);
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x18))|0);
esp+=12;return;
default:throw Error("unreachable");}}
function f10008290(){let pc=268468880,t=0,tmp=0; for(;;)switch(pc){
case 0x10008290:
esp=(t=((esp)-(0x8))|0);
eax=I[V(ecx+0x158)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
edi=I[V(ecx+0x128)>>2];
eax=(t=((eax)<<(0x4))|0);
esi=I[V(edi+0x5c)>>2];
ebx=I[V(esp+0x1c)>>2];
eax=I[V(eax+edi+0x13c)>>2];
I[V(esp+0x10)>>2]=ecx;
edx=I[V(eax)>>2];
edx=(t=((edx)+(esi))|0);
t=(ebx)-(edx);
if(t<0){pc=0x100082cd;continue;}
case 0x100082c0:
eax=I[V(eax+0xc)>>2];
esi=edx;
edx=I[V(eax)>>2];
edx=(t=((edx)+(esi))|0);
t=(ebx)-(edx);
if(t>=0){pc=0x100082c0;continue;}
case 0x100082cd:
ebp=I[V(eax+0x4)>>2];
edi=I[V(edi+0x108)>>2];
fp[top+1]=F[V(eax+0x8)>>2];top++;
ebx=(t=((ebx)-(esi))|0);
edx=esi;
t=(ebx&ebx);
I[V(esp+0x14)>>2]=ebp;
if(t<=0){pc=0x1000831a;continue;}
ebp=I[V(edi+0x4)>>2];
esi=I[V(edi)>>2];
ebp=(t=((ebp)-(1))|0);
I[V(edi+0x4)>>2]=ebp;
if(t>=0){pc=0x100082fe;continue;}
top--;
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=12;return;
case 0x100082fe:
ebp=I[V(esi+0xc)>>2];
I[V(edi)>>2]=ebp;
ebp=I[V(eax+0xc)>>2];
I[V(esi+0xc)>>2]=ebp;
ebp=I[V(eax)>>2];
ebp=(t=((ebp)-(ebx))|0);
I[V(eax+0xc)>>2]=esi;
I[V(eax)>>2]=ebx;
I[V(esi)>>2]=ebp;
eax=esi;
esi=I[V(esp+0x1c)>>2];
case 0x1000831a:
ebp=I[V(ecx+0x17c)>>2];
ebx=esi;
ebx=(t=((ebx)-(ebp))|0);
ebp=I[V(esp+0x20)>>2];
I[V(esp+0x1c)>>2]=ebx;
ebx=I[V(ecx+0x154)>>2];
fp[top+1]=I[V(esp+0x1c)>>2];top++;
I[V(eax+0x8)>>2]=ebx;
ebx=I[V(eax)>>2];
I[V(esp+0x1c)>>2]=esi;
esi=(t=((esi)+(ebx))|0);
fp[top]=fp[top]*F[V(ecx+0x154)>>2];
t=(ebp)-(esi);
fp[top]=fp[top]+F[V(ecx+0x184)>>2];
F[V(eax+0x4)>>2]=fp[top];top--;
if(t<0){pc=0x100083a0;continue;}
top--;
if(true){pc=0x1000835e;continue;}
case 0x10008358:
ecx=I[V(esp+0x10)>>2];
top--;
case 0x1000835e:
edx=I[V(eax+0xc)>>2];
t=(edx&edx);
if(!t){pc=0x10008425;continue;}
ecx=I[V(edx)>>2];
ecx=(t=((ecx)+(ebx))|0);
ebx=I[V(edi+0x4)>>2];
fp[top+1]=F[V(edx+0x8)>>2];top++;
I[V(eax)>>2]=ecx;
ecx=I[V(edx+0xc)>>2];
I[V(eax+0xc)>>2]=ecx;
ecx=I[V(edi)>>2];
ebx=(t=((ebx)+(1))|0);
I[V(edx+0xc)>>2]=ecx;
ecx=I[V(esp+0x1c)>>2];
I[V(edi)>>2]=edx;
I[V(edi+0x4)>>2]=ebx;
edx=I[V(edx+0x4)>>2];
ebx=I[V(eax)>>2];
I[V(esp+0x14)>>2]=edx;
edx=esi;
esi=(ecx+ebx);
t=(ebp)-(esi);
if(t>=0){pc=0x10008358;continue;}
ecx=I[V(esp+0x10)>>2];
case 0x100083a0:
esi=(t=((esi)-(ebp))|0);
esi=(t=((esi)-(1))|0);
t=(esi&esi);
if(t<=0){pc=0x100083e6;continue;}
I[V(edi+0x4)>>2]=(t=((I[V(edi+0x4)>>2])-(1))|0);
ebx=I[V(edi)>>2];
if(t>=0){pc=0x100083bc;continue;}
top--;
eax=(eax&~255)|((((t=(((eax>>0&255))^((eax>>0&255)))|0))&255)<<0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=12;return;
case 0x100083bc:
I[V(ebx)>>2]=esi;
I[V(eax)>>2]=(t=((I[V(eax)>>2])-(esi))|0);
esi=I[V(ebx+0xc)>>2];
I[V(edi)>>2]=esi;
esi=I[V(eax+0xc)>>2];
F[V(ebx+0x8)>>2]=fp[top];
I[V(ebx+0xc)>>2]=esi;
I[V(eax+0xc)>>2]=ebx;
eax=ebp;
eax=(t=((eax)-(edx))|0);
I[V(esp+0x20)>>2]=eax;
fp[top+1]=I[V(esp+0x20)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-1];
fp[top]=fp[top]+F[V(esp+0x14)>>2];
F[V(ebx+0x4)>>2]=fp[top];top--;
case 0x100083e6:
edx=I[V(ecx+0x1a4)>>2];
eax=I[V(esp+0x1c)>>2];
edx=(t=((edx)<<(0x6))|0);
top--;
I[V(edx+ecx+0x5508)>>2]=eax;
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)<<(0x6))|0);
I[V(edx+ecx+0x550c)>>2]=ebp;
case 0x1000840c:
eax=I[V(ecx+0x1a4)>>2];
edi=I[V(esp)>>2];esp+=4;
eax=(t=((eax)+(1))|0);
esi=I[V(esp)>>2];esp+=4;
I[V(ecx+0x1a4)>>2]=eax;
ebp=I[V(esp)>>2];esp+=4;
eax=(eax&~255)|(((0x1)&255)<<0);
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=12;return;
case 0x10008425:
edx=I[V(ecx+0x1a4)>>2];
eax=I[V(esp+0x1c)>>2];
edx=(t=((edx)<<(0x6))|0);
esi=(t=((esi)-(1))|0);
I[V(edx+ecx+0x5508)>>2]=eax;
edx=I[V(ecx+0x1a4)>>2];
edx=(t=((edx)<<(0x6))|0);
I[V(edx+ecx+0x550c)>>2]=esi;
if(true){pc=0x1000840c;continue;}
default:throw Error("unreachable");}}
// Linear palette depth coefficients used by the cockpit and visor.
// A single scene may rebuild the same 256-entry table 51 times per frame.
function f10001350(){
  const v=V(ecx)>>2,m=V(I[v+0x58/4])>>2;
  if(F[m+7]!==F[v+39] || F[m+8]!==F[v+41]){
    const n=I[m];
    F[m+7]=F[v+39]; F[m+8]=F[v+41];
    const start=I[m+2]?F[v+7]:F[m+4];
    const end=I[m+2]?F[v+8]:F[m+5];
    const range=Math.fround(end-start);
    if(I[m+2]) F[m+6]=F[V(0x100230b8)>>2]/range;
    const mul=F[V(0x10023000)>>2];
    const a=F[m+7],b=Math.fround(n*F[m+8]);
    for(let i=0;i<n;i++){
      const z=round((a-b/(start*n+i*range))*mul)>>>0;
      I[m+17+i*2]=z>65535?65535:z;
    }
    edx=I[m+2];eax=n;
  }
  esp+=4;
}
// vrtPutNgb, masked 8-bit rows only. The guest performs clipping, signed
// source pitch selection, and final screen updates around this loop.
function drawPanel(){
 const sp=V(cpu.reg_read('ESP'))>>2;
 if(I[sp+13]!==0x101017f0)return aliases.get(0x100110b9);
 let src=cpu.reg_read('EBP'),row=cpu.reg_read('ESI'),y=cpu.reg_read('EDI')|0;
 const color=cpu.reg_read('EBX')&255;
 const pitch=I[sp+10],dy=I[sp+5],stop=I[sp+6],step=I[sp+15];
 const left=I[sp+8],right=I[sp+7],len=I[sp+12],dirty=I[sp+26]&255;
 if(dy<=0||len<=0)return aliases.get(0x100110b9);
 do {
   const r=V(row)>>2;
   if(!dirty) {
     I[r]=Math.min(I[r],left);I[r+1]=Math.max(I[r+1],right);
   }
   const dst=V(I[r+2]+left),s=V(src);
   for(let j=0;j<len;j++){
     const c=B[s+j];if(c!==color)B[dst+j]=c;
   }
   y+=dy;row+=step;src+=pitch;
 } while(y<=stop);
 cpu.reg_write('ESI',row);cpu.reg_write('EBP',src);
 cpu.reg_write('EAX',stop);cpu.reg_write('ECX',pitch);cpu.reg_write('EDX',step);
 return 0x1001115a;
}
function f10016f10(){
   let t=I[V(esp+4)>>2]<<23;
   eax=Math.min(Math.clz32(t),5);ecx=t<<Math.min(eax+1,5);esp+=8;
}
function f10009690(){throw Error("NGI depth buffer full");}
// NGI's untextured spans (10006e70 + 10006f80), specifically the normal
// 8-bit palette and 10105670 filler. Other palettes remain in the guest.
// Alignment matters: leading bytes use the first sample, a complete group
// of four uses the next sample, even when the destination starts aligned.
function f10006f80(){
 const o=V(ecx)>>2,display=I[o+74],d=V(display)>>2;
 if(I[o+80]){I[o+80]=0;I[d+34]++;B[(d<<2)+75]=12}
 const row=I[d+78+4*I[o+86]],count=I[o+105],table=I[V(I[d+22]+80)>>2];
 const color=I[o+84],origin=I[o+95],shade=I[o+99],slope=I[o+100];
 for(let i=0,p=o+0x5508/4;i<count;i++,p+=16){
    const start=I[p],len=I[p+1]-start+1,screen=row+start;
    const colors=ecx+0xa4f0+(start&~3),q=V(colors)>>2;
    I[p+3]=colors;I[p+4]=screen;I[p+6]=len;
    let light=(shade+Math.imul(start-origin,slope))|0;
    let z=q;
    for(let j=0;j<len;j+=4) {
       I[z++]=B[V(table+color+((light>>8)&~255))];
       light=(light+4*slope)|0;
    }
    I[z]=I[z-1];
    let dest=V(screen),n=len,k=q;
    while((dest&3)&&n>0){B[dest++]=I[q];n--}
    if(n>=4) {
       k++;
       while(n>=4){
          I[dest>>2]=Math.imul(I[k++],0x01010101);
          dest+=4;n-=4;
       }
    }
    while(n>0){B[dest++]=I[k];n--}
    edx=colors+4*(k-q+1);
 }
 esp+=4;eax=count;ecx=0x10105670;
}

function f10002ed0(){let pc=268447440,t=0,tmp=0; for(;;)switch(pc){
case 0x10002ed0:
I[V(esp-=4)>>2]=ebp;
ebp=esp;
esp=(t=((esp)&(-0x8))|0);
eax=I[V(0x10025058)>>2];
esp=(t=((esp)-(0x60))|0);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
ebp=ecx;
esi=(t=((esi)^(esi))|0);
I[V(esp-=4)>>2]=edi;
t=(eax)-(esi);
I[V(ebp+0x13c)>>2]=esi;
if(!t){pc=0x10002efa;continue;}
eax=(esp+0x28);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=268447482; f10005730();
case 0x10002efa:
eax=I[V(ebp+0x4e0)>>2];
I[V(esp+0x18)>>2]=esi;
t=(eax)-(esi);
if(t<=0){pc=0x10003396;continue;}
ebx=(t=((ebx)^(ebx))|0);
I[V(esp+0x14)>>2]=0x10;
if(true){pc=0x10002f1a;continue;}
case 0x10002f18:
esi=(t=((esi)^(esi))|0);
case 0x10002f1a:
edx=I[V(esp+0x14)>>2];
I[V(ebp+0x130)>>2]=0x3;
I[V(ebp+0x148)>>2]=esi;
I[V(esp+0x1c)>>2]=esi;
I[V(esp+0x20)>>2]=edx;
ecx=(ebp+0x328);
eax=(ebp+0x1c0);
case 0x10002f42:
esi=I[V(ebp+0x4dc)>>2];
edi=I[V(ebp+0x4d4)>>2];
esi=I[V(edx+esi-0x10)>>2];
esi=(t=((esi)<<(0x4))|0);
edi=I[V(edi+esi)>>2];
I[V(eax-0x4)>>2]=edi;
edi=I[V(ebp+0x4d4)>>2];
edi=I[V(edi+esi+0x4)>>2];
I[V(eax)>>2]=edi;
edi=I[V(ebp+0x4d4)>>2];
edi=I[V(edi+esi+0x8)>>2];
I[V(eax+0x4)>>2]=edi;
edi=I[V(ebp+0x4dc)>>2];
edx=I[V(edx+edi)>>2];
edi=I[V(ebp+0x4d8)>>2];
I[V(esp+0x24)>>2]=edx;
edx=(t=((edx)<<(0x4))|0);
fp[top+1]=F[V(edi+edx)>>2];top++;
edi=(t=((edi)^(edi))|0);
F[V(eax+0x18)>>2]=fp[top];
F[V(eax+0x14)>>2]=fp[top];
F[V(eax+0x10)>>2]=fp[top];top--;
I[V(ecx+0x4)>>2]=edi;
I[V(ecx)>>2]=edi;
I[V(ecx-0x4)>>2]=edi;
edi=I[V(ebp+0x4dc)>>2];
t=(I[V(ebx+edi+0x1c)>>2])-(0x0);
if(!t){pc=0x10002ff1;continue;}
edi=I[V(ebp+0x4d4)>>2];
t=(I[V(edi+esi+0xc)>>2])-(0x0);
if(!t){pc=0x10002ff1;continue;}
esi=I[V(esp+0x24)>>2];
edi=I[V(ebp+0x4d8)>>2];
esi=(t=((esi)+(1))|0);
I[V(ebp+0x148)>>2]=0x1;
esi=(t=((esi)<<(0x4))|0);
esi=I[V(esi+edi)>>2];
I[V(ecx-0x4)>>2]=esi;
esi=I[V(ebp+0x4d8)>>2];
esi=I[V(esi+edx+0x14)>>2];
I[V(ecx)>>2]=esi;
esi=I[V(ebp+0x4d8)>>2];
edx=I[V(esi+edx+0x18)>>2];
I[V(ecx+0x4)>>2]=edx;
case 0x10002ff1:
esi=I[V(esp+0x1c)>>2];
edx=I[V(esp+0x20)>>2];
edi=I[V(ebp+0x130)>>2];
esi=(t=((esi)+(1))|0);
edx=(t=((edx)+(0x4))|0);
eax=(t=((eax)+(0x20))|0);
ecx=(t=((ecx)+(0x10))|0);
t=(esi)-(edi);
I[V(esp+0x1c)>>2]=esi;
I[V(esp+0x20)>>2]=edx;
if(t<0){pc=0x10002f42;continue;}
eax=I[V(ebp+0x4dc)>>2];
edx=I[V(esp+0x18)>>2];
edi=I[V(esp+0x14)>>2];
esi=I[V(ebp+0x4e0)>>2];
ecx=I[V(ebx+eax+0xc)>>2];
edx=(t=((edx)+(1))|0);
ebx=(t=((ebx)+(0x20))|0);
edi=(t=((edi)+(0x20))|0);
t=(edx)-(esi);
I[V(esp+0x18)>>2]=edx;
I[V(esp+0x14)>>2]=edi;
if(t>=0){pc=0x10003225;continue;}
edx=I[V(ebx+eax+0xc)>>2];
t=(ecx&0x38000000);
if(!t){pc=0x10003225;continue;}
t=(edx&0x18000000);
if(!t){pc=0x10003225;continue;}
t=(edx&0x4000000);
if(!t){pc=0x10003225;continue;}
t=(edx&0x10000000);
if(!t){pc=0x10003161;continue;}
esi=(ebp+0x1fc);
edi=(ebp+0x21c);
ecx=0x8;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=(ebp+0x344);
ecx=(ebp+0x354);
edx=esi;
edi=I[V(edx)>>2];
I[V(ecx)>>2]=edi;
edi=I[V(edx+0x4)>>2];
I[V(ecx+0x4)>>2]=edi;
edi=I[V(edx+0x8)>>2];
I[V(ecx+0x8)>>2]=edi;
edi=I[V(ebp+0x4d8)>>2];
edx=I[V(edx+0xc)>>2];
I[V(ebp+0x34c)>>2]=0x0;
I[V(ecx+0xc)>>2]=edx;
ecx=I[V(ebx+eax+0x8)>>2];
edx=I[V(ebp+0x4d4)>>2];
I[V(ebp+0x348)>>2]=0x0;
ecx=(t=((ecx)<<(0x4))|0);
ecx=(t=((ecx)+(edx))|0);
I[V(esi)>>2]=0x0;
edx=I[V(ecx)>>2];
I[V(ebp+0x1fc)>>2]=edx;
edx=I[V(ecx+0x4)>>2];
I[V(ebp+0x200)>>2]=edx;
edx=I[V(ecx+0x8)>>2];
I[V(ebp+0x204)>>2]=edx;
edx=I[V(ebx+eax+0x18)>>2];
I[V(esp+0x24)>>2]=edx;
edx=(t=((edx)<<(0x4))|0);
edx=(t=((edx)+(edi))|0);
t=(I[V(ebx+eax+0x1c)>>2])-(0x0);
fp[top+1]=F[V(edx)>>2];top++;
F[V(ebp+0x218)>>2]=fp[top];
F[V(ebp+0x214)>>2]=fp[top];
F[V(ebp+0x210)>>2]=fp[top];top--;
if(!t){pc=0x10003204;continue;}
eax=I[V(ecx+0xc)>>2];
I[V(ebp+0x148)>>2]=0x1;
t=(eax&eax);
if(!t){pc=0x10003204;continue;}
eax=I[V(esp+0x24)>>2];
eax=(t=((eax)+(1))|0);
eax=(t=((eax)<<(0x4))|0);
ecx=I[V(eax+edi)>>2];
eax=I[V(edx+0x14)>>2];
I[V(esi)>>2]=ecx;
ecx=I[V(edx+0x18)>>2];
I[V(ebp+0x348)>>2]=eax;
I[V(ebp+0x34c)>>2]=ecx;
if(true){pc=0x10003204;continue;}
case 0x10003161:
ecx=I[V(ebx+eax+0x8)>>2];
edx=I[V(ebp+0x4d4)>>2];
ecx=(t=((ecx)<<(0x4))|0);
ecx=(t=((ecx)+(edx))|0);
esi=I[V(ebx+eax+0x18)>>2];
edi=I[V(ebp+0x4d8)>>2];
I[V(ebp+0x35c)>>2]=0x0;
edx=I[V(ecx)>>2];
I[V(ebp+0x358)>>2]=0x0;
I[V(ebp+0x21c)>>2]=edx;
edx=I[V(ecx+0x4)>>2];
I[V(ebp+0x220)>>2]=edx;
edx=I[V(ecx+0x8)>>2];
I[V(ebp+0x224)>>2]=edx;
edx=esi;
edx=(t=((edx)<<(0x4))|0);
edx=(t=((edx)+(edi))|0);
t=(I[V(ebx+eax+0x1c)>>2])-(0x0);
I[V(ebp+0x354)>>2]=0x0;
fp[top+1]=F[V(edx)>>2];top++;
F[V(ebp+0x238)>>2]=fp[top];
F[V(ebp+0x234)>>2]=fp[top];
F[V(ebp+0x230)>>2]=fp[top];top--;
if(!t){pc=0x10003204;continue;}
eax=I[V(ecx+0xc)>>2];
I[V(ebp+0x148)>>2]=0x1;
t=(eax&eax);
if(!t){pc=0x10003204;continue;}
ecx=I[V(edx+0x14)>>2];
edx=I[V(edx+0x18)>>2];
esi=(t=((esi)+(1))|0);
I[V(ebp+0x358)>>2]=ecx;
esi=(t=((esi)<<(0x4))|0);
I[V(ebp+0x35c)>>2]=edx;
eax=I[V(esi+edi)>>2];
I[V(ebp+0x354)>>2]=eax;
case 0x10003204:
edx=I[V(esp+0x18)>>2];
eax=I[V(esp+0x14)>>2];
edx=(t=((edx)+(1))|0);
ebx=(t=((ebx)+(0x20))|0);
eax=(t=((eax)+(0x20))|0);
I[V(ebp+0x130)>>2]=0x4;
I[V(esp+0x18)>>2]=edx;
I[V(esp+0x14)>>2]=eax;
case 0x10003225:
ecx=ebp;
I[V(esp-=4)>>2]=268448300; f100033a0();
t=((eax>>0&255)<<24);
if(!t){pc=0x10003384;continue;}
eax=I[V(0x10025058)>>2];
t=(eax&eax);
if(!t){pc=0x10003354;continue;}
eax=I[V(esp+0x68)>>2];
eax=(t=((eax)-(0x0))|0);
if(!t){pc=0x10003305;continue;}
eax=(t=((eax)-(1))|0);
if(!t){pc=0x100032b0;continue;}
eax=(t=((eax)-(1))|0);
if(t){pc=0x10003354;continue;}
eax=I[V(ebp+0x130)>>2];
ecx=(t=((ecx)^(ecx))|0);
t=(eax&eax);
if(t<=0){pc=0x10003354;continue;}
eax=(ebp+0x1bc);
case 0x1000326e:
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax+0x4)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
ecx=(t=((ecx)+(1))|0);
eax=(t=((eax)+(0x20))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+dv.getFloat64(V(esp+0x38),true);
F[V(eax-0x14)>>2]=fp[top];top--;
fp[top+1]=F[V(eax-0x20)>>2];top++;
fp[top+1]=F[V(eax-0x1c)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x48),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x40),true);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+dv.getFloat64(V(esp+0x50),true);
F[V(eax-0x10)>>2]=fp[top];top--;
t=(ecx)-(I[V(ebp+0x130)>>2]);
if(t<0){pc=0x1000326e;continue;}
if(true){pc=0x10003354;continue;}
case 0x100032b0:
eax=I[V(ebp+0x130)>>2];
ecx=(t=((ecx)^(ecx))|0);
t=(eax&eax);
if(t<=0){pc=0x10003354;continue;}
eax=(ebp+0x1c4);
case 0x100032c6:
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax-0x8)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
ecx=(t=((ecx)+(1))|0);
eax=(t=((eax)+(0x20))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+dv.getFloat64(V(esp+0x38),true);
F[V(eax-0x1c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax-0x20)>>2];top++;
fp[top+1]=F[V(eax-0x28)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x40),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x48),true);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+dv.getFloat64(V(esp+0x50),true);
F[V(eax-0x18)>>2]=fp[top];top--;
t=(ecx)-(I[V(ebp+0x130)>>2]);
if(t<0){pc=0x100032c6;continue;}
if(true){pc=0x10003354;continue;}
case 0x10003305:
eax=I[V(ebp+0x130)>>2];
ecx=(t=((ecx)^(ecx))|0);
t=(eax&eax);
if(t<=0){pc=0x10003354;continue;}
eax=(ebp+0x1c4);
case 0x10003317:
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax-0x4)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
ecx=(t=((ecx)+(1))|0);
eax=(t=((eax)+(0x20))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+dv.getFloat64(V(esp+0x38),true);
F[V(eax-0x1c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax-0x20)>>2];top++;
fp[top+1]=F[V(eax-0x24)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x40),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x48),true);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+dv.getFloat64(V(esp+0x50),true);
F[V(eax-0x18)>>2]=fp[top];top--;
t=(ecx)-(I[V(ebp+0x130)>>2]);
if(t<0){pc=0x10003317;continue;}
case 0x10003354:
ecx=ebp;
I[V(esp-=4)>>2]=268448603; f10004eb0();
eax=I[V(0x10025058)>>2];
ecx=ebp;
t=(eax&eax);
if(!t){pc=0x1000336d;continue;}
giveBack(0x10003366);
if(true){pc=0x10003384;continue;}
case 0x1000336d:
I[V(esp-=4)>>2]=268448626; f10004f60();
ecx=ebp;
I[V(esp-=4)>>2]=268448633; f10005bf0();
t=((eax>>0&255)<<24);
if(!t){pc=0x10003384;continue;}
ecx=ebp;
if(!direct(0x10006420)) giveBack(0x1000337f);I[V(esp-=4)>>2]=268448644; f10006420();
case 0x10003384:
eax=I[V(esp+0x18)>>2];
ecx=I[V(ebp+0x4e0)>>2];
t=(eax)-(ecx);
if(t<0){pc=0x10002f18;continue;}
case 0x10003396:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=ebp;
ebp=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f10002420(){let pc=268444704,t=0,tmp=0; for(;;)switch(pc){
case 0x10002420:
esp=(t=((esp)-(0xac))|0);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
ebp=I[V(esp+0xb8)>>2];
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
ebx=(t=((ebx)^(ebx))|0);
edi=I[V(ebp+0x120)>>2];
t=(edi)-(ebx);
if(!t){pc=0x1000256e;continue;}
t=(I[V(0x1002918c)>>2])-(0x2);
if(t){pc=0x1000256e;continue;}
t=(I[V(esp+0xcc)>>2])-(-0x1);
if(!t){pc=0x1000256e;continue;}
esi=I[V(edi)>>2];
eax=(esp+0x1c);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edi;
giveBack(0x10002464);
ecx=(esp+0x20);
edx=(ebp+0x30);
eax=I[V(esp+0xcc)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edi;
giveBack(0x10002479);
ecx=I[V(ebp+0x120)>>2];
I[V(ebp+0x120)>>2]=ebx;
eax=I[V(esp+0x2c)>>2];
I[V(esp+0x14)>>2]=ecx;
t=(eax)-(ebx);
I[V(esp+0x18)>>2]=ebx;
if(t<=0){pc=0x10002557;continue;}
I[V(esp+0x10)>>2]=ebx;
case 0x100024a0:
edx=I[V(esp+0x28)>>2];
ecx=I[V(esp+0x10)>>2];
edi=I[V(esp+0x38)>>2];
eax=(esp+0x40);
esi=(edx+ecx+0x10);
ebx=0x3;
case 0x100024b9:
ecx=I[V(esi-0x10)>>2];
ebp=I[V(esp+0x20)>>2];
edx=ecx;
esi=(t=((esi)+(0x4))|0);
edx=(t=((edx)<<(0x4))|0);
edx=(t=((edx)+(ebp))|0);
eax=(t=((eax)+(0x20))|0);
ebp=I[V(edx)>>2];
I[V(eax-0x24)>>2]=ebp;
ebp=I[V(edx+0x4)>>2];
I[V(eax-0x20)>>2]=ebp;
edx=I[V(edx+0x8)>>2];
I[V(eax-0x1c)>>2]=edx;
edx=I[V(edi+8*ecx)>>2];
I[V(eax-0x18)>>2]=edx;
ecx=I[V(edi+8*ecx+0x4)>>2];
edx=I[V(esp+0x24)>>2];
I[V(eax-0x14)>>2]=ecx;
ecx=I[V(esi-0x4)>>2];
ecx=(t=((ecx)<<(0x4))|0);
ecx=(t=((ecx)+(edx))|0);
ebx=(t=((ebx)-(1))|0);
edx=I[V(ecx)>>2];
I[V(eax-0x10)>>2]=edx;
edx=I[V(ecx+0x4)>>2];
I[V(eax-0xc)>>2]=edx;
ecx=I[V(ecx+0x8)>>2];
I[V(eax-0x8)>>2]=ecx;
if(t){pc=0x100024b9;continue;}
edx=I[V(esp+0xd4)>>2];
eax=I[V(esp+0xd0)>>2];
ecx=I[V(esp+0xcc)>>2];
ebp=I[V(esp+0xc0)>>2];
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
edx=(esp+0x48);
I[V(esp-=4)>>2]=0x3;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=268444983; f10002420();
eax=I[V(esp+0x18)>>2];
edx=I[V(esp+0x10)>>2];
ecx=I[V(esp+0x2c)>>2];
eax=(t=((eax)+(1))|0);
edx=(t=((edx)+(0x20))|0);
t=(eax)-(ecx);
I[V(esp+0x18)>>2]=eax;
I[V(esp+0x10)>>2]=edx;
if(t<0){pc=0x100024a0;continue;}
case 0x10002557:
eax=I[V(esp+0x14)>>2];
I[V(ebp+0x120)>>2]=eax;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xac))|0);
esp+=28;return;
case 0x1000256e:
esi=I[V(ebp+0x118)>>2];
t=(esi)-(ebx);
if(t){pc=0x100025b8;continue;}
I[V(esp-=4)>>2]=0xa8f0;
giveBack(0x1000257d);
esi=eax;
esp=(t=((esp)+(0x4))|0);
t=(esi)-(ebx);
if(!t){pc=0x100025b6;continue;}
I[V(esi+0x128)>>2]=ebp;
I[V(esi)>>2]=0x100230fc;
I[V(ebp+0x118)>>2]=esi;
ecx=(t=((ecx)^(ecx))|0);
edi=(esi+0x10);
case 0x100025a2:
eax=(ecx+0x20);
ecx=(t=((ecx)+(1))|0);
edx=eax>>31;
I[V(edi)>>2]=eax;
I[V(edi+0x4)>>2]=edx;
edi=(t=((edi)+(0x20))|0);
t=(ecx)-(0x9);
if(t<0){pc=0x100025a2;continue;}
if(true){pc=0x100025b8;continue;}
case 0x100025b6:
esi=(t=((esi)^(esi))|0);
case 0x100025b8:
eax=I[V(esp+0xd0)>>2];
edi=I[V(esp+0xd4)>>2];
t=(eax)-(ebx);
I[V(esi+0x4ac)>>2]=edi;
I[V(esi+0x144)>>2]=ebx;
I[V(esi+0x150)>>2]=ebx;
I[V(esi+0x4b0)>>2]=eax;
if(!t){pc=0x10002601;continue;}
edx=I[V(eax+0x10)>>2];
ecx=(t=((ecx)^(ecx))|0);
t=(edx)-(ebx);
edx=I[V(eax+0x14)>>2];
ecx=(ecx&~255)|(((+(t!==0))&255)<<0);
edx=(t=((edx)&(-16777217))|0);
I[V(esi+0x144)>>2]=ecx;
I[V(esi+0x150)>>2]=edx;
case 0x10002601:
eax=I[V(esp+0xcc)>>2];
I[V(esi+0x140)>>2]=0x1;
t=(eax)-(-0x1);
I[V(esi+0x134)>>2]=ebx;
I[V(esi+0x12c)>>2]=eax;
I[V(esi+0x14c)>>2]=ebx;
I[V(esi+0x148)>>2]=ebx;
if(!t){pc=0x10002641;continue;}
eax=I[V(esi+0x128)>>2];
t=(I[V(eax+0x120)>>2])-(ebx);
if(!t){pc=0x10002641;continue;}
ebx=(ebx&~255)|(((0x1)&255)<<0);
if(true){pc=0x10002643;continue;}
case 0x10002641:
ebx=(ebx&~255)|((((t=(((ebx>>0&255))^((ebx>>0&255)))|0))&255)<<0);
case 0x10002643:
edi=(t=((edi)&(0x100))|0);
I[V(esp+0x14)>>2]=edi;
if(!t){pc=0x10002660;continue;}
ecx=I[V(esp+0xc4)>>2];
I[V(esp-=4)>>2]=ecx;
ecx=esi;
giveBack(0x10002659);
if(true){pc=0x100026b5;continue;}
case 0x10002660:
ecx=I[V(esp+0xc8)>>2];
edi=I[V(esp+0xc4)>>2];
t=(ecx)-(0x4);
if(t<0){pc=0x100026a8;continue;}
edx=ecx;
eax=(ecx-0x2);
edx=(t=((edx)<<(0x5))|0);
eax=(t=((eax)<<(0x5))|0);
edx=(t=((edx)+(edi))|0);
fp[top+1]=F[V(eax+edi)>>2];top++;
tmp=F[V(edx-0x20)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x100026a8;continue;}
fp[top+1]=F[V(edx-0x3c)>>2];top++;
tmp=F[V(edx-0x1c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x100026a8;continue;}
fp[top+1]=F[V(edx-0x38)>>2];top++;
tmp=F[V(edx-0x18)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x100026a8;continue;}
ecx=(t=((ecx)-(1))|0);
case 0x100026a8:
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edi;
ecx=esi;
if(!direct(0x10015220)) giveBack(0x100026ac);I[V(esp-=4)>>2]=268445361; f10015220();
edi=I[V(esp+0x14)>>2];
case 0x100026b5:
ecx=esi;
I[V(esp-=4)>>2]=268445372; f10005350();
t=((eax>>0&255)<<24);
if(!t){pc=0x10002875;continue;}
t=(I[V(esp+0xd4)>>2]&0x10000);
if(!t){pc=0x10002789;continue;}
ecx=esi;
I[V(esp-=4)>>2]=268445404; f100033a0();
t=((eax>>0&255)<<24);
if(!t){pc=0x10002875;continue;}
ecx=esi;
I[V(esp-=4)>>2]=268445419; f10004eb0();
edi=I[V(esi+0x130)>>2];
ecx=edi;
ecx=(t=((ecx)<<(0x5))|0);
fp[top+1]=F[V(ecx+esi+0x19c)>>2];top++;
eax=round(fp[top--]);
edx=(edi+0xd);
ebp=eax;
edx=(t=((edx)<<(0x5))|0);
fp[top+1]=F[V(edx+esi)>>2];top++;
eax=round(fp[top--]);
t=(edi&edi);
I[V(esp+0x18)>>2]=eax;
if(t<=0){pc=0x10002875;continue;}
eax=I[V(esi+0x150)>>2];
ecx=I[V(esi+0x128)>>2];
I[V(esp+0x14)>>2]=eax;
I[V(esp+0x1c)>>2]=ecx;
esi=(t=((esi)+(0x1c0))|0);
I[V(esp+0x10)>>2]=edi;
case 0x1000273c:
fp[top+1]=F[V(esi-0x4)>>2];top++;
eax=round(fp[top--]);
fp[top+1]=F[V(esi)>>2];top++;
edi=eax;
eax=round(fp[top--]);
edx=I[V(esp+0x18)>>2];
ecx=I[V(esp+0x1c)>>2];
ebx=eax;
eax=I[V(esp+0x14)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=edi;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=-0x1;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
giveBack(0x10002763);
esi=(t=((esi)+(0x20))|0);
ebp=edi;
eax=I[V(esp+0x10)>>2];
I[V(esp+0x18)>>2]=ebx;
eax=(t=((eax)-(1))|0);
I[V(esp+0x10)>>2]=eax;
if(t){pc=0x1000273c;continue;}
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xac))|0);
esp+=28;return;
case 0x10002789:
t=((ebx>>0&255)<<24);
if(!t){pc=0x100027ec;continue;}
ecx=esi;
I[V(esp-=4)>>2]=268445588; f100033a0();
t=((eax>>0&255)<<24);
if(!t){pc=0x10002875;continue;}
ecx=esi;
I[V(esp-=4)>>2]=268445603; f10004eb0();
ecx=esi;
ebx=(ebx&~255)|((((t=(((ebx>>0&255))^((ebx>>0&255)))|0))&255)<<0);
I[V(esp-=4)>>2]=268445612; f10005210();
t=((eax>>0&255)<<24);
if(t){pc=0x100027d0;continue;}
eax=I[V(ebp+0x58)>>2];
t=(eax&eax);
if(!t){pc=0x100027c7;continue;}
eax=I[V(0x10025058)>>2];
t=(eax&eax);
if(t){pc=0x100027c7;continue;}
ecx=ebp;
if(!direct(0x10001350)) giveBack(0x100027c2);I[V(esp-=4)>>2]=268445639; f10001350();
case 0x100027c7:
ecx=esi;
if(!direct(0x10002d70)) giveBack(0x100027c9);I[V(esp-=4)>>2]=268445646; f10002d70();
ebx=(ebx&~255)|((((eax>>0&255))&255)<<0);
case 0x100027d0:
t=((ebx>>0&255)<<24);
if(!t){pc=0x10002875;continue;}
ecx=esi;
I[V(esp-=4)>>2]=268445663; f10002ed0();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xac))|0);
esp+=28;return;
case 0x100027ec:
t=(I[V(esp+0xcc)>>2])-(-0x1);
if(t){pc=0x1000280b;continue;}
eax=I[V(ebp+0x120)>>2];
t=(eax&eax);
if(!t){pc=0x1000280b;continue;}
t=(edi&edi);
if(t){pc=0x1000280b;continue;}
ecx=esi;
I[V(esp-=4)>>2]=268445707; f10008450();
case 0x1000280b:
ecx=esi;
I[V(esp-=4)>>2]=268445714; f100033a0();
t=((eax>>0&255)<<24);
if(!t){pc=0x10002875;continue;}
eax=I[V(0x10025058)>>2];
t=(eax&eax);
if(!t){pc=0x10002826;continue;}
ecx=esi;
I[V(esp-=4)>>2]=268445734; f10008520();
case 0x10002826:
ecx=esi;
I[V(esp-=4)>>2]=268445741; f10004eb0();
ecx=esi;
ebx=(ebx&~255)|((((t=(((ebx>>0&255))^((ebx>>0&255)))|0))&255)<<0);
I[V(esp-=4)>>2]=268445750; f10005210();
t=((eax>>0&255)<<24);
if(t){pc=0x1000286a;continue;}
eax=I[V(0x10025058)>>2];
t=(eax&eax);
if(!t){pc=0x1000284c;continue;}
ecx=esi;
giveBack(0x10002845);
if(true){pc=0x1000286a;continue;}
case 0x1000284c:
eax=I[V(ebp+0x58)>>2];
t=(eax&eax);
if(!t){pc=0x10002861;continue;}
ecx=ebp;
if(!direct(0x10001350)) giveBack(0x10002855);I[V(esp-=4)>>2]=268445786; f10001350();
ecx=esi;
I[V(esp-=4)>>2]=268445793; f10004f60();
case 0x10002861:
ecx=esi;
I[V(esp-=4)>>2]=268445800; f10005bf0();
ebx=(ebx&~255)|((((eax>>0&255))&255)<<0);
case 0x1000286a:
t=((ebx>>0&255)<<24);
if(!t){pc=0x10002875;continue;}
ecx=esi;
if(!direct(0x10006420)) giveBack(0x10002870);I[V(esp-=4)>>2]=268445813; f10006420();
case 0x10002875:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xac))|0);
esp+=28;return;
default:throw Error("unreachable");}}
function f10014f30(){let pc=268521264,t=0,tmp=0; for(;;)switch(pc){
case 0x10014f30:
eax=I[V(esp+0x8)>>2];
I[V(esp-=4)>>2]=ebx;
ebx=(t=((ebx)^(ebx))|0);
t=(eax)-(ebx);
if(!t){pc=0x10014fe2;continue;}
ecx=I[V(eax+0x4)>>2];
eax=I[V(esp+0x8)>>2];
edx=I[V(esp+0x1c)>>2];
t=((edx>>0&255)&0x8);
I[V(eax+0x58)>>2]=ecx;
if(!t){pc=0x10014f5d;continue;}
B[V(eax+0x92)]=0x1;
ebx=I[V(esp)>>2];esp+=4;
esp+=28;return;
case 0x10014f5d:
t=((edx>>0&255)&0x10);
if(!t){pc=0x10014f6d;continue;}
B[V(eax+0x92)]=0x2;
ebx=I[V(esp)>>2];esp+=4;
esp+=28;return;
case 0x10014f6d:
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=F[V(0x100232c0)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
B[V(eax+0x92)]=(ebx>>0&255);
eax=I[V(esp+0x18)>>2];
I[V(ecx+0xc)>>2]=eax;
I[V(ecx+0x4)>>2]=edx;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x10014fb0;continue;}
fp[top+1]=F[V(esp+0x14)>>2];top++;
tmp=F[V(0x100232c0)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x10014fb0;continue;}
I[V(ecx+0x8)>>2]=0x1;
I[V(ecx+0x20)>>2]=ebx;
I[V(ecx+0x1c)>>2]=ebx;
ebx=I[V(esp)>>2];esp+=4;
esp+=28;return;
case 0x10014fb0:
fp[top+1]=F[V(esp+0x14)>>2];top++;
fp[top]=fp[top]-F[V(esp+0x10)>>2];
fp[top+1]=F[V(esp+0x10)>>2];top++;
fp[top+1]=F[V(esp+0x14)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=F[V(0x100232c4)>>2]/fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
I[V(ecx+0x8)>>2]=ebx;
I[V(ecx+0x20)>>2]=ebx;
I[V(ecx+0x1c)>>2]=ebx;
F[V(ecx+0x10)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx+0x14)>>2]=fp[top];top--;
F[V(ecx+0x18)>>2]=fp[top];top--;
ebx=I[V(esp)>>2];esp+=4;
esp+=28;return;
case 0x10014fe2:
eax=I[V(esp+0x8)>>2];
I[V(eax+0x58)>>2]=ebx;
B[V(eax+0x92)]=(ebx>>0&255);
ebx=I[V(esp)>>2];esp+=4;
esp+=28;return;
default:throw Error("unreachable");}}
function f10005730(){let pc=268457776,t=0,tmp=0; for(;;)switch(pc){
case 0x10005730:
esp=(t=((esp)-(0x38))|0);
fp[top+1]=F[V(ecx+0x1b4)>>2];top++;
fp[top+1]=F[V(ecx+0x1b0)>>2];top++;
fp[top]=Math.abs(fp[top]);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=Math.abs(fp[top]);
dv.setFloat64(V(esp+0x30),fp[top],true);top--;
tmp=dv.getFloat64(V(esp+0x30),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
edi=I[V(esp+0x4c)>>2];
ebp=0x1;
eax=(eax&~65535)|(((sw)&65535)<<0);
I[V(edi+0x40)>>2]=0x0;
t=((eax>>8&255)&0x1);
if(!t){pc=0x10005775;continue;}
top--;
fp[top+1]=dv.getFloat64(V(esp+0x40),true);top++;
I[V(edi+0x40)>>2]=ebp;
case 0x10005775:
fp[top+1]=F[V(ecx+0x1b8)>>2];top++;
fp[top]=Math.abs(fp[top]);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1000578f;continue;}
I[V(edi+0x40)>>2]=0x2;
case 0x1000578f:
edx=I[V(ecx+0x138)>>2];
esi=(t=((esi)^(esi))|0);
t=(edx)-(0x4);
eax=0x2;
if(t){pc=0x10005902;continue;}
fp[top+1]=F[V(ecx+0x3ec)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x42c)>>2];
fp[top+1]=F[V(ecx+0x3f0)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x430)>>2];
fp[top+1]=F[V(ecx+0x3f4)>>2];top++;
esi=(ecx+0x3f0);
ebp=(t=((ebp)^(ebp))|0);
fp[top]=fp[top]-F[V(ecx+0x434)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x10)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x18)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x28)>>2]=fp[top];top--;
I[V(esp+0x30)>>2]=ebp;
edi=(t=((edi)^(edi))|0);
fp[top]=fp[top]*F[V(esp+0x18)>>2];
fp[top+1]=F[V(esp+0x28)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x28)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
fp[top-1]=fp[top-1]+fp[top-0];top--;
F[V(esp+0x40)>>2]=fp[top];top--;
case 0x10005805:
ebx=(edi+0x1);
eax=ebx;
edx=eax>>31;
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
eax=(t=((eax)&(0x3))|0);
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
eax=(t=((eax)<<(0x5))|0);
eax=(t=((eax)+(ecx))|0);
fp[top+1]=F[V(eax+0x3ec)>>2];top++;
fp[top+1]=F[V(eax+0x3f0)>>2];top++;
fp[top+1]=F[V(eax+0x3f4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(esi-0x4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(esi)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(esi+0x4)>>2];
fp[top+1]=fp[top-1];top++;
fp[top+1]=fp[top-2];top++;
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0x14)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x20)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
fp[top+1]=F[V(esp+0x20)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
fp[top+1]=F[V(esp+0x14)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esp+0x28)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esp+0x20)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-5]=fp[top-5]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-3]=fp[top-3]+fp[top-0];top--;
F[V(esp+0x38)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x10)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x40)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=F[V(esp+0x30)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x100058b2;continue;}
F[V(esp+0x30)>>2]=fp[top];top--;
ebp=edi;
if(true){pc=0x100058b4;continue;}
case 0x100058b2:
top--;
case 0x100058b4:
eax=I[V(esp+0x14)>>2];
edx=I[V(esp+0x20)>>2];
F[V(esp+0x10)>>2]=fp[top];top--;
I[V(esp+0x18)>>2]=eax;
eax=I[V(esp+0x38)>>2];
edi=ebx;
esi=(t=((esi)+(0x20))|0);
t=(edi)-(0x4);
I[V(esp+0x28)>>2]=edx;
I[V(esp+0x40)>>2]=eax;
if(t<0){pc=0x10005805;continue;}
eax=(ebp+0x3);
edi=I[V(esp+0x4c)>>2];
edx=eax>>31;
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
eax=(t=((eax)&(0x3))|0);
eax=(t=((eax)^(edx))|0);
esi=eax;
eax=(ebp+0x1);
esi=(t=((esi)-(edx))|0);
edx=eax>>31;
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
eax=(t=((eax)&(0x3))|0);
eax=(t=((eax)^(edx))|0);
eax=(t=((eax)-(edx))|0);
case 0x10005902:
edx=I[V(edi+0x40)>>2];
edx=(t=((edx)-(0x0))|0);
if(!t){pc=0x100059c1;continue;}
edx=(t=((edx)-(1))|0);
if(!t){pc=0x10005977;continue;}
edx=(t=((edx)-(1))|0);
if(t){pc=0x10005a33;continue;}
edi=ebp;
ebx=esi;
edi=(t=((edi)<<(0x5))|0);
I[V(esp+0x40)>>2]=ebx;
edi=(t=((edi)+(ecx))|0);
ebx=eax;
edx=esi;
fp[top+1]=F[V(edi+0x3ec)>>2];top++;
fp[top+1]=F[V(edi+0x3f0)>>2];top++;
ebx=(t=((ebx)<<(0x5))|0);
edx=(t=((edx)<<(0x5))|0);
fp[top+1]=F[V(ebx+ecx+0x3ec)>>2];top++;
fp[top+1]=F[V(ebx+ecx+0x3f0)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+ecx+0x3ec)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ecx+0x3ec)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+ecx+0x3f0)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+ecx+0x3f0)>>2];
edi=(ebx+ecx);
edx=(t=((edx)+(ecx))|0);
if(true){pc=0x10005a19;continue;}
case 0x10005977:
edi=ebp;
ebx=esi;
edi=(t=((edi)<<(0x5))|0);
I[V(esp+0x40)>>2]=ebx;
edi=(t=((edi)+(ecx))|0);
ebx=eax;
edx=esi;
fp[top+1]=F[V(edi+0x3ec)>>2];top++;
fp[top+1]=F[V(edi+0x3f4)>>2];top++;
ebx=(t=((ebx)<<(0x5))|0);
edx=(t=((edx)<<(0x5))|0);
fp[top+1]=F[V(ebx+ecx+0x3ec)>>2];top++;
fp[top+1]=F[V(ebx+ecx+0x3f4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+ecx+0x3ec)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ecx+0x3ec)>>2];
edi=(ebx+ecx);
edx=(t=((edx)+(ecx))|0);
if(true){pc=0x10005a09;continue;}
case 0x100059c1:
edi=ebp;
ebx=esi;
edi=(t=((edi)<<(0x5))|0);
I[V(esp+0x40)>>2]=ebx;
edi=(t=((edi)+(ecx))|0);
ebx=eax;
edx=esi;
fp[top+1]=F[V(edi+0x3f0)>>2];top++;
fp[top+1]=F[V(edi+0x3f4)>>2];top++;
ebx=(t=((ebx)<<(0x5))|0);
edx=(t=((edx)<<(0x5))|0);
fp[top+1]=F[V(ebx+ecx+0x3f0)>>2];top++;
fp[top+1]=F[V(ebx+ecx+0x3f4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+ecx+0x3f0)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+ecx+0x3f0)>>2];
edi=(ebx+ecx);
edx=(t=((edx)+(ecx))|0);
case 0x10005a09:
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+0x3f4)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+0x3f4)>>2];
case 0x10005a19:
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x30),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x28),fp[top],true);top--;
edi=I[V(esp+0x4c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x38),fp[top],true);top--;
dv.setFloat64(V(esp+0x40),fp[top],true);top--;
case 0x10005a33:
fp[top+1]=dv.getFloat64(V(esp+0x38),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x40),true);top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
ebp=(t=((ebp)<<(0x5))|0);
eax=(t=((eax)<<(0x5))|0);
fp[top-1]=fp[top-1]-fp[top-0];top--;
ebp=(t=((ebp)+(ecx))|0);
eax=(t=((eax)+(ecx))|0);
esi=(t=((esi)<<(0x5))|0);
fp[top]=dv.getFloat64(V(0x100230e0),true)/fp[top];
edx=(esi+ecx);
ebx=I[V(edi+0x40)>>2];
ebx=(t=((ebx)-(0x0))|0);
fp[top+1]=F[V(ebp+0x3f8)>>2];top++;
fp[top+1]=F[V(eax+0x3f8)>>2];top++;
fp[top+1]=F[V(ebp+0x3fc)>>2];top++;
fp[top+1]=F[V(eax+0x3fc)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+0x3f8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+0x3f8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edx+0x3fc)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edx+0x3fc)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
dv.setFloat64(V(esp+0x20),fp[top],true);
fp[top+1]=dv.getFloat64(V(esp+0x20),true);top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
dv.setFloat64(V(esp+0x20),fp[top],true);
fp[top+1]=dv.getFloat64(V(esp+0x20),true);top++;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
dv.setFloat64(V(esp+0x20),fp[top],true);
fp[top+1]=dv.getFloat64(V(esp+0x20),true);top++;
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
dv.setFloat64(V(esp+0x18),fp[top],true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x40),true);
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
dv.setFloat64(V(esp+0x20),fp[top],true);top--;
fp[top+1]=dv.getFloat64(V(esp+0x18),true);top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x38),true);
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top-7]=fp[top-7]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x40),true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-5]=fp[top-5]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x38),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x20),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x20),true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x20),true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x20),true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
dv.setFloat64(V(esp+0x40),fp[top],true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
dv.setFloat64(V(esp+0x30),fp[top],true);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(esp+0x38),fp[top],true);
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
dv.setFloat64(V(esp+0x28),fp[top],true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
dv.setFloat64(V(edi),fp[top],true);top--;
dv.setFloat64(V(edi+0x8),fp[top],true);top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(edi+0x18),fp[top],true);top--;
dv.setFloat64(V(edi+0x20),fp[top],true);top--;
if(!t){pc=0x10005b92;continue;}
ebx=(t=((ebx)-(1))|0);
if(!t){pc=0x10005b84;continue;}
ebx=(t=((ebx)-(1))|0);
if(t){pc=0x10005be2;continue;}
fp[top+1]=F[V(edx+0x3ec)>>2];top++;
fp[top+1]=F[V(edx+0x3ec)>>2];top++;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x40),true);
fp[top+1]=F[V(edx+0x3f8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x38),true);
fp[top+1]=F[V(edx+0x3f0)>>2];top++;
fp[top+1]=F[V(edx+0x3fc)>>2];top++;
fp[top+1]=F[V(edx+0x3f0)>>2];top++;
if(true){pc=0x10005bc0;continue;}
case 0x10005b84:
fp[top+1]=F[V(edx+0x3ec)>>2];top++;
fp[top+1]=F[V(edx+0x3ec)>>2];top++;
if(true){pc=0x10005b9e;continue;}
case 0x10005b92:
fp[top+1]=F[V(edx+0x3f0)>>2];top++;
fp[top+1]=F[V(edx+0x3f0)>>2];top++;
case 0x10005b9e:
fp[top]=fp[top]*dv.getFloat64(V(esp+0x40),true);
fp[top+1]=F[V(edx+0x3f8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x38),true);
fp[top+1]=F[V(edx+0x3f4)>>2];top++;
fp[top+1]=F[V(edx+0x3fc)>>2];top++;
fp[top+1]=F[V(edx+0x3f4)>>2];top++;
case 0x10005bc0:
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x30),true);
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-5]=fp[top-5]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*dv.getFloat64(V(esp+0x28),true);
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-3]=fp[top-3]-fp[top-0];top--;
fp[top-1]=fp[top-1]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
dv.setFloat64(V(edi+0x10),fp[top],true);top--;
dv.setFloat64(V(edi+0x28),fp[top],true);top--;
case 0x10005be2:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x38))|0);
esp+=8;return;
default:throw Error("unreachable");}}
function f10008520(){let pc=268469536,t=0,tmp=0; for(;;)switch(pc){
case 0x10008520:
esp=(t=((esp)-(0x48))|0);
eax=(esp);
I[V(esp-=4)>>2]=esi;
esi=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=268469552; f10005730();
eax=I[V(esp+0x44)>>2];
eax=(t=((eax)-(0x0))|0);
if(!t){pc=0x10008629;continue;}
eax=(t=((eax)-(1))|0);
if(!t){pc=0x100085b9;continue;}
eax=(t=((eax)-(1))|0);
if(t){pc=0x10008690;continue;}
eax=I[V(esi+0x130)>>2];
ecx=(t=((ecx)^(ecx))|0);
t=(eax&eax);
if(t<=0){pc=0x10008690;continue;}
fp[top+1]=dv.getFloat64(V(esp+0x2c),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x24),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x1c),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x14),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0xc),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x4),true);top++;
eax=(esi+0x1bc);
case 0x10008575:
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
ecx=(t=((ecx)+(1))|0);
eax=(t=((eax)+(0x20))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-0]=fp[top-0]+fp[top-3];
F[V(eax-0x14)>>2]=fp[top];top--;
fp[top+1]=F[V(eax-0x1c)>>2];top++;
fp[top+1]=F[V(eax-0x20)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-5];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-6];
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-0]=fp[top-0]+fp[top-6];
F[V(eax-0x10)>>2]=fp[top];top--;
t=(ecx)-(I[V(esi+0x130)>>2]);
if(t<0){pc=0x10008575;continue;}
top--;
top--;
top--;
top--;
top--;
top--;
esi=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x48))|0);
esp+=4;return;
case 0x100085b9:
eax=I[V(esi+0x130)>>2];
ecx=(t=((ecx)^(ecx))|0);
t=(eax&eax);
if(t<=0){pc=0x10008690;continue;}
fp[top+1]=dv.getFloat64(V(esp+0x2c),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x24),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x1c),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x14),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0xc),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x4),true);top++;
eax=(esi+0x1bc);
case 0x100085e7:
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax+0x8)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-2];
ecx=(t=((ecx)+(1))|0);
eax=(t=((eax)+(0x20))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-0]=fp[top-0]+fp[top-3];
F[V(eax-0x14)>>2]=fp[top];top--;
fp[top+1]=F[V(eax-0x20)>>2];top++;
fp[top+1]=F[V(eax-0x18)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-6];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-5];
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-0]=fp[top-0]+fp[top-6];
F[V(eax-0x10)>>2]=fp[top];top--;
t=(ecx)-(I[V(esi+0x130)>>2]);
if(t<0){pc=0x100085e7;continue;}
top--;
top--;
top--;
top--;
top--;
top--;
esi=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x48))|0);
esp+=4;return;
case 0x10008629:
eax=I[V(esi+0x130)>>2];
ecx=(t=((ecx)^(ecx))|0);
t=(eax&eax);
if(t<=0){pc=0x10008690;continue;}
fp[top+1]=dv.getFloat64(V(esp+0x2c),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x24),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x1c),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x14),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0xc),true);top++;
fp[top+1]=dv.getFloat64(V(esp+0x4),true);top++;
eax=(esi+0x1c4);
case 0x10008653:
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax-0x4)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
ecx=(t=((ecx)+(1))|0);
eax=(t=((eax)+(0x20))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-0]=fp[top-0]+fp[top-3];
F[V(eax-0x1c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax-0x20)>>2];top++;
fp[top+1]=F[V(eax-0x24)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-5];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-6];
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-0]=fp[top-0]+fp[top-6];
F[V(eax-0x18)>>2]=fp[top];top--;
t=(ecx)-(I[V(esi+0x130)>>2]);
if(t<0){pc=0x10008653;continue;}
top--;
top--;
top--;
top--;
top--;
top--;
case 0x10008690:
esi=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x48))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10008450(){let pc=268469328,t=0,tmp=0; for(;;)switch(pc){
case 0x10008450:
esp=(t=((esp)-(0x80))|0);
edx=(esp);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=esi;
esi=ecx;
I[V(esp-=4)>>2]=edi;
I[V(esp-=4)>>2]=edx;
eax=I[V(esi+0x128)>>2];
edx=I[V(esi+0x130)>>2];
I[V(esp-=4)>>2]=edx;
edx=(esi+0x46c);
eax=I[V(eax+0x120)>>2];
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
ecx=I[V(eax)>>2];
if(I[V(ecx+0x24)>>2]!==0x10a02050) giveBack(0x1000847d);I[V(esp-=4)>>2]=0x10008480;f10a02050();
eax=I[V(esi+0x130)>>2];
ebx=(ebx&~255)|((((t=(((ebx>>0&255))^((ebx>>0&255)))|0))&255)<<0);
edx=(t=((edx)^(edx))|0);
t=(eax&eax);
if(t<=0){pc=0x100084cb;continue;}
edi=(esp+0x4c);
ecx=(esi+0x1d4);
case 0x10008498:
fp[top+1]=F[V(edi-0x40)>>2];top++;
fp[top+1]=F[V(edi)>>2];top++;
tmp=F[V(0x100230bc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
fp[top+1]=fp[top-0];top++;
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(ecx+0x4)>>2]=fp[top];top--;
eax=(eax&~65535)|(((sw)&65535)<<0);
F[V(ecx)>>2]=fp[top];top--;
t=((eax>>8&255)&0x40);
F[V(ecx-0x4)>>2]=fp[top];top--;
if(t){pc=0x100084ba;continue;}
ebx=(ebx&~255)|(((0x1)&255)<<0);
case 0x100084ba:
eax=I[V(esi+0x130)>>2];
edx=(t=((edx)+(1))|0);
ecx=(t=((ecx)+(0x20))|0);
edi=(t=((edi)+(0x10))|0);
t=(edx)-(eax);
if(t<0){pc=0x10008498;continue;}
case 0x100084cb:
t=((ebx>>0&255)<<24);
if(!t){pc=0x1000850a;continue;}
eax=I[V(esi+0x130)>>2];
edx=(t=((edx)^(edx))|0);
t=(eax&eax);
I[V(esi+0x148)>>2]=0x1;
if(t<=0){pc=0x1000850a;continue;}
ecx=(esp+0x4c);
eax=(esi+0x328);
case 0x100084ef:
fp[top+1]=F[V(ecx)>>2];top++;
edx=(t=((edx)+(1))|0);
ecx=(t=((ecx)+(0x10))|0);
F[V(eax+0x4)>>2]=fp[top];
F[V(eax)>>2]=fp[top];
F[V(eax-0x4)>>2]=fp[top];top--;
edi=I[V(esi+0x130)>>2];
eax=(t=((eax)+(0x10))|0);
t=(edx)-(edi);
if(t<0){pc=0x100084ef;continue;}
case 0x1000850a:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x80))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10a02050(){let pc=278929488,t=0,tmp=0; for(;;)switch(pc){
case 0x10a02050:
I[V(esp-=4)>>2]=ecx;
eax=I[V(esp+0x10)>>2];
I[V(esp-=4)>>2]=esi;
esi=I[V(esp+0x18)>>2];
t=(eax&eax);
if(t<=0){pc=0x10a021b1;continue;}
ecx=I[V(esp+0x10)>>2];
I[V(esp-=4)>>2]=edi;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=ebx;
ebx=I[V(esp+0x18)>>2];
edi=(ecx+0x8);
I[V(esp+0x10)>>2]=eax;
ebp=I[V(ebx+0x30)>>2];
case 0x10a02077:
t=(ebp&ebp);
I[V(esi)>>2]=0x3f4ccccd;
if(t<=0){pc=0x10a02108;continue;}
ecx=(ebx+0x40);
edx=ebp;
case 0x10a0208a:
fp[top+1]=F[V(edi-0x4)>>2];top++;
fp[top+1]=F[V(edi-0x8)>>2];top++;
fp[top]=fp[top]-F[V(ecx-0x4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx)>>2];
fp[top+1]=F[V(edi)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x20)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x18)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x20)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x18)>>2];
eax=I[V(ecx+0x18)>>2];
fp[top+1]=fp[top-2];top++;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
I[V(esp+0x1c)>>2]=eax;
fp[top+1]=F[V(esp+0x1c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
fp[top]=fp[top]*F[V(esp+0x1c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top];top--;
fp[top+1]=fp[top-1];top++;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10a020e8;continue;}
top--;
fp[top+1]=F[V(0x10a0c01c)>>2];top++;
if(true){pc=0x10a020fa;continue;}
case 0x10a020e8:
fp[top+1]=F[V(ecx+0x1c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-1];
fp[top-1]=fp[top-1]*fp[top-0];top--;
fp[top]=F[V(0x10a0c018)>>2]-fp[top];
fp[top]=fp[top]*F[V(ecx+0xc)>>2];
case 0x10a020fa:
fp[top+1]=F[V(esi)>>2];top++;
fp[top-0]=fp[top-0]+fp[top-1];
ecx=(t=((ecx)+(0x28))|0);
edx=(t=((edx)-(1))|0);
F[V(esi)>>2]=fp[top];top--;
top--;
if(t){pc=0x10a0208a;continue;}
case 0x10a02108:
eax=I[V(ebx+0x5f8)>>2];
t=(eax&eax);
if(!t){pc=0x10a0216e;continue;}
ecx=I[V(esi)>>2];
I[V(esp+0x24)>>2]=0x0;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=278929698; f10a01000();
tmp=F[V(0x10a0c018)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10a02141;continue;}
fp[top+1]=fp[top-0];top++;
fp[top]=fp[top]*F[V(ebx+0x53c)>>2];
fp[top]=F[V(ebx+0x53c)>>2]-fp[top];
fp[top-1]=fp[top-1]+fp[top-0];top--;
if(true){pc=0x10a02159;continue;}
case 0x10a02141:
fp[top]=fp[top]-F[V(0x10a0c018)>>2];
fp[top+1]=F[V(0x10a0c018)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(0x10a0c024)>>2];
F[V(esp+0x24)>>2]=fp[top];top--;
case 0x10a02159:
edx=I[V(esp+0x24)>>2];
F[V(esi)>>2]=fp[top];top--;
eax=edx;
ecx=edx;
I[V(esi+0x48)>>2]=edx;
I[V(esi+0x44)>>2]=eax;
I[V(esi+0x40)>>2]=ecx;
if(true){pc=0x10a02199;continue;}
case 0x10a0216e:
fp[top+1]=F[V(ebx+0x53c)>>2];top++;
fp[top]=fp[top]+F[V(esi)>>2];
F[V(esp+0x20)>>2]=fp[top];
edx=I[V(esp+0x20)>>2];
F[V(esi)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=278929798; f10a01000();
fp[top]=fp[top]*F[V(0x10a0c028)>>2];
eax=(t=((eax)^(eax))|0);
I[V(esi+0x48)>>2]=eax;
I[V(esi+0x44)>>2]=eax;
I[V(esi+0x40)>>2]=eax;
F[V(esi)>>2]=fp[top];top--;
case 0x10a02199:
eax=I[V(esp+0x10)>>2];
esi=(t=((esi)+(0x10))|0);
edi=(t=((edi)+(0x10))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x10)>>2]=eax;
if(t){pc=0x10a02077;continue;}
ebx=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
edi=I[V(esp)>>2];esp+=4;
case 0x10a021b1:
esi=I[V(esp)>>2];esp+=4;
ecx=I[V(esp)>>2];esp+=4;
esp+=20;return;
default:throw Error("unreachable");}}
function f10b01760(){let pc=279975776,t=0,tmp=0; for(;;)switch(pc){
case 0x10b01760:
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
esi=I[V(esp+0x10)>>2];
I[V(esp-=4)>>2]=edi;
ebp=ecx;
case 0x10b0176a:
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279975794; f10b01660();
ebx=eax;
eax=I[V(esi)>>2];
edi=ebx;
edi=~edi;
edi=(t=((edi)&(0x1f))|0);
t=(eax&eax);
if(t){pc=0x10b0178c;continue;}
ecx=I[V(esi+0x4)>>2];
t=(ecx&ecx);
if(!t){pc=0x10b0187c;continue;}
case 0x10b0178c:
ecx=I[V(ebp+0x10)>>2];
t=(ecx&ecx);
if(t){pc=0x10b0181d;continue;}
t=((ebx>>0&255)&0x1);
if(!t){pc=0x10b017dc;continue;}
eax=I[V(esi+0x4)>>2];
t=(eax&eax);
if(!t){pc=0x10b017b1;continue;}
t=(edi&edi);
if(!t){pc=0x10b017ce;continue;}
I[V(esp-=4)>>2]=eax;
ecx=ebp;
I[V(esp-=4)>>2]=279975855; f10b01760();
if(true){pc=0x10b017c2;continue;}
case 0x10b017b1:
eax=I[V(esi+0x24)>>2];
t=(eax&eax);
if(!t){pc=0x10b017c2;continue;}
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279975874; f10b01370();
case 0x10b017c2:
t=(edi&edi);
if(!t){pc=0x10b017ce;continue;}
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279975886; f10b014c0();
case 0x10b017ce:
eax=I[V(esi)>>2];
t=(eax&eax);
if(!t){pc=0x10b018e6;continue;}
esi=eax;
if(true){pc=0x10b0176a;continue;}
case 0x10b017dc:
t=(eax&eax);
if(!t){pc=0x10b017ee;continue;}
t=(ebx&ebx);
if(!t){pc=0x10b0180b;continue;}
I[V(esp-=4)>>2]=eax;
ecx=ebp;
I[V(esp-=4)>>2]=279975916; f10b01760();
if(true){pc=0x10b017ff;continue;}
case 0x10b017ee:
eax=I[V(esi+0x20)>>2];
t=(eax&eax);
if(!t){pc=0x10b017ff;continue;}
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279975935; f10b01370();
case 0x10b017ff:
t=(ebx&ebx);
if(!t){pc=0x10b0180b;continue;}
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279975947; f10b014c0();
case 0x10b0180b:
eax=I[V(esi+0x4)>>2];
t=(eax&eax);
if(!t){pc=0x10b018fe;continue;}
esi=eax;
if(true){pc=0x10b0176a;continue;}
case 0x10b0181d:
t=((ebx>>0&255)&0x1);
if(!t){pc=0x10b0184e;continue;}
t=(eax&eax);
if(!t){pc=0x10b0182e;continue;}
I[V(esp-=4)>>2]=eax;
ecx=ebp;
I[V(esp-=4)>>2]=279975982; f10b01760();
case 0x10b0182e:
t=(edi&edi);
if(!t){pc=0x10b0190f;continue;}
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279975998; f10b014c0();
esi=I[V(esi+0x4)>>2];
t=(esi&esi);
if(!t){pc=0x10b0190f;continue;}
if(true){pc=0x10b0176a;continue;}
case 0x10b0184e:
eax=I[V(esi+0x4)>>2];
t=(eax&eax);
if(!t){pc=0x10b0185d;continue;}
I[V(esp-=4)>>2]=eax;
ecx=ebp;
I[V(esp-=4)>>2]=279976029; f10b01760();
case 0x10b0185d:
t=(ebx&ebx);
if(!t){pc=0x10b0190f;continue;}
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279976045; f10b014c0();
esi=I[V(esi)>>2];
t=(esi&esi);
if(!t){pc=0x10b0190f;continue;}
if(true){pc=0x10b0176a;continue;}
case 0x10b0187c:
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279976068; f10b014c0();
eax=I[V(ebp+0x10)>>2];
t=(eax&eax);
if(t){pc=0x10b0190f;continue;}
t=((ebx>>0&255)&0x1);
if(!t){pc=0x10b018bd;continue;}
eax=I[V(esi+0x24)>>2];
t=(eax&eax);
if(!t){pc=0x10b018e6;continue;}
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279976101; f10b01370();
eax=I[V(esi+0x20)>>2];
t=(eax&eax);
if(!t){pc=0x10b0190f;continue;}
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279976118; f10b01370();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
case 0x10b018bd:
eax=I[V(esi+0x20)>>2];
t=(eax&eax);
if(!t){pc=0x10b018ce;continue;}
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279976142; f10b01370();
case 0x10b018ce:
eax=I[V(esi+0x24)>>2];
t=(eax&eax);
if(!t){pc=0x10b0190f;continue;}
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279976159; f10b01370();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
case 0x10b018e6:
eax=I[V(esi+0x20)>>2];
t=(eax&eax);
if(!t){pc=0x10b0190f;continue;}
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279976183; f10b01370();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
case 0x10b018fe:
eax=I[V(esi+0x24)>>2];
t=(eax&eax);
if(!t){pc=0x10b0190f;continue;}
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=esi;
ecx=ebp;
I[V(esp-=4)>>2]=279976207; f10b01370();
case 0x10b0190f:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
default:throw Error("unreachable");}}
function f10b01660(){let pc=279975520,t=0,tmp=0; for(;;)switch(pc){
case 0x10b01660:
fp[top+1]=F[V(ecx+0x58)>>2];top++;
edx=I[V(esp+0x4)>>2];
I[V(esp-=4)>>2]=esi;
fp[top+1]=F[V(ecx+0x44)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(edx+0x14)>>2];
fp[top+1]=F[V(ecx+0x6c)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
esi=(t=((esi)^(esi))|0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+F[V(edx+0x1c)>>2];
tmp=dv.getFloat64(V(0x10b07028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10b01696;continue;}
esi=0x1;
case 0x10b01696:
fp[top+1]=F[V(ecx+0x5c)>>2];top++;
fp[top+1]=F[V(ecx+0x48)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x10)>>2];
fp[top+1]=F[V(ecx+0x70)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+F[V(edx+0x1c)>>2];
tmp=dv.getFloat64(V(0x10b07028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10b016c7;continue;}
esi=(t=((esi)|(0x2))|0);
case 0x10b016c7:
fp[top+1]=F[V(ecx+0x60)>>2];top++;
fp[top+1]=F[V(ecx+0x4c)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x10)>>2];
fp[top+1]=F[V(ecx+0x74)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+F[V(edx+0x1c)>>2];
tmp=dv.getFloat64(V(0x10b07028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10b016f8;continue;}
esi=(t=((esi)|(0x4))|0);
case 0x10b016f8:
fp[top+1]=F[V(ecx+0x64)>>2];top++;
fp[top+1]=F[V(ecx+0x50)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x10)>>2];
fp[top+1]=F[V(ecx+0x78)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+F[V(edx+0x1c)>>2];
tmp=dv.getFloat64(V(0x10b07028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10b01729;continue;}
esi=(t=((esi)|(0x8))|0);
case 0x10b01729:
fp[top+1]=F[V(ecx+0x68)>>2];top++;
fp[top+1]=F[V(ecx+0x54)>>2];top++;
fp[top]=fp[top]*F[V(edx+0x10)>>2];
fp[top+1]=F[V(ecx+0x7c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+F[V(edx+0x1c)>>2];
tmp=dv.getFloat64(V(0x10b07028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10b0175a;continue;}
esi=(t=((esi)|(0x10))|0);
case 0x10b0175a:
eax=esi;
esi=I[V(esp)>>2];esp+=4;
esp+=8;return;
default:throw Error("unreachable");}}
function f10b014c0(){let pc=279975104,t=0,tmp=0; for(;;)switch(pc){
case 0x10b014c0:
eax=I[V(ecx+0x14)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
t=(eax&eax);
I[V(esp-=4)>>2]=edi;
if(!t){pc=0x10b01519;continue;}
edi=I[V(esp+0x14)>>2];
eax=(t=((eax)^(eax))|0);
edx=I[V(edi+0xc)>>2];
esi=(edi+0xc);
t=(edx&edx);
if(t<=0){pc=0x10b01544;continue;}
case 0x10b014db:
ebp=I[V(ecx+0x30)>>2];
edx=I[V(edi+0x8)>>2];
ebx=eax;
edx=I[V(edx+4*eax)>>2];
ebx=(t=((ebx)+(ebp))|0);
ebp=I[V(ecx+0x20)>>2];
I[V(ebp+4*ebx)>>2]=edx;
edx=I[V(edi+0x8)>>2];
ebx=I[V(ecx+0x24)>>2];
edx=I[V(edx+4*eax)>>2];
edx=(ebx+2*edx);
ebx=(ebx&~255)|(((B[V(edx)])&255)<<0);
ebx=(ebx&~255)|((((t=(((ebx>>0&255))+(1))|0))&255)<<0);
eax=(t=((eax)+(1))|0);
B[V(edx)]=(ebx>>0&255);
edx=I[V(esi)>>2];
t=(eax)-(edx);
if(t<0){pc=0x10b014db;continue;}
eax=edx;
edx=I[V(ecx+0x30)>>2];
edx=(t=((edx)+(eax))|0);
I[V(ecx+0x30)>>2]=edx;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
case 0x10b01519:
edx=I[V(esp+0x14)>>2];
eax=(t=((eax)^(eax))|0);
edi=I[V(edx+0xc)>>2];
esi=(edx+0xc);
t=(edi&edi);
if(t<=0){pc=0x10b01544;continue;}
case 0x10b01529:
ebp=I[V(ecx+0x30)>>2];
edi=I[V(edx+0x8)>>2];
ebx=eax;
edi=I[V(edi+4*eax)>>2];
ebx=(t=((ebx)+(ebp))|0);
ebp=I[V(ecx+0x20)>>2];
eax=(t=((eax)+(1))|0);
I[V(ebp+4*ebx)>>2]=edi;
edi=I[V(esi)>>2];
t=(eax)-(edi);
if(t<0){pc=0x10b01529;continue;}
case 0x10b01544:
eax=I[V(esi)>>2];
edx=I[V(ecx+0x30)>>2];
edi=I[V(esp)>>2];esp+=4;
edx=(t=((edx)+(eax))|0);
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
I[V(ecx+0x30)>>2]=edx;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
default:throw Error("unreachable");}}
function f10b01370(){let pc=279974768,t=0,tmp=0; for(;;)switch(pc){
case 0x10b01370:
esp=(t=((esp)-(0x10))|0);
eax=I[V(ecx+0x28)>>2];
I[V(esp-=4)>>2]=ebp;
ebp=(t=((ebp)^(ebp))|0);
t=(eax&eax);
I[V(esp+0xc)>>2]=ebp;
if(t<=0){pc=0x10b014a3;continue;}
I[V(esp-=4)>>2]=edi;
eax=(t=((eax)^(eax))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=ebx;
I[V(esp+0x1c)>>2]=eax;
case 0x10b0138e:
eax=(t=((eax)+(I[V(ecx+0xc)>>2]))|0);
edi=I[V(eax+0xc)>>2];
t=(edi)-(-0x1);
if(!t){pc=0x10b01481;continue;}
edx=I[V(esp+0x24)>>2];
esi=I[V(eax+0x10)>>2];
t=(esi)-(edx);
if(t){pc=0x10b013b3;continue;}
edx=I[V(esp+0x28)>>2];
esi=I[V(eax+0x14)>>2];
t=(esi)-(edx);
if(!t){pc=0x10b013bd;continue;}
case 0x10b013b3:
t=(I[V(ecx+0x10)>>2])-(0x1);
if(t){pc=0x10b01481;continue;}
case 0x10b013bd:
fp[top+1]=F[V(ecx+0x58)>>2];top++;
fp[top+1]=F[V(ecx+0x44)>>2];top++;
fp[top]=fp[top]-F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(eax+0x4)>>2];
fp[top+1]=F[V(ecx+0x6c)>>2];top++;
fp[top]=fp[top]-F[V(eax+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x10)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x14)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
fp[top+1]=fp[top-2];top++;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
t=(ebp&ebp);
ebx=0x0;
edx=ebp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-1]=fp[top];top--;
if(t<=0){pc=0x10b01456;continue;}
case 0x10b013ff:
eax=I[V(ecx+0x18)>>2];
tmp=F[V(eax+4*edx-0x4)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
esi=(eax+4*edx);
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10b0142c;continue;}
eax=I[V(esi-0x4)>>2];
I[V(esi)>>2]=eax;
eax=I[V(ecx+0x30)>>2];
esi=I[V(ecx+0x20)>>2];
eax=(t=((eax)+(edx))|0);
edx=(t=((edx)-(1))|0);
eax=(esi+4*eax);
t=(edx&edx);
esi=I[V(eax-0x4)>>2];
I[V(eax)>>2]=esi;
if(t>0){pc=0x10b013ff;continue;}
if(true){pc=0x10b01456;continue;}
case 0x10b0142c:
eax=I[V(ecx+0x18)>>2];
F[V(eax+4*edx)>>2]=fp[top];
eax=I[V(ecx+0x30)>>2];
eax=(t=((eax)+(edx))|0);
edx=I[V(ecx+0x20)>>2];
I[V(edx+4*eax)>>2]=edi;
eax=I[V(ecx+0x14)>>2];
t=(eax&eax);
if(!t){pc=0x10b01451;continue;}
eax=I[V(ecx+0x24)>>2];
edx=(edx&~255)|(((B[V(eax+2*edi)])&255)<<0);
eax=(eax+2*edi);
edx=(edx&~255)|((((t=(((edx>>0&255))+(1))|0))&255)<<0);
B[V(eax)]=(edx>>0&255);
case 0x10b01451:
ebx=0x1;
case 0x10b01456:
t=(ebx&ebx);
if(t){pc=0x10b0147e;continue;}
edx=I[V(ecx+0x18)>>2];
eax=I[V(ecx+0x30)>>2];
F[V(edx)>>2]=fp[top];top--;
edx=I[V(ecx+0x20)>>2];
I[V(edx+4*eax)>>2]=edi;
eax=I[V(ecx+0x14)>>2];
t=(eax&eax);
if(!t){pc=0x10b01480;continue;}
eax=I[V(ecx+0x24)>>2];
edx=(edx&~255)|(((B[V(eax+2*edi)])&255)<<0);
eax=(eax+2*edi);
edx=(edx&~255)|((((t=(((edx>>0&255))+(1))|0))&255)<<0);
B[V(eax)]=(edx>>0&255);
if(true){pc=0x10b01480;continue;}
case 0x10b0147e:
top--;
case 0x10b01480:
ebp=(t=((ebp)+(1))|0);
case 0x10b01481:
edx=I[V(esp+0x18)>>2];
eax=I[V(esp+0x1c)>>2];
esi=I[V(ecx+0x28)>>2];
edx=(t=((edx)+(1))|0);
eax=(t=((eax)+(0x18))|0);
t=(edx)-(esi);
I[V(esp+0x18)>>2]=edx;
I[V(esp+0x1c)>>2]=eax;
if(t<0){pc=0x10b0138e;continue;}
ebx=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
edi=I[V(esp)>>2];esp+=4;
case 0x10b014a3:
eax=I[V(ecx+0x30)>>2];
eax=(t=((eax)+(ebp))|0);
ebp=I[V(esp)>>2];esp+=4;
I[V(ecx+0x30)>>2]=eax;
esp=(t=((esp)+(0x10))|0);
esp+=12;return;
default:throw Error("unreachable");}}
function f10b01aa0(){let pc=279976608,t=0,tmp=0; for(;;)switch(pc){
case 0x10b01aa0:
eax=I[V(ecx+0x30)>>2];
esp=(t=((esp)-(0x8))|0);
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=edi;
ebp=(t=((ebp)^(ebp))|0);
edi=(t=((edi)^(edi))|0);
t=(eax&eax);
if(t<=0){pc=0x10b01b1b;continue;}
I[V(esp-=4)>>2]=esi;
esi=I[V(ecx+0x20)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp+0x10)>>2]=esi;
I[V(esp+0x14)>>2]=eax;
case 0x10b01abd:
eax=I[V(esp+0x10)>>2];
ebx=I[V(ecx+0x24)>>2];
edx=(t=((edx)^(edx))|0);
eax=I[V(eax)>>2];
edx=(edx&~255)|(((B[V(ebx+2*eax)])&255)<<0);
edx=(t=((edx)-(1))|0);
if(t<0){pc=0x10b01b03;continue;}
t=(edx&edx);
if(t){pc=0x10b01aea;continue;}
t=(ebp&ebp);
if(t){pc=0x10b01adb;continue;}
eax=(t=((eax)|(0x10000000))|0);
case 0x10b01adb:
ebx=I[V(ecx+0x40)>>2];
I[V(esi)>>2]=eax;
ebx=(t=((ebx)+(1))|0);
edi=(t=((edi)+(1))|0);
I[V(ecx+0x40)>>2]=ebx;
esi=(t=((esi)+(0x4))|0);
if(true){pc=0x10b01b03;continue;}
case 0x10b01aea:
t=(B[V(ebx+2*eax+0x1)])-(0x0);
ebx=(ebx+2*eax+0x1);
if(!t){pc=0x10b01af8;continue;}
ebp=(t=((ebp)-(1))|0);
if(true){pc=0x10b01b03;continue;}
case 0x10b01af8:
I[V(esi)>>2]=eax;
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(0x4))|0);
B[V(ebx)]=0x1;
ebp=(t=((ebp)+(edx))|0);
case 0x10b01b03:
edx=I[V(esp+0x10)>>2];
eax=I[V(esp+0x14)>>2];
edx=(t=((edx)+(0x4))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x10)>>2]=edx;
I[V(esp+0x14)>>2]=eax;
if(t){pc=0x10b01abd;continue;}
ebx=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
case 0x10b01b1b:
I[V(ecx+0x30)>>2]=edi;
edi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10709020(){let pc=275812384,t=0,tmp=0; for(;;)switch(pc){
case 0x10709020:
esp=(t=((esp)-(0xbc))|0);
I[V(esp-=4)>>2]=ebx;
ebx=I[V(esp+0xc4)>>2];
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
eax=I[V(ebx)>>2];
I[V(esp-=4)>>2]=edi;
t=(eax&eax);
I[V(esp+0x10)>>2]=eax;
if(t<=0){pc=0x10709046;continue;}
esi=(ebx+0x4);
ecx=eax;
edi=(esp+0x1c);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x10709046:
esi=I[V(ebx+0x24)>>2];
t=(esi&esi);
I[V(esp+0x18)>>2]=esi;
if(t>=0){pc=0x10709061;continue;}
ecx=esi;
I[V(esp+0x3c)>>2]=0x0;
ecx=(-ecx)|0;
I[V(esp+0x40)>>2]=ecx;
case 0x10709061:
t=(eax&eax);
if(t<=0){pc=0x10709105;continue;}
edx=(esp+0x60);
ebp=(esp+0x1c);
ebx=(t=((ebx)+(0x38))|0);
I[V(esp+0x14)>>2]=eax;
case 0x10709078:
esi=I[V(ebp)>>2];
ecx=I[V(esp+0xd4)>>2];
eax=I[V(ebx-0x10)>>2];
edi=(edx-0x14);
fp[top+1]=F[V(ebx-0x24)>>2];top++;
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(ecx))|0);
ecx=0x8;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=I[V(ebx)>>2];
I[V(edx-0x8)>>2]=eax;
eax=I[V(esp+0xdc)>>2];
I[V(edx-0x4)>>2]=ecx;
F[V(edx)>>2]=fp[top];
t=(eax&eax);
if(!t){pc=0x107090e0;continue;}
fp[top]=fp[top]+F[V(0x108639c0)>>2];
tmp=F[V(0x10739038)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
F[V(edx)>>2]=fp[top];
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x107090cb;continue;}
top--;
I[V(edx)>>2]=0x0;
if(true){pc=0x107090e2;continue;}
case 0x107090cb:
tmp=F[V(0x1073903c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x107090e2;continue;}
I[V(edx)>>2]=0x3f800000;
if(true){pc=0x107090e2;continue;}
case 0x107090e0:
top--;
case 0x107090e2:
eax=I[V(esp+0x14)>>2];
ebp=(t=((ebp)+(0x4))|0);
ebx=(t=((ebx)+(0x4))|0);
edx=(t=((edx)+(0x20))|0);
eax=(t=((eax)-(1))|0);
I[V(esp+0x14)>>2]=eax;
if(t){pc=0x10709078;continue;}
esi=I[V(esp+0x18)>>2];
ebx=I[V(esp+0xd0)>>2];
eax=I[V(esp+0x10)>>2];
case 0x10709105:
ecx=I[V(0x1073b38c)>>2];
t=(ecx&ecx);
if(!t){pc=0x107091ee;continue;}
t=(esi&esi);
if(t<0){pc=0x10709194;continue;}
t=(B[V(ebx+0x48)])-(0x1);
if(t){pc=0x10709162;continue;}
edx=I[V(0x1073b350)>>2];
eax=I[V(0x1073b2dc)>>2];
ecx=I[V(0x1073b2e0)>>2];
I[V(esp-=4)>>2]=0x10;
I[V(esp-=4)>>2]=edx;
edx=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=0x1081f9a0;
I[V(esp-=4)>>2]=edx;
if(!direct(0x10014f30)) giveBack(0x1070913f);I[V(esp-=4)>>2]=275812676; f10014f30();
eax=I[V(0x1073b294)>>2];
ecx=I[V(esp+0x10)>>2];
esi=(t=((esi)<<(0x5))|0);
eax=(t=((eax)|(0x100002))|0);
esi=(t=((esi)+(0x107607c8))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=-0x1;
I[V(esp-=4)>>2]=ecx;
if(true){pc=0x10709179;continue;}
case 0x10709162:
ecx=I[V(0x1073b294)>>2];
esi=(t=((esi)<<(0x5))|0);
ecx=(t=((ecx)|(0x2))|0);
esi=(t=((esi)+(0x107607c8))|0);
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=-0x1;
I[V(esp-=4)>>2]=eax;
case 0x10709179:
eax=I[V(0x1081f85c)>>2];
edx=(esp+0x5c);
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275812745; f10002420();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xbc))|0);
esp+=4;return;
case 0x10709194:
t=(B[V(ebx+0x48)])-(0x1);
if(t){pc=0x107091c1;continue;}
ecx=I[V(0x1073b350)>>2];
edx=I[V(0x1073b2dc)>>2];
eax=I[V(0x1073b2e0)>>2];
I[V(esp-=4)>>2]=0x10;
I[V(esp-=4)>>2]=ecx;
ecx=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=0x1081f9a0;
I[V(esp-=4)>>2]=ecx;
if(!direct(0x10014f30)) giveBack(0x107091bc);I[V(esp-=4)>>2]=275812801; f10014f30();
case 0x107091c1:
eax=I[V(esp+0x10)>>2];
edx=(esp+0x2c);
I[V(esp-=4)>>2]=0x100002;
I[V(esp-=4)>>2]=edx;
edx=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=-0x1;
ecx=(esp+0x58);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=275812835; f10002420();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xbc))|0);
esp+=4;return;
case 0x107091ee:
esi=(t=((esi)<<(0x5))|0);
I[V(esp-=4)>>2]=0x10000;
edx=(esp+0x50);
edi=I[V(esi+0x107607dc)>>2];
ecx=(esi+0x107607c8);
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=-0x1;
I[V(esp-=4)>>2]=eax;
eax=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esi+0x107607dc)>>2]=0x100dd;
I[V(esp-=4)>>2]=275812896; f10002420();
I[V(esi+0x107607dc)>>2]=edi;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xbc))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10710010(){let pc=275841040,t=0,tmp=0; for(;;)switch(pc){
case 0x10710010:
eax=I[V(esp+0x10)>>2];
ecx=I[V(esp+0x8)>>2];
fp[top+1]=F[V(eax+0x4)>>2];top++;
fp[top+1]=F[V(ecx)>>2];top++;
fp[top+1]=F[V(ecx+0x4)>>2];top++;
fp[top+1]=F[V(eax)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
eax=I[V(esp+0xc)>>2];
ecx=I[V(esp+0x4)>>2];
fp[top]=fp[top]-F[V(eax+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(ecx)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]*fp[top-0];top--;
fp[top-2]=fp[top-2]*fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]-fp[top-0];top--;
tmp=F[V(0x10739010)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x10710059;continue;}
eax=0x1;
esp+=4;return;
case 0x10710059:
eax=(t=((eax)|(-0x1))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10724500(){let pc=275924224,t=0,tmp=0; for(;;)switch(pc){
case 0x10724500:
esp=(t=((esp)-(0xa0))|0);
eax=I[V(0x107678f0)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
ebp=I[V(esp+0xb0)>>2];
ebp=(t=((ebp)<<(0x7))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
ecx=(B[V(eax+ebp+0x21)]<<24>>24);
edx=(B[V(eax+ebp+0x22)]<<24>>24);
I[V(esp+0x28)>>2]=ecx;
I[V(esp+0x18)>>2]=edx;
ecx=(W[V(eax+ebp+0x24)>>1]<<16>>16);
edx=(B[V(eax+ebp+0x6c)]<<24>>24);
t=(ecx)-(0x1e);
I[V(esp+0x24)>>2]=ecx;
I[V(esp+0x10)>>2]=edx;
if(t){pc=0x107248a7;continue;}
I[V(esp-=4)>>2]=275924299; f1072d930();
edx=eax>>31;
ecx=0x64;
tmp=ecx;edx=eax%tmp|0;eax=eax/tmp|0;
t=(edx)-(0x32);
if(t>=0){pc=0x1072455d;continue;}
I[V(esp+0x10)>>2]=(t=((I[V(esp+0x10)>>2])-(0x2))|0);
case 0x1072455d:
eax=I[V(0x107678f0)>>2];
case 0x10724562:
edx=(W[V(eax+ebp+0x5e)>>1]<<16>>16);
ebx=(W[V(eax+ebp+0x4)>>1]<<16>>16);
edi=(W[V(eax+ebp+0x6)>>1]<<16>>16);
esi=(W[V(eax+ebp)>>1]<<16>>16);
ecx=(W[V(eax+ebp+0x2)>>1]<<16>>16);
I[V(esp+0x1c)>>2]=edx;
edx=(t=((edx)^(edx))|0);
t=(ebx)-(edi);
I[V(esp+0x20)>>2]=ecx;
edx=(edx&~255)|(((+(t!==0))&255)<<0);
edx=(t=((edx)+(0x3))|0);
I[V(esp+0x2c)>>2]=edi;
I[V(esp+0x14)>>2]=edx;
edx=I[V(0x10778f70)>>2];
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
ecx=0x8;
edi=(esp+0x30);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=I[V(esp+0x20)>>2];
ecx=0x8;
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
edi=(esp+0x50);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=ebx;
ecx=0x8;
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
edi=(esp+0x70);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
fp[top+1]=F[V(eax+ebp+0x28)>>2];top++;
F[V(esp+0x3c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x2c)>>2];top++;
F[V(esp+0x40)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x30)>>2];top++;
F[V(esp+0x5c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x34)>>2];top++;
F[V(esp+0x60)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x38)>>2];top++;
ebx=I[V(esp+0x14)>>2];
F[V(esp+0x7c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x3c)>>2];top++;
t=(ebx)-(0x4);
F[V(esp+0x80)>>2]=fp[top];top--;
if(t){pc=0x10724639;continue;}
esi=I[V(esp+0x2c)>>2];
ecx=0x8;
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
edi=(esp+0x90);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
fp[top+1]=F[V(eax+ebp+0x40)>>2];top++;
F[V(esp+0x9c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x44)>>2];top++;
F[V(esp+0xa0)>>2]=fp[top];top--;
case 0x10724639:
esi=I[V(0x10863a6c)>>2];
edx=I[V(esp+0x18)>>2];
t=(esi&esi);
if(t){pc=0x107246c4;continue;}
t=(edx&edx);
if(t>=0){pc=0x1072469e;continue;}
ecx=I[V(esp+0x24)>>2];
t=(ecx)-(0x32);
if(t<0){pc=0x10724659;continue;}
t=(ecx)-(0x3b);
if(t<=0){pc=0x1072469e;continue;}
case 0x10724659:
fp[top+1]=F[V(eax+ebp+0x48)>>2];top++;
fp[top]=fp[top]+F[V(0x108639c0)>>2];
t=(ebx)-(0x4);
F[V(esp+0x44)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x4c)>>2];top++;
fp[top]=fp[top]+F[V(0x108639c0)>>2];
F[V(esp+0x64)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x50)>>2];top++;
fp[top]=fp[top]+F[V(0x108639c0)>>2];
F[V(esp+0x84)>>2]=fp[top];top--;
if(t){pc=0x107246c4;continue;}
fp[top+1]=F[V(eax+ebp+0x54)>>2];top++;
fp[top]=fp[top]+F[V(0x108639c0)>>2];
F[V(esp+0xa4)>>2]=fp[top];top--;
if(true){pc=0x107246c4;continue;}
case 0x1072469e:
I[V(esp+0xa4)>>2]=0x3f4ccccd;
I[V(esp+0x84)>>2]=0x3f4ccccd;
I[V(esp+0x64)>>2]=0x3f4ccccd;
I[V(esp+0x44)>>2]=0x3f4ccccd;
case 0x107246c4:
ecx=I[V(0x1073b290)>>2];
ebx=I[V(esp+0xb4)>>2];
t=(ecx&ecx);
if(!t){pc=0x107247f5;continue;}
ecx=I[V(0x10863ad8)>>2];
t=(ecx&ecx);
if(t){pc=0x107247d4;continue;}
ecx=I[V(esp+0x28)>>2];
ecx=(t=((ecx)<<(0xd))|0);
t=(B[V(ecx+0x1078e858)])-(0x64);
if(!t){pc=0x107247ae;continue;}
t=(edx&edx);
if(t<0){pc=0x10724711;continue;}
edi=edx;
edi=(t=((edi)<<(0xd))|0);
t=(B[V(edi+0x1078e858)])-(0x64);
if(!t){pc=0x107247ae;continue;}
case 0x10724711:
edi=I[V(0x108639fc)>>2];
t=(edi&edi);
if(t){pc=0x107247ae;continue;}
t=(edx)-(-0x1);
if(t){pc=0x1072476a;continue;}
t=(esi&esi);
if(t){pc=0x1072476a;continue;}
ecx=(B[V(ecx+0x1078e857)]<<24>>24);
t=(ecx)-(0x2);
if(t>0){pc=0x1072473b;continue;}
ecx=I[V(esp+0x10)>>2];
ecx=(t=((ecx)-(1))|0);
if(true){pc=0x10724745;continue;}
case 0x1072473b:
t=(ecx)-(0x4);
if(t<0){pc=0x10724749;continue;}
ecx=I[V(esp+0x10)>>2];
ecx=(t=((ecx)+(1))|0);
case 0x10724745:
I[V(esp+0x10)>>2]=ecx;
case 0x10724749:
ecx=I[V(esp+0x10)>>2];
t=(ecx&ecx);
if(t>=0){pc=0x1072475b;continue;}
I[V(esp+0x10)>>2]=0x0;
if(true){pc=0x10724772;continue;}
case 0x1072475b:
t=(ecx)-(0x6);
if(t<=0){pc=0x10724772;continue;}
I[V(esp+0x10)>>2]=0x6;
if(true){pc=0x10724772;continue;}
case 0x1072476a:
I[V(esp+0x10)>>2]=0x3;
case 0x10724772:
ecx=I[V(0x10863ab0)>>2];
eax=(B[V(eax+ebp+0x6d)]<<24>>24);
t=(ecx&ecx);
if(!t){pc=0x10724786;continue;}
eax=0x1;
case 0x10724786:
ecx=I[V(0x1073b350)>>2];
edx=I[V(0x1073b2dc)>>2];
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=ecx;
ecx=I[V(0x1073b2e0)>>2];
I[V(esp-=4)>>2]=edx;
edx=I[V(esp+0x1c)>>2];
I[V(esp-=4)>>2]=ecx;
eax=(eax+4*edx);
ecx=(8*eax+0x10854388);
I[V(esp-=4)>>2]=ecx;
if(true){pc=0x107247ef;continue;}
case 0x107247ae:
fp[top+1]=F[V(0x1073b2dc)>>2];top++;
edx=I[V(0x1073b350)>>2];
eax=I[V(0x107f5f54)>>2];
fp[top]=fp[top]*F[V(0x1073929c)>>2];
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=ecx;
F[V(esp)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=0x1081f8e8;
if(true){pc=0x107247ef;continue;}
case 0x107247d4:
ecx=I[V(0x1073b350)>>2];
edx=I[V(0x1073b2dc)>>2];
eax=I[V(0x1073b2e0)>>2];
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=0x1078c4b8;
case 0x107247ef:
I[V(esp-=4)>>2]=ebx;
if(!direct(0x10014f30)) giveBack(0x107247f0);I[V(esp-=4)>>2]=275924981; f10014f30();
case 0x107247f5:
eax=I[V(esp+0xbc)>>2];
t=(eax&eax);
if(!t){pc=0x10724811;continue;}
ecx=I[V(0x108639bc)>>2];
edx=I[V(esp+0xb8)>>2];
ecx=(t=((ecx)+(edx))|0);
if(true){pc=0x10724814;continue;}
case 0x10724811:
ecx=(t=((ecx)|(-0x1))|0);
case 0x10724814:
eax=I[V(0x1073b38c)>>2];
t=(eax&eax);
if(!t){pc=0x10724858;continue;}
eax=I[V(esp+0xc0)>>2];
edi=I[V(0x1073b294)>>2];
eax=(t=((eax)|(edi))|0);
edx=(esp+0x30);
I[V(esp-=4)>>2]=eax;
eax=I[V(esp+0x20)>>2];
eax=(t=((eax)<<(0x5))|0);
eax=(t=((eax)+(0x10855d10))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
ecx=I[V(esp+0x20)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=275925067; f10002420();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xa0))|0);
esp+=20;return;
case 0x10724858:
esi=I[V(esp+0x1c)>>2];
eax=I[V(esp+0xc0)>>2];
esi=(t=((esi)<<(0x5))|0);
eax=(t=((eax)|(0x10000))|0);
edi=I[V(esi+0x10855d24)>>2];
edx=(esi+0x10855d10);
I[V(esp-=4)>>2]=eax;
eax=I[V(esp+0x18)>>2];
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=ecx;
ecx=(esp+0x3c);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=ebx;
I[V(esi+0x10855d24)>>2]=0x1007b;
I[V(esp-=4)>>2]=275925140; f10002420();
I[V(esi+0x10855d24)>>2]=edi;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xa0))|0);
esp+=20;return;
case 0x107248a7:
t=(ecx)-(0x1f);
if(t<0){pc=0x10724562;continue;}
t=(ecx)-(0x27);
if(t>0){pc=0x10724562;continue;}
ecx=(ecx&~255)|(((B[V(eax+ebp+0x6e)])&255)<<0);
t=((ecx>>0&255)<<24);
if(t<0){pc=0x10724562;continue;}
I[V(esp+0x10)>>2]=(t=((I[V(esp+0x10)>>2])-(0x2))|0);
if(true){pc=0x10724562;continue;}
default:throw Error("unreachable");}}
function f107248d0(){let pc=275925200,t=0,tmp=0; for(;;)switch(pc){
case 0x107248d0:
esp=(t=((esp)-(0x9c))|0);
eax=I[V(0x107678f8)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
ebp=I[V(esp+0xa8)>>2];
ebp=(t=((ebp)<<(0x7))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
ecx=(B[V(eax+ebp+0x5c)]<<24>>24);
edx=(B[V(eax+ebp+0x5d)]<<24>>24);
I[V(esp+0x24)>>2]=ecx;
I[V(esp+0x1c)>>2]=edx;
ecx=(W[V(eax+ebp+0x5a)>>1]<<16>>16);
edx=(B[V(eax+ebp+0x70)]<<24>>24);
t=(ecx)-(0x1e);
I[V(esp+0x28)>>2]=ecx;
I[V(esp+0x10)>>2]=edx;
if(t){pc=0x10724c8e;continue;}
I[V(esp-=4)>>2]=275925275; f1072d930();
edx=eax>>31;
ecx=0x64;
tmp=ecx;edx=eax%tmp|0;eax=eax/tmp|0;
t=(edx)-(0x32);
if(t>=0){pc=0x1072492d;continue;}
I[V(esp+0x10)>>2]=(t=((I[V(esp+0x10)>>2])-(0x2))|0);
case 0x1072492d:
eax=I[V(0x107678f8)>>2];
case 0x10724932:
edx=(W[V(eax+ebp+0x4)>>1]<<16>>16);
esi=(W[V(eax+ebp)>>1]<<16>>16);
ecx=(W[V(eax+ebp+0x6)>>1]<<16>>16);
ebx=(W[V(eax+ebp+0x2)>>1]<<16>>16);
I[V(esp+0x20)>>2]=edx;
I[V(esp+0x18)>>2]=ecx;
edx=(W[V(eax+ebp+0x58)>>1]<<16>>16);
I[V(esp+0x14)>>2]=edx;
edx=I[V(0x10778f70)>>2];
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
ecx=0x8;
edi=(esp+0x2c);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=ebx;
ebx=I[V(esp+0x20)>>2];
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
ecx=0x8;
edi=(esp+0x4c);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=ebx;
ecx=0x8;
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
edi=(esp+0x6c);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=I[V(esp+0x18)>>2];
ecx=0x8;
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
edi=(esp+0x8c);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
fp[top+1]=F[V(eax+ebp+0x8)>>2];top++;
F[V(esp+0x38)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0xc)>>2];top++;
F[V(esp+0x3c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x10)>>2];top++;
F[V(esp+0x58)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x14)>>2];top++;
F[V(esp+0x5c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x18)>>2];top++;
edx=I[V(0x10863a6c)>>2];
esi=I[V(esp+0x1c)>>2];
F[V(esp+0x78)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x1c)>>2];top++;
t=(edx&edx);
F[V(esp+0x7c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x20)>>2];top++;
F[V(esp+0x98)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x24)>>2];top++;
F[V(esp+0x9c)>>2]=fp[top];top--;
if(t){pc=0x10724a69;continue;}
t=(esi&esi);
if(t<0){pc=0x10724a2b;continue;}
I[V(esp+0xa0)>>2]=0x3f4ccccd;
I[V(esp+0x80)>>2]=0x3f4ccccd;
I[V(esp+0x60)>>2]=0x3f4ccccd;
I[V(esp+0x40)>>2]=0x3f4ccccd;
if(true){pc=0x10724a69;continue;}
case 0x10724a2b:
fp[top+1]=F[V(eax+ebp+0x28)>>2];top++;
fp[top]=fp[top]+F[V(0x108639c0)>>2];
F[V(esp+0x40)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x2c)>>2];top++;
fp[top]=fp[top]+F[V(0x108639c0)>>2];
F[V(esp+0x60)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x30)>>2];top++;
fp[top]=fp[top]+F[V(0x108639c0)>>2];
F[V(esp+0x80)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebp+0x34)>>2];top++;
fp[top]=fp[top]+F[V(0x108639c0)>>2];
F[V(esp+0xa0)>>2]=fp[top];top--;
case 0x10724a69:
ecx=I[V(0x1073b290)>>2];
t=(ecx&ecx);
if(!t){pc=0x10724bca;continue;}
t=(I[V(esp+0x28)>>2])-(0xc8);
if(!t){pc=0x10724bb1;continue;}
ecx=I[V(0x10863ad8)>>2];
t=(ecx&ecx);
if(t){pc=0x10724b8e;continue;}
ecx=I[V(esp+0x24)>>2];
ecx=(t=((ecx)<<(0xd))|0);
t=(B[V(ecx+0x1078e858)])-(0x64);
if(!t){pc=0x10724b61;continue;}
t=(esi&esi);
if(t<0){pc=0x10724abd;continue;}
edi=esi;
edi=(t=((edi)<<(0xd))|0);
t=(B[V(edi+0x1078e858)])-(0x64);
if(!t){pc=0x10724b61;continue;}
case 0x10724abd:
edi=I[V(0x108639fc)>>2];
t=(edi&edi);
if(t){pc=0x10724b61;continue;}
t=(esi)-(-0x1);
if(t){pc=0x10724b16;continue;}
t=(edx&edx);
if(t){pc=0x10724b16;continue;}
ecx=(B[V(ecx+0x1078e857)]<<24>>24);
t=(ecx)-(0x2);
if(t>0){pc=0x10724ae7;continue;}
ecx=I[V(esp+0x10)>>2];
ecx=(t=((ecx)-(1))|0);
if(true){pc=0x10724af1;continue;}
case 0x10724ae7:
t=(ecx)-(0x4);
if(t<0){pc=0x10724af5;continue;}
ecx=I[V(esp+0x10)>>2];
ecx=(t=((ecx)+(1))|0);
case 0x10724af1:
I[V(esp+0x10)>>2]=ecx;
case 0x10724af5:
ecx=I[V(esp+0x10)>>2];
t=(ecx&ecx);
if(t>=0){pc=0x10724b07;continue;}
I[V(esp+0x10)>>2]=0x0;
if(true){pc=0x10724b1e;continue;}
case 0x10724b07:
t=(ecx)-(0x6);
if(t<=0){pc=0x10724b1e;continue;}
I[V(esp+0x10)>>2]=0x6;
if(true){pc=0x10724b1e;continue;}
case 0x10724b16:
I[V(esp+0x10)>>2]=0x3;
case 0x10724b1e:
ecx=I[V(0x10863ab0)>>2];
eax=(B[V(eax+ebp+0x71)]<<24>>24);
t=(ecx&ecx);
if(!t){pc=0x10724b32;continue;}
eax=0x1;
case 0x10724b32:
ecx=I[V(0x1073b350)>>2];
edx=I[V(0x1073b2dc)>>2];
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=ecx;
ecx=I[V(0x1073b2e0)>>2];
I[V(esp-=4)>>2]=edx;
edx=I[V(esp+0x1c)>>2];
I[V(esp-=4)>>2]=ecx;
eax=(eax+4*edx);
edx=I[V(0x1081f85c)>>2];
ecx=(8*eax+0x10854388);
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
if(true){pc=0x10724bc5;continue;}
case 0x10724b61:
fp[top+1]=F[V(0x1073b2dc)>>2];top++;
eax=I[V(0x1073b350)>>2];
edx=I[V(0x1081f85c)>>2];
fp[top]=fp[top]*F[V(0x1073929c)>>2];
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
ecx=I[V(0x107f5f54)>>2];
F[V(esp)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=0x1081f8e8;
I[V(esp-=4)>>2]=edx;
if(true){pc=0x10724bc5;continue;}
case 0x10724b8e:
eax=I[V(0x1073b350)>>2];
ecx=I[V(0x1073b2dc)>>2];
edx=I[V(0x1073b2e0)>>2];
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=eax;
eax=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=0x1078c4b8;
I[V(esp-=4)>>2]=eax;
if(true){pc=0x10724bc5;continue;}
case 0x10724bb1:
ecx=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=0x8;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=0x1078b610;
I[V(esp-=4)>>2]=ecx;
case 0x10724bc5:
if(!direct(0x10014f30)) giveBack(0x10724bc5);I[V(esp-=4)>>2]=275925962; f10014f30();
case 0x10724bca:
esi=I[V(esp+0x18)>>2];
eax=I[V(esp+0xb4)>>2];
edx=(t=((edx)^(edx))|0);
t=(ebx)-(esi);
edx=(edx&~255)|(((+(t!==0))&255)<<0);
edx=(t=((edx)+(0x3))|0);
t=(eax&eax);
if(!t){pc=0x10724bf3;continue;}
eax=I[V(0x1073b220)>>2];
ecx=I[V(esp+0xb0)>>2];
eax=(t=((eax)+(ecx))|0);
if(true){pc=0x10724bf6;continue;}
case 0x10724bf3:
eax=(t=((eax)|(-0x1))|0);
case 0x10724bf6:
ecx=I[V(0x1073b38c)>>2];
t=(ecx&ecx);
if(!t){pc=0x10724c3d;continue;}
ecx=I[V(esp+0xb8)>>2];
ebp=I[V(0x1073b294)>>2];
ecx=(t=((ecx)|(ebp))|0);
I[V(esp-=4)>>2]=ecx;
ecx=I[V(esp+0x18)>>2];
ecx=(t=((ecx)<<(0x5))|0);
ecx=(t=((ecx)+(0x1085fb28))|0);
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
eax=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=edx;
edx=(esp+0x3c);
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275926064; f10002420();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x9c))|0);
esp+=16;return;
case 0x10724c3d:
esi=I[V(esp+0x14)>>2];
ecx=I[V(esp+0xb8)>>2];
esi=(t=((esi)<<(0x5))|0);
ecx=(t=((ecx)|(0x10000))|0);
I[V(esp-=4)>>2]=ecx;
edi=I[V(esi+0x1085fb3c)>>2];
ecx=(esi+0x1085fb28);
I[V(esi+0x1085fb3c)>>2]=0x100dd;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
eax=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=edx;
edx=(esp+0x3c);
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275926139; f10002420();
I[V(esi+0x1085fb3c)>>2]=edi;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x9c))|0);
esp+=16;return;
case 0x10724c8e:
t=(ecx)-(0x1f);
if(t<0){pc=0x10724932;continue;}
t=(ecx)-(0x27);
if(t>0){pc=0x10724932;continue;}
ecx=(ecx&~255)|(((B[V(eax+ebp+0x72)])&255)<<0);
t=((ecx>>0&255)<<24);
if(t<0){pc=0x10724932;continue;}
I[V(esp+0x10)>>2]=(t=((I[V(esp+0x10)>>2])-(0x2))|0);
if(true){pc=0x10724932;continue;}
default:throw Error("unreachable");}}
function f1072d930(){let pc=275962160,t=0,tmp=0; for(;;)switch(pc){
case 0x1072d930:
eax=I[V(0x1073c14c)>>2];
ecx=(eax+2*eax);
edx=(eax+4*ecx);
edx=(t=((edx)<<(0x4))|0);
edx=(t=((edx)+(eax))|0);
edx=(t=((edx)<<(0x8))|0);
edx=(t=((edx)-(eax))|0);
eax=(eax+4*edx+0x269ec3);
I[V(0x1073c14c)>>2]=eax;
eax=(t=((eax)>>(0x10))|0);
eax=(t=((eax)&(0x7fff))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10901c00(){let pc=277879808,t=0,tmp=0; for(;;)switch(pc){
case 0x10901c00:
edx=I[V(esp+0x4)>>2];
esp=(t=((esp)-(0xc))|0);
ecx=0x1;
fp[top+1]=F[V(edx)>>2];top++;
fp[top+1]=F[V(edx+0x4)>>2];top++;
fp[top+1]=fp[top-1];top++;
fp[top]=Math.abs(fp[top]);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=Math.abs(fp[top]);
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
ebx=(t=((ebx)^(ebx))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
esi=0x2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901c36;continue;}
top--;
fp[top+1]=F[V(edx+0x4)>>2];top++;
ecx=esi;
esi=(t=((esi)^(esi))|0);
case 0x10901c36:
fp[top+1]=fp[top-0];top++;
fp[top+1]=F[V(edx+0x8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=Math.abs(fp[top]);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=Math.abs(fp[top]);
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901c58;continue;}
top--;
fp[top+1]=F[V(edx+0x8)>>2];top++;
ecx=(t=((ecx)^(ecx))|0);
esi=0x1;
case 0x10901c58:
edx=I[V(esp+0x28)>>2];
I[V(esp+0x10)>>2]=ebx;
t=(edx)-(ebx);
eax=(edx-0x1);
if(t<=0){pc=0x10901d44;continue;}
edx=(4*ecx);
ecx=I[V(esp+0x24)>>2];
edi=I[V(esp+0x2c)>>2];
I[V(esp+0x14)>>2]=ebx;
esi=(t=((esi)<<(0x2))|0);
ebx=(ecx+edx);
I[V(esp+0x24)>>2]=ebx;
ebx=(ecx+esi);
eax=(t=((eax)<<(0x5))|0);
I[V(esp+0x20)>>2]=ebx;
case 0x10901c92:
fp[top+1]=F[V(edi+esi)>>2];top++;
edi=I[V(esp+0x24)>>2];
ebx=(esi+eax);
I[V(esp+0x18)>>2]=ebx;
ebx=(edx+eax);
fp[top+1]=F[V(edi)>>2];top++;
edi=I[V(esp+0x2c)>>2];
ebp=(esi+eax);
I[V(esp+0x18)>>2]=ebx;
ebx=(edx+eax);
fp[top+1]=F[V(edi+edx)>>2];top++;
eax=ebp;
fp[top+1]=F[V(ecx+eax)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(ecx+eax)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
eax=I[V(esp+0x20)>>2];
fp[top]=fp[top]-F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
eax=ebx;
fp[top]=fp[top]-F[V(ecx+eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx+eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-3]=fp[top-3]*fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]*fp[top-0];top--;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x10901d36;continue;}
ebp=I[V(esp+0x14)>>2];
ebx=I[V(esp+0x10)>>2];
eax=ebp;
ebp=(t=((ebp)+(0x20))|0);
I[V(esp+0x14)>>2]=ebp;
ebp=I[V(esp+0x20)>>2];
ebp=(t=((ebp)+(0x20))|0);
ebx=(t=((ebx)+(1))|0);
I[V(esp+0x20)>>2]=ebp;
ebp=I[V(esp+0x24)>>2];
ebp=(t=((ebp)+(0x20))|0);
I[V(esp+0x10)>>2]=ebx;
I[V(esp+0x24)>>2]=ebp;
ebp=I[V(esp+0x28)>>2];
t=(ebx)-(ebp);
if(t<0){pc=0x10901c92;continue;}
top--;
eax=0x1;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xc))|0);
esp+=20;return;
case 0x10901d36:
top--;
eax=(t=((eax)^(eax))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xc))|0);
esp+=20;return;
case 0x10901d44:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=0x1;
top--;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xc))|0);
esp+=20;return;
default:throw Error("unreachable");}}
function f10901d60(){let pc=277880160,t=0,tmp=0; for(;;)switch(pc){
case 0x10901d60:
eax=I[V(esp+0xc)>>2];
ecx=I[V(esp+0x8)>>2];
edx=I[V(esp+0x4)>>2];
fp[top+1]=F[V(eax+0x8)>>2];top++;
fp[top+1]=F[V(eax+0x4)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx+0x8)>>2];
fp[top+1]=F[V(eax)>>2];top++;
fp[top]=fp[top]-F[V(ecx)>>2];
fp[top+1]=fp[top-2];top++;
fp[top+1]=fp[top-2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(edx+0x4)>>2];
fp[top+1]=F[V(edx)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edx+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top+1]=fp[top-0];top++;
fp[top]=Math.abs(fp[top]);
tmp=dv.getFloat64(V(0x10907040),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10901db8;continue;}
top--;
top--;
top--;
top--;
eax=(t=((eax)^(eax))|0);
esp+=20;return;
case 0x10901db8:
fp[top+1]=F[V(edx+0x8)>>2];top++;
fp[top+1]=F[V(edx+0x4)>>2];top++;
fp[top]=fp[top]*F[V(ecx+0x4)>>2];
fp[top+1]=F[V(edx)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(ecx+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(ecx)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=fp[top]+F[V(edx+0xc)>>2];
edx=-2;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x10901dee;continue;}
edx=0x1;
case 0x10901dee:
fp[top-0]=fp[top-0]/fp[top-1];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901e00;continue;}
edx=(t=((edx)+(1))|0);
case 0x10901e00:
fp[top+1]=fp[top-0];top++;
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-5];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=F[V(ecx)>>2]-fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-4];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=F[V(ecx+0x4)>>2]-fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
eax=edx;
edx=I[V(esp+0x10)>>2];
F[V(edx)>>2]=fp[top];top--;
fp[top]=F[V(ecx+0x8)>>2]-fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(edx+0x4)>>2]=fp[top];top--;
F[V(edx+0x8)>>2]=fp[top];top--;
top--;
top--;
top--;
esp+=20;return;
default:throw Error("unreachable");}}
function f10901ad0(){let pc=277879504,t=0,tmp=0; for(;;)switch(pc){
case 0x10901ad0:
esp=(t=((esp)-(0x6c))|0);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
edi=I[V(esp+0x84)>>2];
t=(edi&edi);
if(t<=0){pc=0x10901b3a;continue;}
eax=I[V(esp+0x80)>>2];
edx=I[V(esp+0x88)>>2];
ecx=(esp+0x1c);
eax=(t=((eax)+(0x8))|0);
esi=edi;
case 0x10901af8:
fp[top+1]=F[V(eax-0x4)>>2];top++;
fp[top+1]=F[V(eax-0x8)>>2];top++;
fp[top]=fp[top]-F[V(edx)>>2];
fp[top+1]=F[V(eax)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edx+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x8c)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x90)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x94)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(ecx-0x4)>>2]=fp[top];top--;
eax=(t=((eax)+(0x20))|0);
F[V(ecx)>>2]=fp[top];top--;
F[V(ecx+0x4)>>2]=fp[top];top--;
ecx=(t=((ecx)+(0xc))|0);
esi=(t=((esi)-(1))|0);
if(t){pc=0x10901af8;continue;}
case 0x10901b3a:
eax=I[V(esp+0x7c)>>2];
t=(eax&eax);
if(t){pc=0x10901b54;continue;}
ecx=(esp+0x18);
edx=edi;
I[V(esp-=4)>>2]=ecx;
ecx=(esp+0x10);
I[V(esp-=4)>>2]=277879634; f109018a0();
if(true){pc=0x10901ba0;continue;}
case 0x10901b54:
fp[top+1]=F[V(eax)>>2];top++;
fp[top+1]=F[V(eax+0x4)>>2];top++;
fp[top+1]=F[V(eax+0x8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x94)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x94)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x90)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x90)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x8c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x8c)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0xc)>>2]=fp[top];top--;
F[V(esp+0x10)>>2]=fp[top];top--;
F[V(esp+0x14)>>2]=fp[top];top--;
case 0x10901ba0:
ebx=I[V(esp+0x98)>>2];
t=((ebx>>0&255)&0x1);
if(!t){pc=0x10901bca;continue;}
ebx=(t=((ebx)&(0x2))|0);
edx=(esp+0x18);
I[V(esp-=4)>>2]=ebx;
ecx=edi;
I[V(esp-=4)>>2]=277879739; f109014f0();
eax=(t=((eax)-(1))|0);
eax=(-eax)|0;
eax=-(eax!==0);
eax=(t=((eax)+(1))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x6c))|0);
esp+=36;return;
case 0x10901bca:
edx=ebx;
ecx=edi;
edx=(t=((edx)&(0x2))|0);
I[V(esp-=4)>>2]=edx;
edx=(esp+0x1c);
I[V(esp-=4)>>2]=277879771; f109014f0();
t=(eax)-(-0x1);
if(t){pc=0x10901bf6;continue;}
ebx=(t=((ebx)&(0x4))|0);
eax=(esp+0xc);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=0x1;
I[V(esp-=4)>>2]=eax;
edx=(esp+0x24);
ecx=edi;
I[V(esp-=4)>>2]=277879798; f10901350();
case 0x10901bf6:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x6c))|0);
esp+=36;return;
default:throw Error("unreachable");}}
function f109014f0(){let pc=277878000,t=0,tmp=0; for(;;)switch(pc){
case 0x109014f0:
eax=I[V(esp+0x4)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
ebx=(t=((ebx)|(-0x1))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
t=(eax&eax);
ebp=ecx;
if(!t){pc=0x109017c0;continue;}
edi=(t=((edi)^(edi))|0);
t=(ebp&ebp);
if(t<=0){pc=0x109015d7;continue;}
esi=(edx+0x8);
case 0x10901512:
ecx=(t=((ecx)^(ecx))|0);
t=((ebx>>0&255)&0x3);
if(!t){pc=0x10901552;continue;}
fp[top+1]=F[V(esi-0x8)>>2];top++;
t=((ebx>>0&255)&0x1);
if(!t){pc=0x10901537;continue;}
tmp=dv.getFloat64(V(0x10907010),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901537;continue;}
top--;
ecx=0x1;
if(true){pc=0x10901552;continue;}
case 0x10901537:
t=((ebx>>0&255)&0x2);
if(!t){pc=0x10901550;continue;}
tmp=dv.getFloat64(V(0x10907018),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901552;continue;}
ecx=0x2;
if(true){pc=0x10901552;continue;}
case 0x10901550:
top--;
case 0x10901552:
t=((ebx>>0&255)&0xc);
if(!t){pc=0x1090158c;continue;}
fp[top+1]=F[V(esi-0x4)>>2];top++;
t=((ebx>>0&255)&0x4);
if(!t){pc=0x10901573;continue;}
tmp=dv.getFloat64(V(0x10907010),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901573;continue;}
top--;
ecx=(t=((ecx)|(0x4))|0);
if(true){pc=0x1090158c;continue;}
case 0x10901573:
t=((ebx>>0&255)&0x8);
if(!t){pc=0x1090158a;continue;}
tmp=dv.getFloat64(V(0x10907018),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1090158c;continue;}
ecx=(t=((ecx)|(0x8))|0);
if(true){pc=0x1090158c;continue;}
case 0x1090158a:
top--;
case 0x1090158c:
t=((ebx>>0&255)&0x30);
if(!t){pc=0x109015c5;continue;}
fp[top+1]=F[V(esi)>>2];top++;
t=((ebx>>0&255)&0x10);
if(!t){pc=0x109015ac;continue;}
tmp=dv.getFloat64(V(0x10907010),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x109015ac;continue;}
top--;
ecx=(t=((ecx)|(0x10))|0);
if(true){pc=0x109015c5;continue;}
case 0x109015ac:
t=((ebx>>0&255)&0x20);
if(!t){pc=0x109015c3;continue;}
tmp=dv.getFloat64(V(0x10907018),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x109015c5;continue;}
ecx=(t=((ecx)|(0x20))|0);
if(true){pc=0x109015c5;continue;}
case 0x109015c3:
top--;
case 0x109015c5:
t=(ecx&ecx);
ebx=ecx;
if(!t){pc=0x109015d7;continue;}
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(0xc))|0);
t=(edi)-(ebp);
if(t<0){pc=0x10901512;continue;}
case 0x109015d7:
t=(ebx&ebx);
if(!t){pc=0x109015e4;continue;}
eax=(t=((eax)^(eax))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
case 0x109015e4:
ecx=(t=((ecx)|(-0x1))|0);
ebx=(t=((ebx)^(ebx))|0);
t=(ebp&ebp);
if(t<=0){pc=0x10901785;continue;}
edi=(edx+0x8);
case 0x109015f4:
esi=(t=((esi)^(esi))|0);
t=((ecx>>0&255)&0x3);
if(!t){pc=0x10901637;continue;}
fp[top+1]=F[V(edi-0x4)>>2];top++;
fp[top]=fp[top]+F[V(edi-0x8)>>2];
t=((ecx>>0&255)&0x1);
if(!t){pc=0x1090161c;continue;}
tmp=dv.getFloat64(V(0x10907020),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1090161c;continue;}
top--;
esi=0x1;
if(true){pc=0x10901637;continue;}
case 0x1090161c:
t=((ecx>>0&255)&0x2);
if(!t){pc=0x10901635;continue;}
tmp=dv.getFloat64(V(0x10907028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901637;continue;}
esi=0x2;
if(true){pc=0x10901637;continue;}
case 0x10901635:
top--;
case 0x10901637:
t=((ecx>>0&255)&0xc);
if(!t){pc=0x10901674;continue;}
fp[top+1]=F[V(edi-0x8)>>2];top++;
fp[top]=fp[top]-F[V(edi-0x4)>>2];
t=((ecx>>0&255)&0x4);
if(!t){pc=0x1090165b;continue;}
tmp=dv.getFloat64(V(0x10907020),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1090165b;continue;}
top--;
esi=(t=((esi)|(0x4))|0);
if(true){pc=0x10901674;continue;}
case 0x1090165b:
t=((ecx>>0&255)&0x8);
if(!t){pc=0x10901672;continue;}
tmp=dv.getFloat64(V(0x10907028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901674;continue;}
esi=(t=((esi)|(0x8))|0);
if(true){pc=0x10901674;continue;}
case 0x10901672:
top--;
case 0x10901674:
t=((ecx>>0&255)&0x30);
if(!t){pc=0x109016b0;continue;}
fp[top+1]=F[V(edi-0x8)>>2];top++;
fp[top]=fp[top]+F[V(edi)>>2];
t=((ecx>>0&255)&0x10);
if(!t){pc=0x10901697;continue;}
tmp=dv.getFloat64(V(0x10907020),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901697;continue;}
top--;
esi=(t=((esi)|(0x10))|0);
if(true){pc=0x109016b0;continue;}
case 0x10901697:
t=((ecx>>0&255)&0x20);
if(!t){pc=0x109016ae;continue;}
tmp=dv.getFloat64(V(0x10907028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x109016b0;continue;}
esi=(t=((esi)|(0x20))|0);
if(true){pc=0x109016b0;continue;}
case 0x109016ae:
top--;
case 0x109016b0:
t=((ecx>>0&255)&-0x40);
if(!t){pc=0x109016ef;continue;}
fp[top+1]=F[V(edi-0x8)>>2];top++;
fp[top]=fp[top]-F[V(edi)>>2];
t=((ecx>>0&255)&0x40);
if(!t){pc=0x109016d3;continue;}
tmp=dv.getFloat64(V(0x10907020),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x109016d3;continue;}
top--;
esi=(t=((esi)|(0x40))|0);
if(true){pc=0x109016ef;continue;}
case 0x109016d3:
t=((ecx>>0&255)&-0x80);
if(!t){pc=0x109016ed;continue;}
tmp=dv.getFloat64(V(0x10907028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x109016ef;continue;}
esi=(t=((esi)|(0x80))|0);
if(true){pc=0x109016ef;continue;}
case 0x109016ed:
top--;
case 0x109016ef:
t=((ecx>>8&255)&0x3);
if(!t){pc=0x10901731;continue;}
fp[top+1]=F[V(edi-0x4)>>2];top++;
fp[top]=fp[top]+F[V(edi)>>2];
t=((ecx>>8&255)&0x1);
if(!t){pc=0x10901715;continue;}
tmp=dv.getFloat64(V(0x10907020),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901715;continue;}
top--;
esi=(t=((esi)|(0x100))|0);
if(true){pc=0x10901731;continue;}
case 0x10901715:
t=((ecx>>8&255)&0x2);
if(!t){pc=0x1090172f;continue;}
tmp=dv.getFloat64(V(0x10907028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901731;continue;}
esi=(t=((esi)|(0x200))|0);
if(true){pc=0x10901731;continue;}
case 0x1090172f:
top--;
case 0x10901731:
t=((ecx>>8&255)&0xc);
if(!t){pc=0x10901773;continue;}
fp[top+1]=F[V(edi-0x4)>>2];top++;
fp[top]=fp[top]-F[V(edi)>>2];
t=((ecx>>8&255)&0x4);
if(!t){pc=0x10901757;continue;}
tmp=dv.getFloat64(V(0x10907020),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901757;continue;}
top--;
esi=(t=((esi)|(0x400))|0);
if(true){pc=0x10901773;continue;}
case 0x10901757:
t=((ecx>>8&255)&0x8);
if(!t){pc=0x10901771;continue;}
tmp=dv.getFloat64(V(0x10907028),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901773;continue;}
esi=(t=((esi)|(0x800))|0);
if(true){pc=0x10901773;continue;}
case 0x10901771:
top--;
case 0x10901773:
t=(esi&esi);
ecx=esi;
if(!t){pc=0x10901785;continue;}
ebx=(t=((ebx)+(1))|0);
edi=(t=((edi)+(0xc))|0);
t=(ebx)-(ebp);
if(t<0){pc=0x109015f4;continue;}
case 0x10901785:
t=(ecx&ecx);
if(!t){pc=0x10901792;continue;}
eax=(t=((eax)^(eax))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
case 0x10901792:
eax=(t=((eax)|(-0x1))|0);
esi=(t=((esi)^(esi))|0);
t=(ebp&ebp);
if(t<=0){pc=0x109017b2;continue;}
edi=edx;
case 0x1090179d:
edx=eax;
ecx=edi;
I[V(esp-=4)>>2]=277878694; f10902140();
t=(eax&eax);
if(!t){pc=0x109017b2;continue;}
esi=(t=((esi)+(1))|0);
edi=(t=((edi)+(0xc))|0);
t=(esi)-(ebp);
if(t<0){pc=0x1090179d;continue;}
case 0x109017b2:
eax=(-eax)|0;
eax=-(eax!==0);
eax=(-eax)|0;
eax=(t=((eax)-(1))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
case 0x109017c0:
edi=(t=((edi)^(edi))|0);
t=(ebp&ebp);
if(t<=0){pc=0x109015d7;continue;}
esi=(edx+0x8);
case 0x109017cd:
fp[top+1]=F[V(esi-0x8)>>2];top++;
tmp=dv.getFloat64(V(0x10907010),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
ecx=(t=((ecx)^(ecx))|0);
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x109017e8;continue;}
top--;
ecx=0x1;
if(true){pc=0x109017fa;continue;}
case 0x109017e8:
tmp=dv.getFloat64(V(0x10907018),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x109017fa;continue;}
ecx=0x2;
case 0x109017fa:
fp[top+1]=F[V(esi-0x4)>>2];top++;
tmp=dv.getFloat64(V(0x10907010),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901811;continue;}
top--;
ecx=(t=((ecx)|(0x4))|0);
if(true){pc=0x10901821;continue;}
case 0x10901811:
tmp=dv.getFloat64(V(0x10907018),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901821;continue;}
ecx=(t=((ecx)|(0x8))|0);
case 0x10901821:
fp[top+1]=F[V(esi)>>2];top++;
tmp=dv.getFloat64(V(0x10907010),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901837;continue;}
top--;
ecx=(t=((ecx)|(0x10))|0);
if(true){pc=0x10901847;continue;}
case 0x10901837:
tmp=dv.getFloat64(V(0x10907018),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901847;continue;}
ecx=(t=((ecx)|(0x20))|0);
case 0x10901847:
t=(ecx&ecx);
if(!t){pc=0x1090185e;continue;}
ebx=(t=((ebx)&(ecx))|0);
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(0xc))|0);
t=(edi)-(ebp);
if(t<0){pc=0x109017cd;continue;}
if(true){pc=0x109015d7;continue;}
case 0x1090185e:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=0x1;
ebx=I[V(esp)>>2];esp+=4;
esp+=8;return;
default:throw Error("unreachable");}}
function f109018a0(){let pc=277878944,t=0,tmp=0; for(;;)switch(pc){
case 0x109018a0:
esp=(t=((esp)-(0x18))|0);
eax=ecx;
ecx=(t=((ecx)^(ecx))|0);
t=(edx)-(0x2);
I[V(eax)>>2]=ecx;
I[V(eax+0x4)>>2]=ecx;
I[V(eax+0x8)>>2]=ecx;
ecx=I[V(esp+0x1c)>>2];
fp[top+1]=F[V(ecx+0xc)>>2];top++;
fp[top]=fp[top]-F[V(ecx)>>2];
F[V(esp+0xc)>>2]=fp[top];top--;
fp[top+1]=F[V(ecx+0x10)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
F[V(esp+0x10)>>2]=fp[top];top--;
fp[top+1]=F[V(ecx+0x14)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x8)>>2];
F[V(esp+0x14)>>2]=fp[top];top--;
if(t<=0){pc=0x1090198b;continue;}
I[V(esp-=4)>>2]=edi;
I[V(esp-=4)>>2]=esi;
esi=(ecx+0x20);
edx=(t=((edx)+(-0x2))|0);
case 0x109018e1:
fp[top+1]=F[V(esi)>>2];top++;
fp[top+1]=F[V(esi-0x8)>>2];top++;
fp[top]=fp[top]-F[V(ecx)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx+0x8)>>2];
fp[top+1]=F[V(esi-0x4)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
fp[top+1]=F[V(esp+0x14)>>2];top++;
fp[top+1]=F[V(esp+0x1c)>>2];top++;
fp[top+1]=F[V(esp+0x18)>>2];top++;
fp[top+1]=F[V(esp+0x1c)>>2];top++;
fp[top+1]=F[V(esp+0x14)>>2];top++;
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
F[V(esp+0x8)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x8)>>2];
fp[top+1]=F[V(esp+0x18)>>2];top++;
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
F[V(esp+0x10)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0xc)>>2]=fp[top];top--;
edi=I[V(esp+0x8)>>2];
esi=(t=((esi)+(0xc))|0);
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-3]=fp[top-3]-fp[top-0];top--;
I[V(esp+0x14)>>2]=edi;
edi=I[V(esp+0xc)>>2];
I[V(esp+0x18)>>2]=edi;
edi=I[V(esp+0x10)>>2];
fp[top]=fp[top]*F[V(esp+0xc)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*F[V(esp+0xc)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-1]=fp[top-1]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=-fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-3]=fp[top-3]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(eax+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]+F[V(eax+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(eax)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(eax+0x4)>>2]=fp[top];top--;
edx=(t=((edx)-(1))|0);
I[V(esp+0x1c)>>2]=edi;
F[V(eax+0x8)>>2]=fp[top];top--;
if(t){pc=0x109018e1;continue;}
esi=I[V(esp)>>2];esp+=4;
edi=I[V(esp)>>2];esp+=4;
case 0x1090198b:
esp=(t=((esp)+(0x18))|0);
esp+=8;return;
default:throw Error("unreachable");}}
function f10902140(){let pc=277881152,t=0,tmp=0; for(;;)switch(pc){
case 0x10902140:
I[V(esp-=4)>>2]=esi;
esi=(t=((esi)^(esi))|0);
t=((edx>>0&255)&0x3);
if(!t){pc=0x10902186;continue;}
fp[top+1]=F[V(ecx+0x4)>>2];top++;
fp[top]=fp[top]+F[V(ecx+0x8)>>2];
t=((edx>>0&255)&0x1);
fp[top]=fp[top]+F[V(ecx)>>2];
if(!t){pc=0x1090216b;continue;}
tmp=dv.getFloat64(V(0x10907030),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1090216b;continue;}
top--;
esi=0x1;
if(true){pc=0x10902186;continue;}
case 0x1090216b:
t=((edx>>0&255)&0x2);
if(!t){pc=0x10902184;continue;}
tmp=dv.getFloat64(V(0x10907038),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10902186;continue;}
esi=0x2;
if(true){pc=0x10902186;continue;}
case 0x10902184:
top--;
case 0x10902186:
t=((edx>>0&255)&0xc);
if(!t){pc=0x109021c5;continue;}
fp[top+1]=F[V(ecx+0x4)>>2];top++;
fp[top]=fp[top]+F[V(ecx)>>2];
t=((edx>>0&255)&0x4);
fp[top]=fp[top]-F[V(ecx+0x8)>>2];
if(!t){pc=0x109021ac;continue;}
tmp=dv.getFloat64(V(0x10907030),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x109021ac;continue;}
top--;
esi=(t=((esi)|(0x4))|0);
if(true){pc=0x109021c5;continue;}
case 0x109021ac:
t=((edx>>0&255)&0x8);
if(!t){pc=0x109021c3;continue;}
tmp=dv.getFloat64(V(0x10907038),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x109021c5;continue;}
esi=(t=((esi)|(0x8))|0);
if(true){pc=0x109021c5;continue;}
case 0x109021c3:
top--;
case 0x109021c5:
t=((edx>>0&255)&0x30);
if(!t){pc=0x10902204;continue;}
fp[top+1]=F[V(ecx)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
t=((edx>>0&255)&0x10);
fp[top]=fp[top]+F[V(ecx+0x8)>>2];
if(!t){pc=0x109021eb;continue;}
tmp=dv.getFloat64(V(0x10907030),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x109021eb;continue;}
top--;
esi=(t=((esi)|(0x10))|0);
if(true){pc=0x10902204;continue;}
case 0x109021eb:
t=((edx>>0&255)&0x20);
if(!t){pc=0x10902202;continue;}
tmp=dv.getFloat64(V(0x10907038),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10902204;continue;}
esi=(t=((esi)|(0x20))|0);
if(true){pc=0x10902204;continue;}
case 0x10902202:
top--;
case 0x10902204:
t=((edx>>0&255)&-0x40);
if(!t){pc=0x1090224a;continue;}
fp[top+1]=F[V(ecx)>>2];top++;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
t=((edx>>0&255)&0x40);
fp[top]=fp[top]-F[V(ecx+0x8)>>2];
if(!t){pc=0x1090222c;continue;}
tmp=dv.getFloat64(V(0x10907030),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1090222c;continue;}
esi=(t=((esi)|(0x40))|0);
top--;
eax=esi;
esi=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x1090222c:
t=((edx>>0&255)&-0x80);
if(!t){pc=0x10902248;continue;}
tmp=dv.getFloat64(V(0x10907038),true);sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1090224a;continue;}
esi=(t=((esi)|(0x80))|0);
eax=esi;
esi=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x10902248:
top--;
case 0x1090224a:
eax=esi;
esi=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f10901350(){let pc=277877584,t=0,tmp=0; for(;;)switch(pc){
case 0x10901350:
eax=I[V(esp+0xc)>>2];
esp=(t=((esp)-(0x1c))|0);
t=(eax&eax);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
ebp=edx;
ebx=ecx;
if(t){pc=0x10901397;continue;}
t=(ebx&ebx);
if(t<=0){pc=0x10901397;continue;}
esi=0x1;
edi=ebp;
case 0x1090136e:
t=(esi)-(ebx);
eax=esi;
if(t){pc=0x10901376;continue;}
eax=(t=((eax)^(eax))|0);
case 0x10901376:
eax=(eax+2*eax);
ecx=edi;
edx=(ebp+4*eax);
I[V(esp-=4)>>2]=277877636; f10901200();
t=(eax&eax);
if(t){pc=0x109014d6;continue;}
esi=(t=((esi)+(1))|0);
edi=(t=((edi)+(0xc))|0);
ecx=(esi-0x1);
t=(ecx)-(ebx);
if(t<0){pc=0x1090136e;continue;}
case 0x10901397:
esi=I[V(esp+0x30)>>2];
fp[top+1]=F[V(esi)>>2];top++;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x109013d6;continue;}
fp[top+1]=F[V(esi+0x4)>>2];top++;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x109013d6;continue;}
fp[top+1]=F[V(esi+0x8)>>2];top++;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x109013d6;continue;}
eax=(t=((eax)^(eax))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=16;return;
case 0x109013d6:
edi=esi;
edx=(esp+0x14);
edi=(t=((edi)-(edx))|0);
ecx=(esp+0x14);
edx=0x3;
case 0x109013e7:
fp[top+1]=F[V(edi+ecx)>>2];top++;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x109013fc;continue;}
eax=(t=((eax)|(-0x1))|0);
if(true){pc=0x10901401;continue;}
case 0x109013fc:
eax=0x1;
case 0x10901401:
I[V(ecx)>>2]=eax;
ecx=(t=((ecx)+(0x4))|0);
edx=(t=((edx)-(1))|0);
if(t){pc=0x109013e7;continue;}
fp[top+1]=I[V(esp+0x14)>>2];top++;
fp[top+1]=I[V(esp+0x18)>>2];top++;
fp[top+1]=F[V(ebp+0x8)>>2];top++;
fp[top+1]=F[V(ebp+0x4)>>2];top++;
fp[top+1]=F[V(esi)>>2];top++;
fp[top+1]=F[V(esi+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esi+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esi+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0x30)>>2]=fp[top];top--;
fp[top-0]=fp[top-0]*fp[top-4];
fp[top+1]=I[V(esp+0x1c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esp+0x30)>>2];
fp[top+1]=F[V(esi+0x8)>>2];top++;
fp[top+1]=F[V(esi)>>2];top++;
fp[top]=fp[top]*F[V(ebp)>>2];
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
F[V(esp+0x10)>>2]=fp[top];top--;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
fp[top-3]=fp[top-3]+fp[top-0];top--;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top-1]=fp[top-1]/fp[top-0];top--;
F[V(esp+0x38)>>2]=fp[top];
fp[top+1]=F[V(esp+0x38)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(0x10907008)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(0x10907004)>>2];
fp[top-1]=fp[top-1]*fp[top-0];top--;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1090148f;continue;}
top--;
eax=(t=((eax)^(eax))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=16;return;
case 0x1090148f:
fp[top+1]=F[V(esp+0x38)>>2];top++;
fp[top+1]=F[V(esp+0x38)>>2];top++;
fp[top+1]=F[V(esp+0x38)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x30)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x20)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x24)>>2]=fp[top];top--;
eax=(esp+0x20);
edx=ebp;
F[V(esp+0x28)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=esi;
ecx=ebx;
top--;
I[V(esp-=4)>>2]=277877964; f10901000();
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=16;return;
case 0x109014d6:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=0x1;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=16;return;
default:throw Error("unreachable");}}
function f10901200(){let pc=277877248,t=0,tmp=0; for(;;)switch(pc){
case 0x10901200:
esp=(t=((esp)-(0x1c))|0);
fp[top+1]=F[V(edx)>>2];top++;
fp[top+1]=F[V(edx+0x4)>>2];top++;
fp[top+1]=F[V(edx+0x8)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(ecx)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(ecx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(ecx+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x10)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x14)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
F[V(esp+0x20)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
esi=(t=((esi)^(esi))|0);
case 0x1090122f:
fp[top+1]=F[V(esp+esi+0x20)>>2];top++;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901245;continue;}
eax=(t=((eax)|(-0x1))|0);
if(true){pc=0x1090124a;continue;}
case 0x10901245:
eax=0x1;
case 0x1090124a:
I[V(esp+esi+0x14)>>2]=eax;
esi=(t=((esi)+(0x4))|0);
t=(esi)-(0xc);
if(t<0){pc=0x1090122f;continue;}
ebx=ecx;
eax=(esp+0x14);
ebx=(t=((ebx)-(eax))|0);
eax=(esp+0x14);
edi=(t=((edi)^(edi))|0);
esi=(esp+0x14);
edx=(t=((edx)-(eax))|0);
case 0x1090126a:
fp[top+1]=I[V(esi)>>2];top++;
fp[top+1]=F[V(ebx+esi)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=F[V(0x10907004)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10901339;continue;}
fp[top+1]=F[V(edx+esi)>>2];top++;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=F[V(0x10907008)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
top--;
if(t){pc=0x1090132f;continue;}
edi=(t=((edi)+(1))|0);
esi=(t=((esi)+(0x4))|0);
t=(edi)-(0x3);
if(t<0){pc=0x1090126a;continue;}
ebx=0x2;
ebp=0x8;
case 0x109012ad:
eax=(ebx-0x1);
edx=(ebp-0x4);
t=(eax)-(0x3);
if(t<0){pc=0x109012bb;continue;}
edx=(t=((edx)+(-0xc))|0);
case 0x109012bb:
t=(ebx)-(0x3);
eax=ebp;
if(t<0){pc=0x109012c5;continue;}
eax=(ebp-0xc);
case 0x109012c5:
fp[top+1]=I[V(esp+eax+0x14)>>2];top++;
fp[top+1]=I[V(esp+edx+0x14)>>2];top++;
esi=(esp+eax+0x20);
edi=(esp+edx+0x20);
fp[top]=fp[top]*F[V(esi)>>2];
fp[top+1]=F[V(ecx+edx)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edi)>>2];
fp[top+1]=F[V(ecx+eax)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esi)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(edi)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(0x10907004)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x10)>>2]=fp[top];
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-2];
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
top--;
if(t){pc=0x1090132f;continue;}
ebp=(t=((ebp)+(0x4))|0);
ebx=(t=((ebx)+(1))|0);
edx=(ebx-0x2);
t=(edx)-(0x3);
if(t<0){pc=0x109012ad;continue;}
eax=0x1;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=4;return;
case 0x1090132f:
eax=(t=((eax)^(eax))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=4;return;
case 0x10901339:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(t=((eax)^(eax))|0);
top--;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10901000(){let pc=277876736,t=0,tmp=0; for(;;)switch(pc){
case 0x10901000:
esp=(t=((esp)-(0x1c))|0);
I[V(esp-=4)>>2]=ebx;
ebx=I[V(esp+0x24)>>2];
I[V(esp-=4)>>2]=ebp;
ebp=ecx;
I[V(esp-=4)>>2]=esi;
ecx=(esp+0x1c);
I[V(esp-=4)>>2]=edi;
I[V(esp+0x18)>>2]=edx;
I[V(esp+0x14)>>2]=ebp;
esi=ebx;
ecx=(t=((ecx)-(ebx))|0);
edi=0x3;
case 0x10901022:
fp[top+1]=F[V(esi)>>2];top++;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
fp[top+1]=F[V(esi)>>2];top++;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901035;continue;}
fp[top]=-fp[top];
case 0x10901035:
F[V(ecx+esi)>>2]=fp[top];top--;
esi=(t=((esi)+(0x4))|0);
edi=(t=((edi)-(1))|0);
if(t){pc=0x10901022;continue;}
fp[top+1]=F[V(esp+0x20)>>2];top++;
tmp=F[V(esp+0x28)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901067;continue;}
fp[top+1]=F[V(esp+0x20)>>2];top++;
tmp=F[V(esp+0x24)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10901060;continue;}
ecx=(t=((ecx)^(ecx))|0);
if(true){pc=0x10901082;continue;}
case 0x10901060:
ecx=0x1;
if(true){pc=0x10901082;continue;}
case 0x10901067:
fp[top+1]=F[V(esp+0x24)>>2];top++;
tmp=F[V(esp+0x28)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x1090107a;continue;}
eax=(t=((eax)^(eax))|0);
if(true){pc=0x1090107f;continue;}
case 0x1090107a:
eax=0x1;
case 0x1090107f:
ecx=(eax+0x1);
case 0x10901082:
fp[top+1]=F[V(ebx+4*ecx)>>2];top++;
tmp=F[V(0x10907000)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901098;continue;}
eax=(ecx+0x2);
ecx=(t=((ecx)+(1))|0);
if(true){pc=0x1090109e;continue;}
case 0x10901098:
eax=(ecx+0x1);
ecx=(t=((ecx)+(0x2))|0);
case 0x1090109e:
I[V(esp+0x30)>>2]=ecx;
ecx=0x3;
t=(eax)-(ecx);
if(t<0){pc=0x109010ad;continue;}
eax=(t=((eax)-(ecx))|0);
case 0x109010ad:
esi=I[V(esp+0x30)>>2];
t=(esi)-(ecx);
if(t<0){pc=0x109010bb;continue;}
esi=(t=((esi)-(ecx))|0);
I[V(esp+0x30)>>2]=esi;
case 0x109010bb:
t=(ebp&ebp);
I[V(esp+0x10)>>2]=0x0;
if(t<=0){pc=0x109011ee;continue;}
ebx=I[V(esp+0x34)>>2];
esi=(4*eax);
eax=0x1;
edi=edx;
I[V(esp+0x34)>>2]=eax;
if(true){pc=0x109010ef;continue;}
case 0x109010e3:
edx=I[V(esp+0x18)>>2];
eax=I[V(esp+0x34)>>2];
ebp=I[V(esp+0x14)>>2];
case 0x109010ef:
t=(eax)-(ebp);
if(t){pc=0x109010f5;continue;}
eax=(t=((eax)^(eax))|0);
case 0x109010f5:
eax=(eax+2*eax);
ebp=(edx+4*eax);
fp[top+1]=F[V(ebp+esi)>>2];top++;
fp[top+1]=F[V(ebx+esi)>>2];top++;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901112;continue;}
ecx=0x1;
if(true){pc=0x10901114;continue;}
case 0x10901112:
ecx=(t=((ecx)^(ecx))|0);
case 0x10901114:
fp[top+1]=F[V(edi+esi)>>2];top++;
fp[top+1]=F[V(ebx+esi)>>2];top++;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1090112a;continue;}
eax=0x1;
if(true){pc=0x1090112c;continue;}
case 0x1090112a:
eax=(t=((eax)^(eax))|0);
case 0x1090112c:
ecx=(t=((ecx)-(eax))|0);
edx=ecx;
I[V(esp+0x1c)>>2]=edx;
if(!t){pc=0x109011d5;continue;}
eax=I[V(esp+0x30)>>2];
fp[top+1]=F[V(ebp+4*eax)>>2];top++;
fp[top+1]=F[V(ebx+4*eax)>>2];top++;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901155;continue;}
ecx=0x1;
if(true){pc=0x10901157;continue;}
case 0x10901155:
ecx=(t=((ecx)^(ecx))|0);
case 0x10901157:
eax=I[V(esp+0x30)>>2];
fp[top+1]=F[V(ebx+4*eax)>>2];top++;
fp[top+1]=F[V(edi+4*eax)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10901173;continue;}
eax=0x1;
if(true){pc=0x10901175;continue;}
case 0x10901173:
eax=(t=((eax)^(eax))|0);
case 0x10901175:
ecx=(t=((ecx)-(eax))|0);
eax=I[V(esp+0x30)>>2];
if(!t){pc=0x109011c4;continue;}
fp[top+1]=F[V(ebp+4*eax)>>2];top++;
fp[top+1]=F[V(ebx+esi)>>2];top++;
fp[top+1]=F[V(ebx+4*eax)>>2];top++;
fp[top+1]=F[V(ebp+esi)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edi+4*eax)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(edi+esi)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(edi+4*eax)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(edi+esi)>>2];
fp[top+1]=I[V(esp+0x1c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-3]=fp[top-3]*fp[top-0];top--;
fp[top-3]=fp[top-3]*fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-1];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
top--;
if(t){pc=0x109011d5;continue;}
if(true){pc=0x109011d1;continue;}
case 0x109011c4:
fp[top+1]=F[V(edi+4*eax)>>2];top++;
tmp=F[V(ebx+4*eax)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x109011d5;continue;}
case 0x109011d1:
I[V(esp+0x10)>>2]=(t=((I[V(esp+0x10)>>2])+(edx))|0);
case 0x109011d5:
eax=I[V(esp+0x34)>>2];
ecx=I[V(esp+0x14)>>2];
edi=(t=((edi)+(0xc))|0);
eax=(t=((eax)+(1))|0);
I[V(esp+0x34)>>2]=eax;
eax=(t=((eax)-(1))|0);
t=(eax)-(ecx);
if(t<0){pc=0x109010e3;continue;}
case 0x109011ee:
eax=I[V(esp+0x10)>>2];
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x1c))|0);
esp+=12;return;
default:throw Error("unreachable");}}
function f107102c0(){let pc=275841728,t=0,tmp=0; for(;;)switch(pc){
case 0x107102c0:
esp=(t=((esp)-(0x98))|0);
eax=I[V(0x107678f0)>>2];
I[V(esp-=4)>>2]=ebx;
ebx=I[V(esp+0xa0)>>2];
ecx=I[V(esp+0xa8)>>2];
ebx=(t=((ebx)<<(0x7))|0);
edx=I[V(esp+0xa4)>>2];
fp[top+1]=F[V(eax+ebx+0x10)>>2];top++;
F[V(esp+0xc)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebx+0x14)>>2];top++;
F[V(esp+0x10)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebx+0x18)>>2];top++;
F[V(esp+0x14)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+ebx+0x1c)>>2];top++;
eax=I[V(esp+0xac)>>2];
F[V(esp+0x18)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
eax=(esp+0x14);
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275841816; f10901d60();
t=(eax&eax);
I[V(esp+0x4)>>2]=eax;
if(t){pc=0x10710328;continue;}
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x98))|0);
esp+=4;return;
case 0x10710328:
eax=I[V(0x107678f0)>>2];
edx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=edi;
I[V(esp-=4)>>2]=esi;
esi=(W[V(eax+ebx)>>1]<<16>>16);
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
ecx=0x8;
edi=(esp+0x24);
I[V(esp-=4)>>2]=ebp;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=(W[V(eax+ebx+0x2)>>1]<<16>>16);
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
ecx=0x8;
edi=(esp+0x48);
ebp=(eax+ebx+0x4);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=(W[V(ebp)>>1]<<16>>16);
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
ecx=0x8;
edi=(esp+0x68);
I[V(esp+0x14)>>2]=0x3;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
eax=(eax&~65535)|(((W[V(eax+ebx+0x6)>>1])&65535)<<0);
t=(W[V(ebp)>>1])-((eax>>0&65535));
if(!t){pc=0x107103a7;continue;}
esi=((eax>>0&65535)<<16>>16);
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(edx))|0);
ecx=0x8;
edi=(esp+0x88);
ebx=0x4;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
if(true){pc=0x107103ab;continue;}
case 0x107103a7:
ebx=I[V(esp+0x14)>>2];
case 0x107103ab:
ecx=I[V(esp+0xb8)>>2];
edx=(esp+0x28);
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=ebx;
eax=(esp+0x20);
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275841987; f10901c00();
ecx=I[V(esp+0x10)>>2];
eax=(t=((eax)-(1))|0);
eax=(-eax)|0;
eax=-(eax!==0);
ebp=I[V(esp)>>2];esp+=4;
eax=~eax;
esi=I[V(esp)>>2];esp+=4;
edi=I[V(esp)>>2];esp+=4;
eax=(t=((eax)&(ecx))|0);
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x98))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f107103e0(){let pc=275842016,t=0,tmp=0; for(;;)switch(pc){
case 0x107103e0:
esp=(t=((esp)-(0x114))|0);
eax=I[V(esp+0x11c)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
ecx=I[V(eax)>>2];
I[V(esp-=4)>>2]=edi;
I[V(esp+0x2c)>>2]=ecx;
ecx=I[V(eax+0x8)>>2];
I[V(esp+0x28)>>2]=ecx;
ecx=0x8;
esi=eax;
edi=(esp+0x44);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
fp[top+1]=F[V(esp+0x44)>>2];top++;
edx=I[V(eax+0x4)>>2];
ecx=0x8;
esi=eax;
edi=(esp+0x64);
eax=I[V(0x107678f0)>>2];
I[V(esp+0x24)>>2]=edx;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
ecx=I[V(esp+0x128)>>2];
edx=(esp+0x84);
esi=ecx;
I[V(esp-=4)>>2]=edx;
esi=(t=((esi)<<(0x7))|0);
edx=(esp+0x68);
fp[top]=fp[top]-F[V(eax+esi+0x10)>>2];
F[V(esp+0x48)>>2]=fp[top];top--;
fp[top+1]=F[V(esp+0x4c)>>2];top++;
fp[top]=fp[top]-F[V(eax+esi+0x14)>>2];
F[V(esp+0x4c)>>2]=fp[top];top--;
fp[top+1]=F[V(esp+0x50)>>2];top++;
fp[top]=fp[top]-F[V(eax+esi+0x18)>>2];
eax=(esp+0x48);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=ecx;
F[V(esp+0x5c)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=275842156; f107102c0();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(!t){pc=0x107104c7;continue;}
fp[top+1]=F[V(esp+0x88)>>2];top++;
fp[top+1]=F[V(esp+0x84)>>2];top++;
fp[top]=fp[top]-F[V(esp+0x2c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(esp+0x24)>>2];
fp[top+1]=F[V(esp+0x8c)>>2];top++;
fp[top]=fp[top]-F[V(esp+0x28)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x14)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x10)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
fp[top+1]=fp[top-2];top++;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=Math.sqrt(fp[top]);
fp[top-1]=fp[top];top--;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x114))|0);
esp+=4;return;
case 0x107104c7:
eax=I[V(0x107678f0)>>2];
edi=(esp+0xa4);
I[V(esp+0x20)>>2]=0x3;
fp[top+1]=F[V(eax+esi+0x10)>>2];top++;
F[V(esp+0x34)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+esi+0x14)>>2];top++;
F[V(esp+0x38)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+esi+0x18)>>2];top++;
F[V(esp+0x3c)>>2]=fp[top];top--;
fp[top+1]=F[V(eax+esi+0x1c)>>2];top++;
F[V(esp+0x40)>>2]=fp[top];top--;
ecx=(W[V(eax+esi)>>1]<<16>>16);
edx=(W[V(eax+esi+0x2)>>1]<<16>>16);
ebx=(W[V(eax+esi+0x4)>>1]<<16>>16);
eax=(W[V(eax+esi+0x6)>>1]<<16>>16);
ecx=(t=((ecx)<<(0x5))|0);
I[V(esp+0x30)>>2]=eax;
eax=I[V(0x10778f70)>>2];
ebp=ecx;
ecx=0x8;
edx=(t=((edx)<<(0x5))|0);
esi=(eax+ebp);
I[V(esp+0x1c)>>2]=ebx;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=(eax+edx);
ecx=0x8;
edi=(esp+0xc4);
I[V(esp+0x18)>>2]=edx;
ebx=(t=((ebx)<<(0x5))|0);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=(eax+ebx);
ecx=0x8;
edi=(esp+0xe4);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
esi=I[V(esp+0x30)>>2];
ecx=I[V(esp+0x1c)>>2];
t=(ecx)-(esi);
if(!t){pc=0x1071057d;continue;}
esi=(t=((esi)<<(0x5))|0);
esi=(t=((esi)+(eax))|0);
ecx=0x8;
edi=(esp+0x104);
I[V(esp+0x20)>>2]=0x4;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
case 0x1071057d:
fp[top+1]=F[V(esp+0x134)>>2];top++;
fp[top]=fp[top]*F[V(0x10739008)>>2];
edx=I[V(esp+0x20)>>2];
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=ecx;
ecx=(esp+0x6c);
fp[top]=F[V(esp+0x74)>>2]-fp[top];
F[V(esp+0x74)>>2]=fp[top];top--;
fp[top+1]=F[V(0x10739008)>>2];top++;
fp[top]=fp[top]/F[V(esp+0x138)>>2];
F[V(esp+0x24)>>2]=fp[top];top--;
fp[top+1]=F[V(0x1073902c)>>2];top++;
fp[top]=fp[top]/F[V(esp+0x13c)>>2];
eax=I[V(esp+0x24)>>2];
F[V(esp)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
eax=(esp+0xb8);
I[V(esp-=4)>>2]=edx;
ecx=(esp+0x4c);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=275842520; f10901ad0();
t=(eax&eax);
if(!t){pc=0x107105ed;continue;}
fp[top+1]=F[V(0x10739010)>>2];top++;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x114))|0);
esp+=4;return;
case 0x107105ed:
fp[top+1]=F[V(esp+0x24)>>2];top++;
eax=I[V(0x10778f70)>>2];
ecx=I[V(esp+0x18)>>2];
fp[top+1]=F[V(esp+0x2c)>>2];top++;
fp[top]=fp[top]-F[V(eax+ebp)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(eax+ebp+0x4)>>2];
fp[top+1]=F[V(esp+0x28)>>2];top++;
fp[top+1]=F[V(esp+0x2c)>>2];top++;
fp[top+1]=F[V(esp+0x24)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(eax+ebp+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(eax+ecx)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(eax+ecx+0x4)>>2];
fp[top+1]=F[V(esp+0x28)>>2];top++;
fp[top+1]=F[V(esp+0x2c)>>2];top++;
fp[top+1]=F[V(esp+0x24)>>2];top++;
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
F[V(esp+0x14)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
F[V(esp+0x10)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(eax+ecx+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(eax+ebx)>>2];
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
fp[top]=fp[top]-F[V(eax+ebx+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0x18)>>2]=fp[top];
fp[top]=fp[top]*F[V(esp+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-5];fp[top-5]=tmp;
F[V(esp+0x14)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
F[V(esp+0x10)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-6];fp[top-6]=tmp;
F[V(esp+0x18)>>2]=fp[top];top--;
fp[top+1]=F[V(esp+0x28)>>2];top++;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top]=fp[top]-F[V(eax+ebx+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
F[V(esp+0x14)>>2]=fp[top];top--;
fp[top+1]=F[V(esp+0x18)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
F[V(esp+0x10)>>2]=fp[top];top--;
fp[top+1]=F[V(esp+0x14)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-7];fp[top-7]=tmp;
F[V(esp+0x18)>>2]=fp[top];top--;
fp[top+1]=F[V(esp+0x10)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
fp[top+1]=F[V(esp+0x18)>>2];top++;
fp[top]=fp[top]*F[V(esp+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-6]=fp[top-6]+fp[top-0];top--;
t=(I[V(esp+0x20)>>2])-(0x4);
fp[top-6]=fp[top-6]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-3]=fp[top-3]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-3]=fp[top-3]+fp[top-0];top--;
fp[top-3]=fp[top-3]+fp[top-0];top--;
F[V(esp+0x10)>>2]=fp[top];top--;
F[V(esp+0x1c)>>2]=fp[top];top--;
F[V(esp+0x20)>>2]=fp[top];top--;
if(t){pc=0x1071078e;continue;}
fp[top+1]=F[V(esp+0x2c)>>2];top++;
ecx=I[V(esp+0x30)>>2];
fp[top+1]=F[V(esp+0x24)>>2];top++;
fp[top+1]=F[V(esp+0x28)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
ecx=(t=((ecx)<<(0x5))|0);
eax=(t=((eax)+(ecx))|0);
fp[top]=fp[top]-F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(eax+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]-F[V(eax+0x8)>>2];
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x14)>>2]=fp[top];
fp[top+1]=fp[top-3];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x14)>>2];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
tmp=F[V(esp+0x1c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x18)>>2]=fp[top];
fp[top]=fp[top]*F[V(esp+0x18)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
eax=(eax&~65535)|(((sw)&65535)<<0);
fp[top-1]=fp[top-1]+fp[top-0];top--;
t=((eax>>8&255)&0x1);
fp[top-1]=fp[top];top--;
if(!t){pc=0x10710744;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
if(true){pc=0x10710748;continue;}
case 0x10710744:
fp[top+1]=F[V(esp+0x1c)>>2];top++;
case 0x10710748:
fp[top+1]=F[V(esp+0x20)>>2];top++;
tmp=fp[top-2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1071075b;continue;}
fp[top+1]=F[V(esp+0x20)>>2];top++;
if(true){pc=0x1071075d;continue;}
case 0x1071075b:
fp[top+1]=fp[top-1];top++;
case 0x1071075d:
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
top--;
if(!t){pc=0x1071076e;continue;}
top--;
if(true){pc=0x107107b2;continue;}
case 0x1071076e:
fp[top+1]=F[V(esp+0x20)>>2];top++;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x107107e7;continue;}
top--;
fp[top+1]=F[V(esp+0x20)>>2];top++;
fp[top]=Math.sqrt(fp[top]);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x114))|0);
esp+=4;return;
case 0x1071078e:
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=F[V(esp+0x1c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x107107a3;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
if(true){pc=0x107107a7;continue;}
case 0x107107a3:
fp[top+1]=F[V(esp+0x1c)>>2];top++;
case 0x107107a7:
tmp=F[V(esp+0x20)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x107107e3;continue;}
case 0x107107b2:
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=F[V(esp+0x1c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x107107d2;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
fp[top]=Math.sqrt(fp[top]);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x114))|0);
esp+=4;return;
case 0x107107d2:
fp[top+1]=F[V(esp+0x1c)>>2];top++;
fp[top]=Math.sqrt(fp[top]);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x114))|0);
esp+=4;return;
case 0x107107e3:
fp[top+1]=F[V(esp+0x20)>>2];top++;
case 0x107107e7:
fp[top]=Math.sqrt(fp[top]);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x114))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f1071cb60(){let pc=275893088,t=0,tmp=0; for(;;)switch(pc){
case 0x1071cb60:
esp=(t=((esp)-(0x10))|0);
ecx=I[V(0x10863b30)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
I[V(esp-=4)>>2]=esi;
edx=ecx;
I[V(esp-=4)>>2]=edi;
eax=(t=((eax)^(eax))|0);
edi=0x1085bdc0;
ecx=(t=((ecx)>>>(0x2))|0);
tmp=V(edi)>>2;I.fill(eax,tmp,tmp+ecx);edi+=ecx*4;ecx=0;
ecx=edx;
I[V(0x1081f868)>>2]=0x4b189680;
ecx=(t=((ecx)&(0x3))|0);
tmp=V(edi);B.fill(eax&255,tmp,tmp+ecx);edi+=ecx;ecx=0;
eax=I[V(0x107f0a28)>>2];
t=(eax)-(-0x1);
I[V(esp+0x10)>>2]=eax;
if(t){pc=0x1071cbd6;continue;}
eax=I[V(0x1073c17c)>>2];
I[V(esp+0x10)>>2]=-777;
eax=(t=((eax)-(1))|0);
I[V(0x1073c17c)>>2]=eax;
if(t<0){pc=0x1071cbc2;continue;}
eax=I[V(0x1073c178)>>2];
B[V(eax)]=0x7;
eax=(t=((eax)+(1))|0);
I[V(0x1073c178)>>2]=eax;
if(true){pc=0x1071cd6c;continue;}
case 0x1071cbc2:
I[V(esp-=4)>>2]=0x1073c178;
I[V(esp-=4)>>2]=0x7;
giveBack(0x1071cbc9);
esp=(t=((esp)+(0x8))|0);
if(true){pc=0x1071cd6c;continue;}
case 0x1071cbd6:
eax=I[V(esp+0x10)>>2];
I[V(esp+0x18)>>2]=0x0;
eax=(t=((eax)<<(0xd))|0);
I[V(esp+0x1c)>>2]=eax;
t=(W[V(eax+0x1078d310)>>1])-(0x0);
if(t<=0){pc=0x1071cd6c;continue;}
eax=(eax+0x1078c870);
I[V(esp+0x14)>>2]=eax;
case 0x1071cc01:
ecx=I[V(esp+0x14)>>2];
edi=(W[V(ecx)>>1]<<16>>16);
eax=(eax&~255)|(((B[V(edi+0x1085bdc0)])&255)<<0);
t=((eax>>0&255)<<24);
if(t){pc=0x1071cd45;continue;}
eax=I[V(0x1081fad8)>>2];
B[V(edi+0x1085bdc0)]=0x1;
t=(eax)-(0x1);
if(t){pc=0x1071cc45;continue;}
eax=I[V(0x107678f0)>>2];
edx=edi;
edx=(t=((edx)<<(0x7))|0);
ecx=(ecx&~255)|(((B[V(edx+eax+0x68)])&255)<<0);
t=((ecx>>0&255)<<24);
if(t<0){pc=0x1071cc45;continue;}
t=(I[V(0x107f410c)>>2])-(edi);
if(!t){pc=0x1071cd45;continue;}
case 0x1071cc45:
edx=I[V(0x107678f0)>>2];
ecx=edi;
ecx=(t=((ecx)<<(0x7))|0);
ecx=(t=((ecx)+(edx))|0);
eax=(eax&~255)|(((B[V(ecx+0x20)])&255)<<0);
edx=(W[V(ecx+0x8)>>1]<<16>>16);
esi=(W[V(ecx+0xa)>>1]<<16>>16);
ebx=(W[V(ecx+0xe)>>1]<<16>>16);
ebp=(W[V(ecx+0xc)>>1]<<16>>16);
t=((eax>>0&255)<<24);
if(!t){pc=0x1071cc89;continue;}
fp[top+1]=F[V(ecx+0x18)>>2];top++;
tmp=F[V(0x107391d0)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x1071ccb4;continue;}
fp[top+1]=F[V(ecx+0x18)>>2];top++;
tmp=F[V(0x10739148)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x1071ccb4;continue;}
case 0x1071cc89:
eax=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
esi=(t=((esi)<<(0x5))|0);
edx=(t=((edx)<<(0x5))|0);
esi=(t=((esi)+(eax))|0);
I[V(esp-=4)>>2]=0x1081f820;
edx=(t=((edx)+(eax))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=275893417; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t<0){pc=0x1071cd45;continue;}
case 0x1071ccb4:
eax=(eax&~255)|(((B[V(0x10863b74)])&255)<<0);
t=((eax>>0&255)<<24);
if(t){pc=0x1071cd45;continue;}
fp[top+1]=I[V(0x1073b314)>>2];top++;
fp[top+1]=F[V(0x1073b23c)>>2];top++;
fp[top+1]=I[V(0x1078c804)>>2];top++;
ecx=I[V(0x10778f70)>>2];
ebp=(t=((ebp)<<(0x5))|0);
fp[top]=F[V(ebp+ecx+0x8)>>2]-fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-2];
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1071cd43;continue;}
fp[top]=fp[top]*F[V(0x10739238)>>2];
ebx=(t=((ebx)<<(0x5))|0);
fp[top]=F[V(0x1078c4ec)>>2]-fp[top];
tmp=F[V(ebx+ecx+0x8)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x1071cd45;continue;}
eax=I[V(0x10779104)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=0x1078c828;
I[V(esp-=4)>>2]=edi;
I[V(esp-=4)>>2]=275893528; f1071c9c0();
tmp=F[V(0x1081f868)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
esp=(t=((esp)+(0xc))|0);
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1071cd43;continue;}
tmp=F[V(0x10739134)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
F[V(0x1081f868)>>2]=fp[top];top--;
I[V(0x107f5f58)>>2]=edi;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(t){pc=0x1071cd6c;continue;}
if(true){pc=0x1071cd45;continue;}
case 0x1071cd43:
top--;
case 0x1071cd45:
edx=I[V(esp+0x14)>>2];
ecx=I[V(esp+0x1c)>>2];
eax=I[V(esp+0x18)>>2];
edx=(t=((edx)+(0x2))|0);
I[V(esp+0x14)>>2]=edx;
eax=(t=((eax)+(1))|0);
edx=(W[V(ecx+0x1078d310)>>1]<<16>>16);
t=(eax)-(edx);
I[V(esp+0x18)>>2]=eax;
if(t<0){pc=0x1071cc01;continue;}
case 0x1071cd6c:
eax=I[V(0x107f0a18)>>2];
ecx=I[V(esp+0x10)>>2];
t=(ecx)-(eax);
if(!t){pc=0x1071cd87;continue;}
t=(eax)-(-0x1);
if(!t){pc=0x1071cd87;continue;}
I[V(esp+0x10)>>2]=eax;
if(true){pc=0x1071cbd6;continue;}
case 0x1071cd87:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x10))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f1071c9c0(){let pc=275892672,t=0,tmp=0; for(;;)switch(pc){
case 0x1071c9c0:
edx=I[V(esp+0x4)>>2];
ecx=I[V(0x107678f0)>>2];
esp=(t=((esp)-(0xac))|0);
I[V(esp-=4)>>2]=esi;
esi=edx;
esi=(t=((esi)<<(0x7))|0);
I[V(esp-=4)>>2]=edi;
eax=(eax&~255)|(((B[V(ecx+esi+0x20)])&255)<<0);
t=((eax>>0&255)<<24);
if(!t){pc=0x1071ca24;continue;}
fp[top+1]=F[V(0x10739190)>>2];top++;
fp[top]=fp[top]-F[V(0x1073b23c)>>2];
fp[top+1]=F[V(esp+0xc0)>>2];top++;
fp[top+1]=I[V(0x1073b314)>>2];top++;
eax=I[V(esp+0xbc)>>2];
I[V(esp-=4)>>2]=ecx;
fp[top-2]=fp[top-2]*fp[top-0];top--;
fp[top]=fp[top]*F[V(0x1073920c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=ecx;
F[V(esp)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=275892760; f107103e0();
esp=(t=((esp)+(0x10))|0);
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xac))|0);
esp+=4;return;
case 0x1071ca24:
eax=I[V(esp+0xbc)>>2];
edi=I[V(eax)>>2];
eax=I[V(eax+0x4)>>2];
I[V(esp+0xc)>>2]=eax;
I[V(esp+0x10)>>2]=edi;
fp[top+1]=F[V(esp+0x10)>>2];top++;
edi=I[V(ecx+esi+0x14)>>2];
eax=(ecx+esi+0x14);
fp[top+1]=F[V(esp+0xc)>>2];top++;
ecx=(ecx+esi+0x10);
I[V(esp+0x44)>>2]=edi;
edi=(esp+0x34);
fp[top+1]=F[V(ecx)>>2];top++;
fp[top]=-fp[top];
F[V(esp+0x48)>>2]=fp[top];top--;
fp[top]=fp[top]*F[V(ecx)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(eax)>>2];
ecx=(esp+0x14);
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edi;
fp[top-1]=fp[top-1]-fp[top-0];top--;
I[V(esp-=4)>>2]=edx;
F[V(esp+0x58)>>2]=fp[top];top--;
I[V(esp-=4)>>2]=275892852; f1071fad0();
esp=(t=((esp)+(0xc))|0);
t=(eax&eax);
if(!t){pc=0x1071caae;continue;}
fp[top+1]=F[V(esp+0x18)>>2];top++;
fp[top+1]=F[V(esp+0x14)>>2];top++;
fp[top]=fp[top]-F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]-F[V(esp+0xc)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x8)>>2]=fp[top];
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-2];
fp[top-1]=fp[top-1]+fp[top-0];top--;
fp[top]=Math.sqrt(fp[top]);
fp[top-1]=fp[top];top--;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xac))|0);
esp+=4;return;
case 0x1071caae:
eax=I[V(0x107678f0)>>2];
ecx=I[V(0x10778f70)>>2];
edx=(W[V(eax+esi+0x8)>>1]<<16>>16);
esi=(W[V(eax+esi+0xa)>>1]<<16>>16);
edx=(t=((edx)<<(0x5))|0);
esi=(t=((esi)<<(0x5))|0);
fp[top+1]=F[V(edx+ecx+0x4)>>2];top++;
fp[top+1]=F[V(edx+ecx)>>2];top++;
fp[top]=F[V(esp+0x10)>>2]-fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=F[V(esp+0xc)>>2]-fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x8)>>2]=fp[top];
eax=(edx+ecx);
fp[top+1]=fp[top-1];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-0]=fp[top-0]*fp[top-2];
fp[top+1]=F[V(esi+ecx)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
eax=(esi+ecx);
fp[top+1]=F[V(eax+0x4)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=Math.sqrt(fp[top]);
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=F[V(esp+0x10)>>2]-fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=F[V(esp+0xc)>>2]-fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0x8)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(esp+0x8)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(esp+0xc)>>2]=fp[top];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(esp+0x8)>>2];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-3]=fp[top];top--;
fp[top]=fp[top]*F[V(esp+0xc)>>2];
fp[top+1]=fp[top-2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=Math.sqrt(fp[top]);
F[V(esp+0x8)>>2]=fp[top];top--;
tmp=F[V(esp+0x8)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x1071cb4b;continue;}
top--;
fp[top+1]=F[V(esp+0x8)>>2];top++;
case 0x1071cb4b:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0xac))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f1071fad0(){let pc=275905232,t=0,tmp=0; for(;;)switch(pc){
case 0x1071fad0:
eax=I[V(esp+0x4)>>2];
ecx=I[V(0x107678f0)>>2];
esp=(t=((esp)-(0x2c))|0);
eax=(t=((eax)<<(0x7))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
edi=I[V(0x10778f70)>>2];
esi=(eax+ecx);
eax=(W[V(eax+ecx+0x8)>>1]<<16>>16);
ecx=(W[V(esi+0xa)>>1]<<16>>16);
eax=(t=((eax)<<(0x5))|0);
ecx=(t=((ecx)<<(0x5))|0);
fp[top+1]=F[V(eax+edi)>>2];top++;
tmp=F[V(ecx+edi)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
edx=(eax+edi);
ecx=(t=((ecx)+(edi))|0);
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x1071fb16;continue;}
eax=I[V(edx)>>2];
I[V(esp+0x38)>>2]=eax;
eax=I[V(ecx)>>2];
if(true){pc=0x1071fb1e;continue;}
case 0x1071fb16:
eax=I[V(ecx)>>2];
I[V(esp+0x38)>>2]=eax;
eax=I[V(edx)>>2];
case 0x1071fb1e:
fp[top+1]=F[V(edx+0x4)>>2];top++;
tmp=F[V(ecx+0x4)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
I[V(esp+0x8)>>2]=eax;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x1071fb3f;continue;}
edx=I[V(edx+0x4)>>2];
eax=I[V(ecx+0x4)>>2];
I[V(esp+0xc)>>2]=edx;
I[V(esp+0x10)>>2]=eax;
if(true){pc=0x1071fb4d;continue;}
case 0x1071fb3f:
ecx=I[V(ecx+0x4)>>2];
edx=I[V(edx+0x4)>>2];
I[V(esp+0xc)>>2]=ecx;
I[V(esp+0x10)>>2]=edx;
case 0x1071fb4d:
ecx=I[V(esp+0x3c)>>2];
eax=(esp+0x14);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=275905373; f10710060();
fp[top+1]=F[V(esp+0x20)>>2];top++;
eax=I[V(esp+0x4c)>>2];
edx=I[V(esp+0x24)>>2];
esp=(t=((esp)+(0xc))|0);
F[V(eax)>>2]=fp[top];top--;
fp[top+1]=F[V(esp+0x14)>>2];top++;
fp[top]=fp[top]-F[V(0x10739298)>>2];
I[V(eax+0x4)>>2]=edx;
tmp=F[V(esp+0x38)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x1071fbd0;continue;}
fp[top+1]=F[V(esp+0x14)>>2];top++;
fp[top]=fp[top]-F[V(0x10739140)>>2];
tmp=F[V(esp+0x8)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x1071fbd0;continue;}
fp[top+1]=F[V(esp+0x18)>>2];top++;
fp[top]=fp[top]-F[V(0x10739140)>>2];
tmp=F[V(esp+0xc)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x1071fbd0;continue;}
fp[top+1]=F[V(esp+0x18)>>2];top++;
fp[top]=fp[top]-F[V(0x10739298)>>2];
tmp=F[V(esp+0x10)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(t){pc=0x1071fbd0;continue;}
eax=0x1;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x2c))|0);
esp+=4;return;
case 0x1071fbd0:
edi=I[V(esp)>>2];esp+=4;
eax=(t=((eax)^(eax))|0);
esi=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x2c))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10710060(){let pc=275841120,t=0,tmp=0; for(;;)switch(pc){
case 0x10710060:
esp=(t=((esp)-(0x8))|0);
ecx=I[V(esp+0x10)>>2];
eax=I[V(esp+0xc)>>2];
edx=I[V(ecx+0x14)>>2];
fp[top+1]=F[V(eax+0x14)>>2];top++;
I[V(esp+0x10)>>2]=edx;
edx=I[V(eax+0x10)>>2];
fp[top+1]=fp[top-0];top++;
fp[top+1]=F[V(esp+0x10)>>2];top++;
I[V(esp+0x4)>>2]=edx;
edx=I[V(ecx+0x10)>>2];
fp[top]=fp[top]*F[V(esp+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
I[V(esp)>>2]=edx;
fp[top]=fp[top]*F[V(esp)>>2];
fp[top+1]=F[V(eax+0x18)>>2];top++;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
eax=I[V(ecx+0x18)>>2];
I[V(esp+0xc)>>2]=eax;
tmp=F[V(0x10739010)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=0;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x40);
if(!t){pc=0x107100b8;continue;}
top--;
fp[top+1]=F[V(0x107390e0)>>2];top++;
case 0x107100b8:
fp[top+1]=F[V(0x1073902c)>>2];top++;
fp[top-0]=fp[top-0]/fp[top-1];
eax=I[V(esp+0x14)>>2];
fp[top+1]=F[V(esp+0xc)>>2];top++;
fp[top+1]=fp[top-3];top++;
fp[top+1]=F[V(esp+0xc)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-6];
tmp=fp[top];fp[top]=fp[top-3];fp[top-3]=tmp;
fp[top-6]=fp[top];top--;
fp[top]=fp[top]*F[V(esp+0x10)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top]=fp[top]*F[V(esp)>>2];
tmp=fp[top];fp[top]=fp[top-4];fp[top-4]=tmp;
fp[top-2]=fp[top-2]-fp[top-0];top--;
fp[top]=fp[top]*F[V(esp+0x4)>>2];
fp[top-3]=fp[top-3]-fp[top-0];top--;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top-0]=fp[top-0]*fp[top-3];
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
F[V(eax)>>2]=fp[top];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(eax+0x4)>>2]=fp[top];top--;
top--;
top--;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f107108f0(){let pc=275843312,t=0,tmp=0; for(;;)switch(pc){
case 0x107108f0:
esp=(t=((esp)-(0x84))|0);
eax=I[V(0x1073b320)>>2];
ecx=I[V(0x10863ad8)>>2];
I[V(esp-=4)>>2]=ebx;
I[V(esp+0x14)>>2]=eax;
I[V(esp-=4)>>2]=ebp;
eax=(t=((eax)|(-0x1))|0);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
t=(ecx&ecx);
if(t){pc=0x10710915;continue;}
I[V(0x1073b320)>>2]=eax;
case 0x10710915:
ecx=0x8;
esi=0x1078c828;
edi=(esp+0x54);
I[V(esp+0x30)>>2]=eax;
eax=I[V(0x107f0a28)>>2];
I[V(esp+0x1c)>>2]=-856983133;
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
fp[top+1]=F[V(esp+0x5c)>>2];top++;
fp[top]=fp[top]-F[V(0x10739098)>>2];
eax=(t=((eax)<<(0xd))|0);
ecx=0x8;
esi=(esp+0x54);
t=(W[V(eax+0x1078ddb2)>>1])-(0x0);
edi=(esp+0x74);
tmp=ecx*4;if(tmp) B.copyWithin(V(edi),V(esi),V(esi)+tmp);edi+=tmp;esi+=tmp;ecx=0;
F[V(esp+0x5c)>>2]=fp[top];top--;
I[V(esp+0x18)>>2]=0x4ceb79a3;
I[V(esp+0x2c)>>2]=0x0;
I[V(esp+0x28)>>2]=eax;
if(t<=0){pc=0x10710ff7;continue;}
ecx=(eax+0x1078d312);
I[V(esp+0x24)>>2]=ecx;
ecx=I[V(0x107678f8)>>2];
case 0x10710988:
edx=I[V(esp+0x24)>>2];
esi=(W[V(edx)>>1]<<16>>16);
I[V(esp+0x14)>>2]=esi;
esi=(t=((esi)<<(0x7))|0);
eax=(eax&~65535)|(((W[V(ecx+esi+0x5a)>>1])&65535)<<0);
t=((eax>>0&65535))-(0x1f);
if(t<0){pc=0x107109c8;continue;}
t=((eax>>0&65535))-(0x27);
if(t>0){pc=0x107109c8;continue;}
eax=(eax&~255)|(((B[V(ecx+esi+0x72)])&255)<<0);
eax=(eax&~255)|((((t=(((eax>>0&255))+(1))|0))&255)<<0);
B[V(ecx+esi+0x72)]=(eax>>0&255);
edx=(edx&~255)|((((eax>>0&255))&255)<<0);
eax=(eax&~255)|(((B[V(ecx+esi+0x73)])&255)<<0);
edi=((eax>>0&255)<<16>>16);
edx=((edx>>0&255)<<16>>16);
edi=(t=((edi)-(1))|0);
t=(edx)-(edi);
if(t<=0){pc=0x107109c8;continue;}
eax=(eax&~255)|((((-(eax>>0&255))|0)&255)<<0);
B[V(ecx+esi+0x72)]=(eax>>0&255);
case 0x107109c8:
edi=(W[V(ecx+esi+0x4)>>1]<<16>>16);
ebp=(W[V(ecx+esi+0x6)>>1]<<16>>16);
ebx=(t=((ebx)^(ebx))|0);
t=(edi)-(ebp);
if(!t){pc=0x107109f3;continue;}
eax=I[V(esp+0x14)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275843554; f10724260();
esp=(t=((esp)+(0x4))|0);
t=(eax&eax);
if(t){pc=0x10710a04;continue;}
ecx=I[V(0x107678f8)>>2];
t=(edi)-(ebp);
if(t){pc=0x10710a0f;continue;}
case 0x107109f3:
ecx=I[V(esp+0x14)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=275843581; f107243e0();
esp=(t=((esp)+(0x4))|0);
t=(eax&eax);
if(!t){pc=0x10710a09;continue;}
case 0x10710a04:
ebx=0x1;
case 0x10710a09:
ecx=I[V(0x107678f8)>>2];
case 0x10710a0f:
edx=(W[V(ecx+esi)>>1]<<16>>16);
eax=I[V(0x10778f70)>>2];
edx=(t=((edx)<<(0x5))|0);
t=(ebx&ebx);
fp[top+1]=F[V(edx+eax+0x8)>>2];top++;
F[V(esp+0x10)>>2]=fp[top];top--;
if(!t){pc=0x10710b02;continue;}
t=(W[V(ecx+esi+0x5a)>>1])-(0xc8);
if(t){pc=0x10710a85;continue;}
fp[top+1]=I[V(0x1078c804)>>2];top++;
tmp=F[V(esp+0x10)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710b02;continue;}
t=(I[V(esp+0x20)>>2])-(-0x1);
if(t){pc=0x10710a79;continue;}
ecx=I[V(0x1078c830)>>2];
edx=I[V(0x1078c82c)>>2];
eax=I[V(0x1078c828)>>2];
I[V(esp-=4)>>2]=ecx;
ecx=I[V(0x1085ad9c)>>2];
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
giveBack(0x10710a6b);
ecx=I[V(0x107678f8)>>2];
esp=(t=((esp)+(0x10))|0);
case 0x10710a79:
edx=I[V(esp+0x14)>>2];
I[V(0x1073b320)>>2]=edx;
if(true){pc=0x10710b02;continue;}
case 0x10710a85:
fp[top+1]=I[V(0x1073b314)>>2];top++;
fp[top+1]=I[V(0x1078c804)>>2];top++;
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(0x1073b23c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10710acb;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=F[V(esp+0x1c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10710acb;continue;}
eax=I[V(esp+0x10)>>2];
edx=I[V(esp+0x14)>>2];
I[V(esp+0x1c)>>2]=eax;
I[V(esp+0x30)>>2]=edx;
case 0x10710acb:
eax=I[V(0x10855710)>>2];
edx=I[V(0x107678e0)>>2];
eax=(t=((eax)+(edx))|0);
I[V(esp+0x14)>>2]=eax;
fp[top+1]=I[V(esp+0x14)>>2];top++;
tmp=F[V(esp+0x10)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710b02;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=F[V(esp+0x18)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710b02;continue;}
eax=I[V(esp+0x10)>>2];
I[V(esp+0x18)>>2]=eax;
case 0x10710b02:
edx=I[V(esp+0x28)>>2];
eax=I[V(esp+0x2c)>>2];
edi=I[V(esp+0x24)>>2];
eax=(t=((eax)+(1))|0);
edx=(W[V(edx+0x1078ddb2)>>1]<<16>>16);
edi=(t=((edi)+(0x2))|0);
t=(eax)-(edx);
I[V(esp+0x2c)>>2]=eax;
I[V(esp+0x24)>>2]=edi;
if(t<0){pc=0x10710988;continue;}
eax=I[V(esp+0x28)>>2];
case 0x10710b2d:
ebx=(t=((ebx)^(ebx))|0);
t=(W[V(eax+0x1078d310)>>1])-((ebx>>0&65535));
if(t<=0){pc=0x10710c46;continue;}
edi=(eax+0x1078c870);
case 0x10710b42:
edx=(W[V(edi)>>1]<<16>>16);
esi=I[V(0x107678f0)>>2];
eax=edx;
eax=(t=((eax)<<(0x7))|0);
esi=(t=((esi)+(eax))|0);
eax=(eax&~255)|(((B[V(esi+0x20)])&255)<<0);
t=((eax>>0&255)<<24);
if(!t){pc=0x10710c2f;continue;}
fp[top+1]=F[V(esi+0x18)>>2];top++;
tmp=F[V(0x10739038)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10710b81;continue;}
fp[top+1]=F[V(esi+0x18)>>2];top++;
tmp=F[V(0x107390e8)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710c2f;continue;}
case 0x10710b81:
ecx=(esp+0x34);
eax=(esp+0x54);
I[V(esp-=4)>>2]=ecx;
ecx=(esp+0x78);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=275843990; f107102c0();
ecx=eax;
esp=(t=((esp)+(0x10))|0);
t=(ecx&ecx);
if(!t){pc=0x10710c29;continue;}
fp[top+1]=I[V(0x1073b314)>>2];top++;
fp[top+1]=I[V(0x1078c804)>>2];top++;
fp[top+1]=F[V(esp+0x3c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(0x1073b23c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10710bee;continue;}
t=(ecx)-(0x2);
if(t){pc=0x10710bee;continue;}
fp[top+1]=F[V(esp+0x3c)>>2];top++;
tmp=F[V(esp+0x1c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10710bee;continue;}
edx=I[V(esp+0x3c)>>2];
I[V(esp+0x30)>>2]=-1;
I[V(esp+0x1c)>>2]=edx;
case 0x10710bee:
eax=I[V(0x107678e0)>>2];
edx=I[V(0x10855710)>>2];
edx=(t=((edx)+(eax))|0);
I[V(esp+0x20)>>2]=edx;
fp[top+1]=I[V(esp+0x20)>>2];top++;
tmp=F[V(esp+0x3c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710c29;continue;}
t=(ecx)-(0x1);
if(t){pc=0x10710c29;continue;}
fp[top+1]=F[V(esp+0x3c)>>2];top++;
tmp=F[V(esp+0x18)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((ecx>>0&255)&(eax>>8&255));
if(!t){pc=0x10710c29;continue;}
eax=I[V(esp+0x3c)>>2];
I[V(esp+0x18)>>2]=eax;
case 0x10710c29:
ecx=I[V(0x107678f8)>>2];
case 0x10710c2f:
edx=I[V(esp+0x28)>>2];
ebx=(t=((ebx)+(1))|0);
edi=(t=((edi)+(0x2))|0);
eax=(W[V(edx+0x1078d310)>>1]<<16>>16);
t=(ebx)-(eax);
if(t<0){pc=0x10710b42;continue;}
case 0x10710c46:
eax=I[V(0x107f0a18)>>2];
t=(eax&eax);
if(t<0){pc=0x10710f02;continue;}
eax=(t=((eax)<<(0xd))|0);
ebx=eax;
I[V(esp+0x2c)>>2]=0x0;
I[V(esp+0x28)>>2]=ebx;
t=(W[V(ebx+0x1078ddb2)>>1])-(0x0);
if(t<=0){pc=0x10710ded;continue;}
edx=(ebx+0x1078d312);
I[V(esp+0x24)>>2]=edx;
case 0x10710c7c:
eax=I[V(esp+0x24)>>2];
esi=(W[V(eax)>>1]<<16>>16);
I[V(esp+0x14)>>2]=esi;
esi=(t=((esi)<<(0x7))|0);
eax=(eax&~65535)|(((W[V(ecx+esi+0x5a)>>1])&65535)<<0);
t=((eax>>0&65535))-(0x1f);
if(t<0){pc=0x10710cbc;continue;}
t=((eax>>0&65535))-(0x27);
if(t>0){pc=0x10710cbc;continue;}
eax=(eax&~255)|(((B[V(ecx+esi+0x72)])&255)<<0);
eax=(eax&~255)|((((t=(((eax>>0&255))+(1))|0))&255)<<0);
B[V(ecx+esi+0x72)]=(eax>>0&255);
edx=(edx&~255)|((((eax>>0&255))&255)<<0);
eax=(eax&~255)|(((B[V(ecx+esi+0x73)])&255)<<0);
edi=((eax>>0&255)<<16>>16);
edx=((edx>>0&255)<<16>>16);
edi=(t=((edi)-(1))|0);
t=(edx)-(edi);
if(t<=0){pc=0x10710cbc;continue;}
eax=(eax&~255)|((((-(eax>>0&255))|0)&255)<<0);
B[V(ecx+esi+0x72)]=(eax>>0&255);
case 0x10710cbc:
ebp=(W[V(ecx+esi+0x4)>>1]<<16>>16);
ebx=(W[V(ecx+esi+0x6)>>1]<<16>>16);
edi=(t=((edi)^(edi))|0);
t=(ebp)-(ebx);
if(!t){pc=0x10710ce7;continue;}
eax=I[V(esp+0x14)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275844310; f10724260();
esp=(t=((esp)+(0x4))|0);
t=(eax&eax);
if(t){pc=0x10710cf8;continue;}
ecx=I[V(0x107678f8)>>2];
t=(ebp)-(ebx);
if(t){pc=0x10710d03;continue;}
case 0x10710ce7:
ecx=I[V(esp+0x14)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=275844337; f107243e0();
esp=(t=((esp)+(0x4))|0);
t=(eax&eax);
if(!t){pc=0x10710cfd;continue;}
case 0x10710cf8:
edi=0x1;
case 0x10710cfd:
ecx=I[V(0x107678f8)>>2];
case 0x10710d03:
edx=(W[V(ecx+esi)>>1]<<16>>16);
eax=I[V(0x10778f70)>>2];
edx=(t=((edx)<<(0x5))|0);
t=(edi&edi);
fp[top+1]=F[V(edx+eax+0x8)>>2];top++;
F[V(esp+0x10)>>2]=fp[top];top--;
if(!t){pc=0x10710dc2;continue;}
t=(W[V(ecx+esi+0x5a)>>1])-(0xc8);
if(t){pc=0x10710d45;continue;}
fp[top+1]=I[V(0x1078c804)>>2];top++;
tmp=F[V(esp+0x10)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710d45;continue;}
edx=I[V(esp+0x14)>>2];
I[V(0x1073b320)>>2]=edx;
if(true){pc=0x10710dc2;continue;}
case 0x10710d45:
fp[top+1]=I[V(0x1073b314)>>2];top++;
fp[top+1]=I[V(0x1078c804)>>2];top++;
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(0x1073b23c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10710d8b;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=F[V(esp+0x1c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10710d8b;continue;}
eax=I[V(esp+0x10)>>2];
edx=I[V(esp+0x14)>>2];
I[V(esp+0x1c)>>2]=eax;
I[V(esp+0x30)>>2]=edx;
case 0x10710d8b:
eax=I[V(0x107678e0)>>2];
edx=I[V(0x10855710)>>2];
edx=(t=((edx)+(eax))|0);
I[V(esp+0x20)>>2]=edx;
fp[top+1]=I[V(esp+0x20)>>2];top++;
tmp=F[V(esp+0x10)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710dc2;continue;}
fp[top+1]=F[V(esp+0x10)>>2];top++;
tmp=F[V(esp+0x18)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710dc2;continue;}
eax=I[V(esp+0x10)>>2];
I[V(esp+0x18)>>2]=eax;
case 0x10710dc2:
edx=I[V(esp+0x28)>>2];
eax=I[V(esp+0x2c)>>2];
edi=I[V(esp+0x24)>>2];
eax=(t=((eax)+(1))|0);
edx=(W[V(edx+0x1078ddb2)>>1]<<16>>16);
edi=(t=((edi)+(0x2))|0);
t=(eax)-(edx);
I[V(esp+0x2c)>>2]=eax;
I[V(esp+0x24)>>2]=edi;
if(t<0){pc=0x10710c7c;continue;}
ebx=I[V(esp+0x28)>>2];
case 0x10710ded:
ebp=(t=((ebp)^(ebp))|0);
t=(W[V(ebx+0x1078d310)>>1])-((ebp>>0&65535));
if(t<=0){pc=0x10710f02;continue;}
edi=(ebx+0x1078c870);
case 0x10710e02:
edx=(W[V(edi)>>1]<<16>>16);
esi=I[V(0x107678f0)>>2];
eax=edx;
eax=(t=((eax)<<(0x7))|0);
esi=(t=((esi)+(eax))|0);
eax=(eax&~255)|(((B[V(esi+0x20)])&255)<<0);
t=((eax>>0&255)<<24);
if(!t){pc=0x10710eef;continue;}
fp[top+1]=F[V(esi+0x18)>>2];top++;
tmp=F[V(0x10739038)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10710e41;continue;}
fp[top+1]=F[V(esi+0x18)>>2];top++;
tmp=F[V(0x107390e8)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710eef;continue;}
case 0x10710e41:
ecx=(esp+0x34);
eax=(esp+0x54);
I[V(esp-=4)>>2]=ecx;
ecx=(esp+0x78);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=275844694; f107102c0();
ecx=eax;
esp=(t=((esp)+(0x10))|0);
t=(ecx&ecx);
if(!t){pc=0x10710ee9;continue;}
fp[top+1]=I[V(0x1073b314)>>2];top++;
fp[top+1]=I[V(0x1078c804)>>2];top++;
fp[top+1]=F[V(esp+0x3c)>>2];top++;
tmp=fp[top];fp[top]=fp[top-2];fp[top-2]=tmp;
fp[top]=fp[top]*F[V(0x1073b23c)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top-1]=fp[top-1]+fp[top-0];top--;
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10710eae;continue;}
t=(ecx)-(0x2);
if(t){pc=0x10710eae;continue;}
fp[top+1]=F[V(esp+0x3c)>>2];top++;
tmp=F[V(esp+0x1c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(t){pc=0x10710eae;continue;}
edx=I[V(esp+0x3c)>>2];
I[V(esp+0x30)>>2]=-1;
I[V(esp+0x1c)>>2]=edx;
case 0x10710eae:
eax=I[V(0x107678e0)>>2];
edx=I[V(0x10855710)>>2];
edx=(t=((edx)+(eax))|0);
I[V(esp+0x20)>>2]=edx;
fp[top+1]=I[V(esp+0x20)>>2];top++;
tmp=F[V(esp+0x3c)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x10710ee9;continue;}
t=(ecx)-(0x1);
if(t){pc=0x10710ee9;continue;}
fp[top+1]=F[V(esp+0x3c)>>2];top++;
tmp=F[V(esp+0x18)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((ecx>>0&255)&(eax>>8&255));
if(!t){pc=0x10710ee9;continue;}
eax=I[V(esp+0x3c)>>2];
I[V(esp+0x18)>>2]=eax;
case 0x10710ee9:
ecx=I[V(0x107678f8)>>2];
case 0x10710eef:
edx=(W[V(ebx+0x1078d310)>>1]<<16>>16);
ebp=(t=((ebp)+(1))|0);
edi=(t=((edi)+(0x2))|0);
t=(ebp)-(edx);
if(t<0){pc=0x10710e02;continue;}
case 0x10710f02:
edx=I[V(esp+0x30)>>2];
esi=(t=((esi)^(esi))|0);
t=(edx)-(esi);
if(t<0){pc=0x10710fc8;continue;}
eax=edx;
eax=(t=((eax)<<(0x7))|0);
ecx=(t=((ecx)+(eax))|0);
eax=(eax&~65535)|(((W[V(ecx+0x5a)>>1])&65535)<<0);
t=((eax>>0&65535))-(0xa);
if(t<0){pc=0x10710f27;continue;}
t=((eax>>0&65535))-(0x1d);
if(t<=0){pc=0x10710f31;continue;}
case 0x10710f27:
t=((eax>>0&65535))-(0x3e7);
if(t){pc=0x10710fc8;continue;}
case 0x10710f31:
t=(I[V(0x10779108)>>2])-(esi);
if(t){pc=0x10710fc8;continue;}
t=(I[V(0x1073b31c)>>2])-(edx);
if(!t){pc=0x10710fd2;continue;}
eax=(eax&~255)|(((B[V(ecx+0x74)])&255)<<0);
I[V(0x1073b31c)>>2]=edx;
t=((eax>>0&255)<<24);
if(!t){pc=0x10710f68;continue;}
I[V(0x10863adc)>>2]=0x1;
I[V(0x10863ae0)>>2]=esi;
if(true){pc=0x10710f78;continue;}
case 0x10710f68:
I[V(0x10863adc)>>2]=esi;
I[V(0x10863ae0)>>2]=0x1;
case 0x10710f78:
edx=(W[V(ecx+0x4)>>1]<<16>>16);
esi=(W[V(ecx)>>1]<<16>>16);
ecx=I[V(0x10778f70)>>2];
edx=(t=((edx)<<(0x5))|0);
esi=(t=((esi)<<(0x5))|0);
eax=(edx+ecx);
ecx=(t=((ecx)+(esi))|0);
edx=I[V(0x1073b2f4)>>2];
fp[top+1]=F[V(ecx+0x4)>>2];top++;
fp[top+1]=F[V(ecx)>>2];top++;
fp[top]=fp[top]+F[V(eax)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]+F[V(eax+0x4)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(0x10739008)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
fp[top]=fp[top]*F[V(0x10739008)>>2];
tmp=fp[top];fp[top]=fp[top-1];fp[top-1]=tmp;
F[V(0x1081f8e4)>>2]=fp[top];top--;
I[V(0x10863ab8)>>2]=edx;
F[V(0x1081f8dc)>>2]=fp[top];top--;
if(true){pc=0x10710fd2;continue;}
case 0x10710fc8:
I[V(0x1073b31c)>>2]=-1;
case 0x10710fd2:
fp[top+1]=F[V(esp+0x1c)>>2];top++;
eax=I[V(esp+0x98)>>2];
ecx=I[V(esp+0x9c)>>2];
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
F[V(eax)>>2]=fp[top];top--;
fp[top+1]=F[V(esp+0x10)>>2];top++;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
F[V(ecx)>>2]=fp[top];top--;
esp=(t=((esp)+(0x84))|0);
esp+=4;return;
case 0x10710ff7:
ecx=I[V(0x107678f8)>>2];
if(true){pc=0x10710b2d;continue;}
default:throw Error("unreachable");}}
function f10724260(){let pc=275923552,t=0,tmp=0; for(;;)switch(pc){
case 0x10724260:
eax=I[V(esp+0x4)>>2];
ecx=I[V(0x107678f8)>>2];
eax=(t=((eax)<<(0x7))|0);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=ebp;
ebx=(ebx&~255)|(((B[V(eax+ecx+0x5e)])&255)<<0);
edx=(eax+ecx);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
eax=(W[V(edx)>>1]<<16>>16);
ecx=(W[V(edx+0x2)>>1]<<16>>16);
esi=(W[V(edx+0x4)>>1]<<16>>16);
edi=(W[V(edx+0x6)>>1]<<16>>16);
t=((ebx>>0&255)<<24);
if(t){pc=0x10724335;continue;}
edx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
eax=(t=((eax)<<(0x5))|0);
ebp=eax;
ecx=(t=((ecx)<<(0x5))|0);
ebx=ecx;
eax=(edx+ebp);
edx=(t=((edx)+(ebx))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275923633; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t>0){pc=0x107243cb;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
esi=(t=((esi)<<(0x5))|0);
eax=(ecx+ebx);
ecx=(t=((ecx)+(esi))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275923671; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t>0){pc=0x107243cb;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
edi=(t=((edi)<<(0x5))|0);
eax=(ecx+esi);
ecx=(t=((ecx)+(edi))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275923709; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t>0){pc=0x107243cb;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
eax=(ecx+edi);
ecx=(t=((ecx)+(ebp))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275923744; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t>0){pc=0x107243cb;continue;}
eax=0x1;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x10724335:
edx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
eax=(t=((eax)<<(0x5))|0);
ebp=eax;
ecx=(t=((ecx)<<(0x5))|0);
ebx=ecx;
eax=(edx+ebp);
edx=(t=((edx)+(ebx))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275923799; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t<0){pc=0x107243cb;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
esi=(t=((esi)<<(0x5))|0);
eax=(ecx+ebx);
ecx=(t=((ecx)+(esi))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275923833; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t<0){pc=0x107243cb;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
edi=(t=((edi)<<(0x5))|0);
eax=(ecx+esi);
ecx=(t=((ecx)+(edi))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275923867; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t<0){pc=0x107243cb;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
eax=(ecx+edi);
ecx=(t=((ecx)+(ebp))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275923898; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t<0){pc=0x107243cb;continue;}
eax=0x1;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x107243cb:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(t=((eax)^(eax))|0);
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f107243e0(){let pc=275923936,t=0,tmp=0; for(;;)switch(pc){
case 0x107243e0:
eax=I[V(esp+0x4)>>2];
ecx=I[V(0x107678f8)>>2];
eax=(t=((eax)<<(0x7))|0);
I[V(esp-=4)>>2]=ebx;
I[V(esp-=4)>>2]=esi;
ebx=(ebx&~255)|(((B[V(eax+ecx+0x5e)])&255)<<0);
edx=(eax+ecx);
t=((ebx>>0&255)<<24);
eax=(W[V(edx)>>1]<<16>>16);
ecx=(W[V(edx+0x2)>>1]<<16>>16);
esi=(W[V(edx+0x4)>>1]<<16>>16);
I[V(esp-=4)>>2]=edi;
if(t){pc=0x10724481;continue;}
edx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
eax=(t=((eax)<<(0x5))|0);
ebx=eax;
ecx=(t=((ecx)<<(0x5))|0);
edi=ecx;
eax=(edx+ebx);
edx=(t=((edx)+(edi))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275924008; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t>0){pc=0x107244f4;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
esi=(t=((esi)<<(0x5))|0);
eax=(ecx+edi);
ecx=(t=((ecx)+(esi))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275924046; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t>0){pc=0x107244f4;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
eax=(ecx+esi);
ecx=(t=((ecx)+(ebx))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275924081; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t>0){pc=0x107244f4;continue;}
eax=0x1;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x10724481:
edx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
eax=(t=((eax)<<(0x5))|0);
ebx=eax;
ecx=(t=((ecx)<<(0x5))|0);
edi=ecx;
eax=(edx+ebx);
edx=(t=((edx)+(edi))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275924131; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t<0){pc=0x107244f4;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
esi=(t=((esi)<<(0x5))|0);
eax=(ecx+edi);
ecx=(t=((ecx)+(esi))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275924165; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t<0){pc=0x107244f4;continue;}
ecx=I[V(0x10778f70)>>2];
I[V(esp-=4)>>2]=0x1078c828;
eax=(ecx+esi);
ecx=(t=((ecx)+(ebx))|0);
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275924196; f10710010();
esp=(t=((esp)+(0x10))|0);
t=(eax&eax);
if(t<0){pc=0x107244f4;continue;}
eax=0x1;
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
case 0x107244f4:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
eax=(t=((eax)^(eax))|0);
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f1071bbda(entry){let pc=entry||275889114,t=0,tmp=0; for(;;)switch(pc){
case 0x1071bbda:
ecx=I[V(esp+0x30)>>2];
I[V(esp+0x2c)>>2]=0x1;
t=(ecx)-(esi);
I[V(esp+0x24)>>2]=esi;
I[V(esp+0x20)>>2]=esi;
I[V(esp+0x14)>>2]=esi;
if(t<=0){pc=0x1071bec8;continue;}
edi=I[V(0x108639bc)>>2];
esi=I[V(0x1073b220)>>2];
ebp=I[V(0x107678f8)>>2];
ebx=I[V(0x1073b228)>>2];
edx=(esp+0x3c);
ecx=(esp+0x424);
I[V(esp+0x1c)>>2]=edx;
edx=I[V(0x1073b224)>>2];
I[V(esp+0x18)>>2]=ecx;
ecx=I[V(0x107678f0)>>2];
I[V(esp+0x28)>>2]=eax;
if(true){pc=0x1071bc4f;continue;}
case 0x1071bc37:
edx=I[V(0x1073b224)>>2];
ebx=I[V(0x1073b228)>>2];
edi=I[V(0x108639bc)>>2];
esi=I[V(0x1073b220)>>2];
case 0x1071bc4f:
eax=I[V(esp+0x28)>>2];
eax=I[V(eax)>>2];
t=(eax&0x10000000);
if(!t){pc=0x1071bc6b;continue;}
eax=(t=((eax)&(-268435457))|0);
I[V(esp+0x10)>>2]=0x20;
if(true){pc=0x1071bc73;continue;}
case 0x1071bc6b:
I[V(esp+0x10)>>2]=0x2;
case 0x1071bc73:
t=(eax)-(edi);
if(t<0){pc=0x1071bd97;continue;}
t=(eax)-(esi);
if(t>=0){pc=0x1071bd9f;continue;}
eax=(t=((eax)-(edi))|0);
esi=eax;
esi=(t=((esi)<<(0x7))|0);
edx=(edx&~255)|(((B[V(ecx+esi+0x68)])&255)<<0);
t=((edx>>0&255)<<24);
if(t>=0){pc=0x1071bea8;continue;}
edx=(edx&~255)|(((B[V(ecx+esi+0x70)])&255)<<0);
t=((edx>>0&255)<<24);
if(!t){pc=0x1071bea8;continue;}
ebx=(ebx&~65535)|(((W[V(ecx+esi+0x24)>>1])&65535)<<0);
t=((ebx>>0&65535))-(0x4);
if(!t){pc=0x1071bea8;continue;}
edx=(B[V(ecx+esi+0x21)]<<24>>24);
t=(edx)-(I[V(0x107f0a28)>>2]);
edi=(B[V(ecx+esi+0x22)]<<24>>24);
if(!t){pc=0x1071bcec;continue;}
t=(edi)-(I[V(0x107f0a28)>>2]);
if(!t){pc=0x1071bcec;continue;}
t=(I[V(0x107f0a18)>>2])-(0x0);
if(t<0){pc=0x1071bea8;continue;}
t=(edx)-(I[V(0x107f0a18)>>2]);
if(!t){pc=0x1071bcec;continue;}
t=(edi)-(I[V(0x107f0a18)>>2]);
if(t){pc=0x1071bea8;continue;}
case 0x1071bcec:
t=(edi&edi);
if(t>=0){pc=0x1071bcff;continue;}
t=((ebx>>0&65535))-(0x46);
if(!t){pc=0x1071bcff;continue;}
ecx=I[V(esp+0x10)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=0x1;
if(true){pc=0x1071bd06;continue;}
case 0x1071bcff:
ecx=I[V(esp+0x10)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=0x0;
case 0x1071bd06:
edx=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=275889427; f10724500();
ecx=I[V(0x107678f0)>>2];
eax=I[V(0x10778f70)>>2];
edx=(W[V(ecx+esi+0xc)>>1]<<16>>16);
edi=(W[V(ecx+esi+0xe)>>1]<<16>>16);
edx=(t=((edx)<<(0x5))|0);
edi=(t=((edi)<<(0x5))|0);
fp[top+1]=F[V(edx+eax+0x8)>>2];top++;
fp[top+1]=F[V(edi+eax+0x8)>>2];top++;
edx=(edx+eax+0x8);
edi=(edi+eax+0x8);
tmp=fp[top-1];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=2;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x1);
if(!t){pc=0x1071bd4b;continue;}
fp[top+1]=F[V(edx)>>2];top++;
if(true){pc=0x1071bd4d;continue;}
case 0x1071bd4b:
fp[top+1]=F[V(edi)>>2];top++;
case 0x1071bd4d:
tmp=F[V(0x1073b324)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x1071bd6b;continue;}
eax=I[V(0x10863a9c)>>2];
edx=(t=((edx)^(edx))|0);
tmp=I[V(0x1073b24c)>>2]>>>0;edx=(eax>>>0)%tmp|0;eax=(eax>>>0)/tmp|0;
t=(edx&edx);
if(true){pc=0x1071bd72;continue;}
case 0x1071bd6b:
t=(B[V(0x10863a9c)]&0x1);
case 0x1071bd72:
if(t){pc=0x1071c9b5;continue;}
edx=(W[V(ecx+esi+0x5e)>>1]<<16>>16);
eax=(ecx+esi+0x5e);
ebp=I[V(0x107678f8)>>2];
edx=(edx&~65535)|(((W[V(4*edx+0x10767100)>>1])&65535)<<0);
W[V(eax)>>1]=(edx>>0&65535);
if(true){pc=0x1071bea8;continue;}
case 0x1071bd97:
t=(eax)-(esi);
if(t<0){pc=0x1071c934;continue;}
case 0x1071bd9f:
t=(eax)-(edx);
if(t>=0){pc=0x1071c938;continue;}
eax=(t=((eax)-(esi))|0);
edi=I[V(0x107f0a28)>>2];
esi=eax;
esi=(t=((esi)<<(0x7))|0);
edx=(B[V(ebp+esi+0x5c)]<<24>>24);
ebx=(B[V(ebp+esi+0x5d)]<<24>>24);
t=(edx)-(edi);
if(!t){pc=0x1071bde0;continue;}
t=(ebx)-(edi);
if(!t){pc=0x1071bde0;continue;}
edi=I[V(0x107f0a18)>>2];
t=(edi&edi);
if(t<0){pc=0x1071bea8;continue;}
t=(edx)-(edi);
if(!t){pc=0x1071bde0;continue;}
t=(ebx)-(edi);
if(t){pc=0x1071bea8;continue;}
case 0x1071bde0:
edi=(edi&~65535)|(((W[V(ebp+esi+0x5a)>>1])&65535)<<0);
t=((edi>>0&65535))-(0xa);
if(t<0){pc=0x1071bdf5;continue;}
t=((edi>>0&65535))-(0x1d);
if(t<=0){pc=0x1071bea8;continue;}
case 0x1071bdf5:
t=((edi>>0&65535))-(0x3e7);
if(!t){pc=0x1071bea8;continue;}
t=(eax)-(0x2);
if(t<0){pc=0x1071be28;continue;}
edx=(edx&~65535)|(((W[V(ebp+esi-0xa6)>>1])&65535)<<0);
t=((edx>>0&65535))-(0xa);
if(t<0){pc=0x1071be1d;continue;}
t=((edx>>0&65535))-(0x1d);
if(t<=0){pc=0x1071bea8;continue;}
case 0x1071be1d:
t=((edx>>0&65535))-(0x3e7);
if(!t){pc=0x1071bea8;continue;}
case 0x1071be28:
t=((edi>>0&65535))-(0xc8);
if(!t){pc=0x1071bea8;continue;}
t=((edi>>0&65535))-(0x46);
if(!t){pc=0x1071bea8;continue;}
t=(ebx&ebx);
if(t<0){pc=0x1071be42;continue;}
ecx=I[V(esp+0x10)>>2];
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=0x0;
if(true){pc=0x1071be49;continue;}
case 0x1071be42:
edx=I[V(esp+0x10)>>2];
I[V(esp-=4)>>2]=edx;
I[V(esp-=4)>>2]=0x1;
case 0x1071be49:
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275889743; f107248d0();
ebp=I[V(0x107678f8)>>2];
ecx=I[V(0x10778f70)>>2];
eax=(W[V(ebp+esi)>>1]<<16>>16);
eax=(t=((eax)<<(0x5))|0);
fp[top+1]=F[V(eax+ecx+0x8)>>2];top++;
tmp=F[V(0x1073b324)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x1071be85;continue;}
eax=I[V(0x10863a9c)>>2];
edx=(t=((edx)^(edx))|0);
tmp=I[V(0x1073b24c)>>2]>>>0;edx=(eax>>>0)%tmp|0;eax=(eax>>>0)/tmp|0;
t=(edx&edx);
if(true){pc=0x1071be8c;continue;}
case 0x1071be85:
t=(B[V(0x10863a9c)]&0x1);
case 0x1071be8c:
if(t){pc=0x1071bea2;continue;}
edx=(W[V(ebp+esi+0x58)>>1]<<16>>16);
eax=(ebp+esi+0x58);
ecx=(ecx&~65535)|(((W[V(4*edx+0x10766890)>>1])&65535)<<0);
W[V(eax)>>1]=(ecx>>0&65535);
case 0x1071bea2:
ecx=I[V(0x107678f0)>>2];
case 0x1071bea8:
eax=I[V(esp+0x14)>>2];
esi=I[V(esp+0x28)>>2];
edx=I[V(esp+0x30)>>2];
eax=(t=((eax)+(1))|0);
esi=(t=((esi)+(0x4))|0);
t=(eax)-(edx);
I[V(esp+0x14)>>2]=eax;
I[V(esp+0x28)>>2]=esi;
if(t<0){pc=0x1071bc37;continue;}
case 0x1071bec8:
giveBack(0x1071bec8);
case 0x1071c934:
t=(eax)-(edx);
if(t<0){pc=0x1071c970;continue;}
case 0x1071c938:
t=(eax)-(ebx);
if(t>=0){pc=0x1071c978;continue;}
ecx=I[V(esp+0x2c)>>2];
t=(ecx&ecx);
if(!t){pc=0x1071c94c;continue;}
I[V(esp+0x2c)>>2]=0x0;
case 0x1071c94c:
ecx=I[V(esp+0x18)>>2];
edi=I[V(esp+0x20)>>2];
eax=(t=((eax)-(edx))|0);
edi=(t=((edi)+(1))|0);
I[V(ecx)>>2]=eax;
ecx=(t=((ecx)+(0x4))|0);
eax=(t=((eax)+(edx))|0);
edx=I[V(0x1085ac74)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp+0x24)>>2]=edi;
I[V(esp+0x1c)>>2]=ecx;
I[V(esp-=4)>>2]=edx;
if(true){pc=0x1071c99f;continue;}
case 0x1071c970:
t=(eax)-(ebx);
if(t<0){pc=0x1071bea8;continue;}
case 0x1071c978:
ecx=I[V(0x1073b228)>>2];
edx=I[V(esp+0x1c)>>2];
edi=I[V(esp+0x24)>>2];
eax=(t=((eax)-(ecx))|0);
I[V(edx)>>2]=eax;
edi=(t=((edi)+(1))|0);
edx=(t=((edx)+(0x4))|0);
eax=(t=((eax)+(ecx))|0);
I[V(esp-=4)>>2]=eax;
eax=I[V(0x1085ac74)>>2];
I[V(esp+0x28)>>2]=edi;
I[V(esp+0x20)>>2]=edx;
I[V(esp-=4)>>2]=eax;
case 0x1071c99f:
giveBack(0x1071c99f);
ecx=I[V(0x107678f0)>>2];
ebp=I[V(0x107678f8)>>2];
if(true){pc=0x1071bea8;continue;}
case 0x1071c9b5:
ebp=I[V(0x107678f8)>>2];
if(true){pc=0x1071bea8;continue;}
default:throw Error("unreachable");}}
// Return to an unhandled native call, with the original nested stack intact.
// WALK3D corridor surface passes. Preserve both visibility lists, all
// signed counters and animated surface updates in their original order.
function f10726ab0(){let pc=275933872,t=0,tmp=0; for(;;)switch(pc){
case 0x10726ab0:
esp=(t=((esp)-(0x8))|0);
eax=I[V(0x107f0a28)>>2];
I[V(esp-=4)>>2]=ebx;
eax=(t=((eax)<<(0xd))|0);
I[V(esp-=4)>>2]=ebp;
ebx=eax;
ebp=(t=((ebp)^(ebp))|0);
I[V(esp-=4)>>2]=esi;
t=((W[V(ebx+0x1078d310)>>1])<<16>>16)-(((ebp>>0&65535))<<16>>16);
I[V(esp-=4)>>2]=edi;
I[V(esp+0x10)>>2]=ebx;
if(t<=0){pc=0x10726b5d;continue;}
eax=I[V(0x107678f0)>>2];
edi=(ebx+0x1078c870);
case 0x10726adf:
ecx=(W[V(edi)>>1]<<16>>16);
esi=ecx;
esi=(t=((esi)<<(0x7))|0);
edx=(edx&~255)|(((B[V(eax+esi+0x68)])&255)<<0);
t=((edx>>0&255)<<24);
if(t<0){pc=0x10726b16;continue;}
eax=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275933951; f10724500();
eax=I[V(0x107678f0)>>2];
ecx=(W[V(eax+esi+0x5e)>>1]<<16>>16);
edx=(edx&~65535)|(((W[V(4*ecx+0x10767100)>>1])&65535)<<0);
W[V(eax+esi+0x5e)>>1]=(edx>>0&65535);
case 0x10726b16:
ecx=(ecx&~65535)|(((W[V(eax+esi+0x24)>>1])&65535)<<0);
t=(((ecx>>0&65535))<<16>>16)-((0x1f)<<16>>16);
if(t<0){pc=0x10726b48;continue;}
t=(((ecx>>0&65535))<<16>>16)-((0x27)<<16>>16);
if(t>0){pc=0x10726b48;continue;}
edx=(edx&~255)|(((B[V(eax+esi+0x6e)])&255)<<0);
ecx=(eax+esi+0x6e);
edx=(edx&~255)|((((t=(((edx>>0&255))+(1))|0))&255)<<0);
B[V(ecx)]=(edx>>0&255);
ebx=(ebx&~255)|((((edx>>0&255))&255)<<0);
edx=(edx&~255)|(((B[V(eax+esi+0x6f)])&255)<<0);
esi=((edx>>0&255)<<16>>16);
ebx=((ebx>>0&255)<<16>>16);
esi=(t=((esi)-(1))|0);
t=(ebx)-(esi);
if(t<=0){pc=0x10726b48;continue;}
edx=(edx&~255)|((((-(edx>>0&255))|0)&255)<<0);
B[V(ecx)]=(edx>>0&255);
case 0x10726b48:
ebx=I[V(esp+0x10)>>2];
ebp=(t=((ebp)+(1))|0);
edi=(t=((edi)+(0x2))|0);
ecx=(W[V(ebx+0x1078d310)>>1]<<16>>16);
t=(ebp)-(ecx);
if(t<0){pc=0x10726adf;continue;}
if(true){pc=0x10726b62;continue;}
case 0x10726b5d:
eax=I[V(0x107678f0)>>2];
case 0x10726b62:
ebp=(t=((ebp)^(ebp))|0);
t=((W[V(ebx+0x1078ddb2)>>1])<<16>>16)-(((ebp>>0&65535))<<16>>16);
if(t<=0){pc=0x10726bc5;continue;}
edi=I[V(0x107678f8)>>2];
ebx=(ebx+0x1078d312);
case 0x10726b79:
ecx=(W[V(ebx)>>1]<<16>>16);
esi=ecx;
esi=(t=((esi)<<(0x7))|0);
t=((W[V(edi+esi+0x5a)>>1])<<16>>16)-((0x46)<<16>>16);
if(t){pc=0x10726bb0;continue;}
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=275934099; f107248d0();
edi=I[V(0x107678f8)>>2];
edx=(W[V(edi+esi+0x58)>>1]<<16>>16);
eax=(eax&~65535)|(((W[V(4*edx+0x10766890)>>1])&65535)<<0);
W[V(edi+esi+0x58)>>1]=(eax>>0&65535);
eax=I[V(0x107678f0)>>2];
case 0x10726bb0:
ecx=I[V(esp+0x10)>>2];
ebp=(t=((ebp)+(1))|0);
ebx=(t=((ebx)+(0x2))|0);
edx=(W[V(ecx+0x1078ddb2)>>1]<<16>>16);
t=(ebp)-(edx);
if(t<0){pc=0x10726b79;continue;}
if(true){pc=0x10726bcb;continue;}
case 0x10726bc5:
edi=I[V(0x107678f8)>>2];
case 0x10726bcb:
ecx=I[V(0x107f0a18)>>2];
t=(ecx&ecx);
if(t<0){pc=0x10726ce1;continue;}
ecx=(t=((ecx)<<(0xd))|0);
I[V(esp+0x14)>>2]=0x0;
I[V(esp+0x10)>>2]=ecx;
t=((W[V(ecx+0x1078d310)>>1])<<16>>16)-((0x0)<<16>>16);
if(t<=0){pc=0x10726c8b;continue;}
ebp=(ecx+0x1078c870);
case 0x10726bfc:
ecx=(W[V(ebp)>>1]<<16>>16);
esi=ecx;
esi=(t=((esi)<<(0x7))|0);
edx=(edx&~255)|(((B[V(eax+esi+0x68)])&255)<<0);
t=((edx>>0&255)<<24);
if(t<0){pc=0x10726c3a;continue;}
eax=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=ecx;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275934237; f10724500();
eax=I[V(0x107678f0)>>2];
edi=I[V(0x107678f8)>>2];
ecx=(W[V(eax+esi+0x5e)>>1]<<16>>16);
edx=(edx&~65535)|(((W[V(4*ecx+0x10767100)>>1])&65535)<<0);
W[V(eax+esi+0x5e)>>1]=(edx>>0&65535);
case 0x10726c3a:
ecx=(ecx&~65535)|(((W[V(eax+esi+0x24)>>1])&65535)<<0);
t=(((ecx>>0&65535))<<16>>16)-((0x1f)<<16>>16);
if(t<0){pc=0x10726c6c;continue;}
t=(((ecx>>0&65535))<<16>>16)-((0x27)<<16>>16);
if(t>0){pc=0x10726c6c;continue;}
edx=(edx&~255)|(((B[V(eax+esi+0x6e)])&255)<<0);
ecx=(eax+esi+0x6e);
edx=(edx&~255)|((((t=(((edx>>0&255))+(1))|0))&255)<<0);
B[V(ecx)]=(edx>>0&255);
ebx=(ebx&~255)|((((edx>>0&255))&255)<<0);
edx=(edx&~255)|(((B[V(eax+esi+0x6f)])&255)<<0);
esi=((edx>>0&255)<<16>>16);
ebx=((ebx>>0&255)<<16>>16);
esi=(t=((esi)-(1))|0);
t=(ebx)-(esi);
if(t<=0){pc=0x10726c6c;continue;}
edx=(edx&~255)|((((-(edx>>0&255))|0)&255)<<0);
B[V(ecx)]=(edx>>0&255);
case 0x10726c6c:
ecx=I[V(esp+0x10)>>2];
edx=I[V(esp+0x14)>>2];
edx=(t=((edx)+(1))|0);
ebp=(t=((ebp)+(0x2))|0);
esi=(W[V(ecx+0x1078d310)>>1]<<16>>16);
t=(edx)-(esi);
I[V(esp+0x14)>>2]=edx;
if(t<0){pc=0x10726bfc;continue;}
case 0x10726c8b:
ebp=(t=((ebp)^(ebp))|0);
t=((W[V(ecx+0x1078ddb2)>>1])<<16>>16)-(((ebp>>0&65535))<<16>>16);
if(t<=0){pc=0x10726ce1;continue;}
ebx=(ecx+0x1078d312);
case 0x10726c9c:
eax=(W[V(ebx)>>1]<<16>>16);
esi=eax;
esi=(t=((esi)<<(0x7))|0);
t=((W[V(edi+esi+0x5a)>>1])<<16>>16)-((0x46)<<16>>16);
if(t){pc=0x10726cce;continue;}
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275934390; f107248d0();
edi=I[V(0x107678f8)>>2];
eax=(W[V(edi+esi+0x58)>>1]<<16>>16);
ecx=(ecx&~65535)|(((W[V(4*eax+0x10766890)>>1])&65535)<<0);
W[V(edi+esi+0x58)>>1]=(ecx>>0&65535);
case 0x10726cce:
edx=I[V(esp+0x10)>>2];
ebp=(t=((ebp)+(1))|0);
ebx=(t=((ebx)+(0x2))|0);
eax=(W[V(edx+0x1078ddb2)>>1]<<16>>16);
t=(ebp)-(eax);
if(t<0){pc=0x10726c9c;continue;}
case 0x10726ce1:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(t=((eax)^(eax))|0);
ebx=I[V(esp)>>2];esp+=4;
esp=(t=((esp)+(0x8))|0);
esp+=4;return;
default:throw Error("unreachable");}}
function f10726cf0(){let pc=275934448,t=0,tmp=0; for(;;)switch(pc){
case 0x10726cf0:
eax=I[V(0x107f0a28)>>2];
I[V(esp-=4)>>2]=ebx;
eax=(t=((eax)<<(0xd))|0);
I[V(esp-=4)>>2]=ebp;
ebx=eax;
ebp=(t=((ebp)^(ebp))|0);
I[V(esp-=4)>>2]=esi;
t=((W[V(ebx+0x1078ddb2)>>1])<<16>>16)-(((ebp>>0&65535))<<16>>16);
I[V(esp-=4)>>2]=edi;
if(t<=0){pc=0x10726da0;continue;}
ecx=I[V(0x107678f8)>>2];
edi=(ebx+0x1078d312);
case 0x10726d19:
eax=(W[V(edi)>>1]<<16>>16);
esi=eax;
esi=(t=((esi)<<(0x7))|0);
t=((W[V(ecx+esi+0x5a)>>1])<<16>>16)-((0xc8)<<16>>16);
if(t){pc=0x10726d8b;continue;}
I[V(esp-=4)>>2]=0x100002;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275934519; f107248d0();
ecx=I[V(0x107678f8)>>2];
edx=I[V(0x10778f70)>>2];
eax=(W[V(ecx+esi)>>1]<<16>>16);
eax=(t=((eax)<<(0x5))|0);
fp[top+1]=F[V(eax+edx+0x8)>>2];top++;
tmp=F[V(0x1073b324)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10726d6e;continue;}
eax=I[V(0x10863a9c)>>2];
edx=(t=((edx)^(edx))|0);
tmp=I[V(0x1073b24c)>>2]>>>0;edx=(eax>>>0)%tmp|0;eax=(eax>>>0)/tmp|0;
t=(edx&edx);
if(t){pc=0x10726d8b;continue;}
if(true){pc=0x10726d77;continue;}
case 0x10726d6e:
t=(B[V(0x10863a9c)]&0x1);
if(t){pc=0x10726d8b;continue;}
case 0x10726d77:
edx=(W[V(ecx+esi+0x58)>>1]<<16>>16);
eax=(ecx+esi+0x58);
edx=(edx&~65535)|(((W[V(4*edx+0x10766890)>>1])&65535)<<0);
W[V(eax)>>1]=(edx>>0&65535);
case 0x10726d8b:
eax=(W[V(ebx+0x1078ddb2)>>1]<<16>>16);
ebp=(t=((ebp)+(1))|0);
edi=(t=((edi)+(0x2))|0);
t=(ebp)-(eax);
if(t<0){pc=0x10726d19;continue;}
if(true){pc=0x10726da6;continue;}
case 0x10726da0:
ecx=I[V(0x107678f8)>>2];
case 0x10726da6:
eax=I[V(0x107f0a18)>>2];
t=(eax&eax);
if(t<0){pc=0x10726e4d;continue;}
eax=(t=((eax)<<(0xd))|0);
ebx=eax;
ebp=(t=((ebp)^(ebp))|0);
t=((W[V(ebx+0x1078ddb2)>>1])<<16>>16)-(((ebp>>0&65535))<<16>>16);
if(t<=0){pc=0x10726e4d;continue;}
edi=(ebx+0x1078d312);
case 0x10726dcd:
eax=(W[V(edi)>>1]<<16>>16);
esi=eax;
esi=(t=((esi)<<(0x7))|0);
t=((W[V(ecx+esi+0x5a)>>1])<<16>>16)-((0xc8)<<16>>16);
if(t){pc=0x10726e3e;continue;}
I[V(esp-=4)>>2]=0x100002;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275934699; f107248d0();
ecx=I[V(0x107678f8)>>2];
eax=I[V(0x10778f70)>>2];
edx=(W[V(ecx+esi)>>1]<<16>>16);
edx=(t=((edx)<<(0x5))|0);
fp[top+1]=F[V(edx+eax+0x8)>>2];top++;
tmp=F[V(0x1073b324)>>2];sw=fp[top]<tmp?0x100:fp[top]===tmp?0x4000:0;top-=1;
eax=(eax&~65535)|(((sw)&65535)<<0);
t=((eax>>8&255)&0x41);
if(!t){pc=0x10726e21;continue;}
eax=I[V(0x10863a9c)>>2];
edx=(t=((edx)^(edx))|0);
tmp=I[V(0x1073b24c)>>2]>>>0;edx=(eax>>>0)%tmp|0;eax=(eax>>>0)/tmp|0;
t=(edx&edx);
if(t){pc=0x10726e3e;continue;}
if(true){pc=0x10726e2a;continue;}
case 0x10726e21:
t=(B[V(0x10863a9c)]&0x1);
if(t){pc=0x10726e3e;continue;}
case 0x10726e2a:
edx=(W[V(ecx+esi+0x58)>>1]<<16>>16);
eax=(ecx+esi+0x58);
edx=(edx&~65535)|(((W[V(4*edx+0x10766890)>>1])&65535)<<0);
W[V(eax)>>1]=(edx>>0&65535);
case 0x10726e3e:
eax=(W[V(ebx+0x1078ddb2)>>1]<<16>>16);
ebp=(t=((ebp)+(1))|0);
edi=(t=((edi)+(0x2))|0);
t=(ebp)-(eax);
if(t<0){pc=0x10726dcd;continue;}
case 0x10726e4d:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(t=((eax)^(eax))|0);
ebx=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
function f10727340(){let pc=275936064,t=0,tmp=0; for(;;)switch(pc){
case 0x10727340:
I[V(esp-=4)>>2]=ecx;
eax=I[V(0x107f0a28)>>2];
I[V(esp-=4)>>2]=ebx;
eax=(t=((eax)<<(0xd))|0);
ebx=(t=((ebx)^(ebx))|0);
I[V(esp-=4)>>2]=ebp;
t=((W[V(eax+0x1078ddb2)>>1])<<16>>16)-(((ebx>>0&65535))<<16>>16);
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=edi;
I[V(esp+0x10)>>2]=eax;
if(t<=0){pc=0x107273fe;continue;}
ebp=(eax+0x1078d312);
case 0x10727366:
esi=(W[V(ebp)>>1]<<16>>16);
eax=I[V(0x107678f8)>>2];
edi=esi;
edi=(t=((edi)<<(0x7))|0);
eax=(eax&~65535)|(((W[V(eax+edi+0x5a)>>1])&65535)<<0);
t=(((eax>>0&65535))<<16>>16)-((0xa)<<16>>16);
if(t<0){pc=0x10727385;continue;}
t=(((eax>>0&65535))<<16>>16)-((0x1d)<<16>>16);
if(t<=0){pc=0x1072738b;continue;}
case 0x10727385:
t=(((eax>>0&65535))<<16>>16)-((0x3e7)<<16>>16);
if(t){pc=0x107273e7;continue;}
case 0x1072738b:
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=275936149; f107248d0();
t=(B[V(0x10863a9c)]&0x1);
if(t){pc=0x107273b5;continue;}
eax=I[V(0x107678f8)>>2];
ecx=(W[V(eax+edi+0x58)>>1]<<16>>16);
edx=(edx&~65535)|(((W[V(4*ecx+0x10766890)>>1])&65535)<<0);
W[V(eax+edi+0x58)>>1]=(edx>>0&65535);
case 0x107273b5:
esi=(t=((esi)+(0x2))|0);
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=275936194; f107248d0();
t=(B[V(0x10863a9c)]&0x1);
if(t){pc=0x107273e7;continue;}
eax=I[V(0x107678f8)>>2];
esi=(t=((esi)<<(0x7))|0);
ecx=(W[V(esi+eax+0x58)>>1]<<16>>16);
eax=(esi+eax+0x58);
edx=(edx&~65535)|(((W[V(4*ecx+0x10766890)>>1])&65535)<<0);
W[V(eax)>>1]=(edx>>0&65535);
case 0x107273e7:
eax=I[V(esp+0x10)>>2];
ebx=(t=((ebx)+(1))|0);
ebp=(t=((ebp)+(0x2))|0);
ecx=(W[V(eax+0x1078ddb2)>>1]<<16>>16);
t=(ebx)-(ecx);
if(t<0){pc=0x10727366;continue;}
case 0x107273fe:
ebp=(t=((ebp)^(ebp))|0);
t=((W[V(eax+0x1078d310)>>1])<<16>>16)-(((ebp>>0&65535))<<16>>16);
if(t<=0){pc=0x10727468;continue;}
edi=(eax+0x1078c870);
case 0x1072740f:
eax=(W[V(edi)>>1]<<16>>16);
edx=I[V(0x107678f0)>>2];
esi=eax;
esi=(t=((esi)<<(0x7))|0);
t=((W[V(edx+esi+0x24)>>1])<<16>>16)-((0x4)<<16>>16);
if(t){pc=0x10727455;continue;}
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=eax;
eax=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275936309; f10724500();
t=(B[V(0x10863a9c)]&0x1);
if(t){pc=0x10727455;continue;}
eax=I[V(0x107678f0)>>2];
ecx=(W[V(eax+esi+0x5e)>>1]<<16>>16);
edx=(edx&~65535)|(((W[V(4*ecx+0x10767100)>>1])&65535)<<0);
W[V(eax+esi+0x5e)>>1]=(edx>>0&65535);
case 0x10727455:
eax=I[V(esp+0x10)>>2];
ebp=(t=((ebp)+(1))|0);
edi=(t=((edi)+(0x2))|0);
ecx=(W[V(eax+0x1078d310)>>1]<<16>>16);
t=(ebp)-(ecx);
if(t<0){pc=0x1072740f;continue;}
case 0x10727468:
eax=I[V(0x107f0a18)>>2];
t=(eax&eax);
if(t<0){pc=0x10727594;continue;}
eax=(t=((eax)<<(0xd))|0);
ebx=(t=((ebx)^(ebx))|0);
I[V(esp+0x10)>>2]=eax;
t=((W[V(eax+0x1078ddb2)>>1])<<16>>16)-(((ebx>>0&65535))<<16>>16);
if(t<=0){pc=0x1072752a;continue;}
ebp=(eax+0x1078d312);
case 0x10727491:
esi=(W[V(ebp)>>1]<<16>>16);
edx=I[V(0x107678f8)>>2];
edi=esi;
edi=(t=((edi)<<(0x7))|0);
eax=(eax&~65535)|(((W[V(edx+edi+0x5a)>>1])&65535)<<0);
t=(((eax>>0&65535))<<16>>16)-((0xa)<<16>>16);
if(t<0){pc=0x107274b1;continue;}
t=(((eax>>0&65535))<<16>>16)-((0x1d)<<16>>16);
if(t<=0){pc=0x107274b7;continue;}
case 0x107274b1:
t=(((eax>>0&65535))<<16>>16)-((0x3e7)<<16>>16);
if(t){pc=0x10727513;continue;}
case 0x107274b7:
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=275936449; f107248d0();
t=(B[V(0x10863a9c)]&0x1);
if(t){pc=0x107274e1;continue;}
eax=I[V(0x107678f8)>>2];
ecx=(W[V(eax+edi+0x58)>>1]<<16>>16);
edx=(edx&~65535)|(((W[V(4*ecx+0x10766890)>>1])&65535)<<0);
W[V(eax+edi+0x58)>>1]=(edx>>0&65535);
case 0x107274e1:
esi=(t=((esi)+(0x2))|0);
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=esi;
I[V(esp-=4)>>2]=275936494; f107248d0();
t=(B[V(0x10863a9c)]&0x1);
if(t){pc=0x10727513;continue;}
eax=I[V(0x107678f8)>>2];
esi=(t=((esi)<<(0x7))|0);
ecx=(W[V(esi+eax+0x58)>>1]<<16>>16);
eax=(esi+eax+0x58);
edx=(edx&~65535)|(((W[V(4*ecx+0x10766890)>>1])&65535)<<0);
W[V(eax)>>1]=(edx>>0&65535);
case 0x10727513:
eax=I[V(esp+0x10)>>2];
ebx=(t=((ebx)+(1))|0);
ebp=(t=((ebp)+(0x2))|0);
ecx=(W[V(eax+0x1078ddb2)>>1]<<16>>16);
t=(ebx)-(ecx);
if(t<0){pc=0x10727491;continue;}
case 0x1072752a:
ebp=(t=((ebp)^(ebp))|0);
t=((W[V(eax+0x1078d310)>>1])<<16>>16)-(((ebp>>0&65535))<<16>>16);
if(t<=0){pc=0x10727594;continue;}
edi=(eax+0x1078c870);
case 0x1072753b:
eax=(W[V(edi)>>1]<<16>>16);
edx=I[V(0x107678f0)>>2];
esi=eax;
esi=(t=((esi)<<(0x7))|0);
t=((W[V(edx+esi+0x24)>>1])<<16>>16)-((0x4)<<16>>16);
if(t){pc=0x10727581;continue;}
I[V(esp-=4)>>2]=0x2;
I[V(esp-=4)>>2]=0x0;
I[V(esp-=4)>>2]=eax;
eax=I[V(0x1081f85c)>>2];
I[V(esp-=4)>>2]=eax;
I[V(esp-=4)>>2]=275936609; f10724500();
t=(B[V(0x10863a9c)]&0x1);
if(t){pc=0x10727581;continue;}
eax=I[V(0x107678f0)>>2];
ecx=(W[V(eax+esi+0x5e)>>1]<<16>>16);
edx=(edx&~65535)|(((W[V(4*ecx+0x10767100)>>1])&65535)<<0);
W[V(eax+esi+0x5e)>>1]=(edx>>0&65535);
case 0x10727581:
eax=I[V(esp+0x10)>>2];
ebp=(t=((ebp)+(1))|0);
edi=(t=((edi)+(0x2))|0);
ecx=(W[V(eax+0x1078d310)>>1]<<16>>16);
t=(ebp)-(ecx);
if(t<0){pc=0x1072753b;continue;}
case 0x10727594:
edi=I[V(esp)>>2];esp+=4;
esi=I[V(esp)>>2];esp+=4;
ebp=I[V(esp)>>2];esp+=4;
eax=(t=((eax)^(eax))|0);
ebx=I[V(esp)>>2];esp+=4;
ecx=I[V(esp)>>2];esp+=4;
esp+=4;return;
default:throw Error("unreachable");}}
const escaped={};
const extra=new Set([0x10726ab0,0x10726cf0,0x10727340,0x1071bc37,0x10002420, 0x10002ed0, 0x10b01760, 0x10b01aa0, 0x10710010, 0x10724500, 0x107248d0, 0x107102c0, 0x10901ad0, 0x1071cb60, 0x107108f0, 0x1071bbda, 0x10709020]);
let resume=0;
function giveBack(address){resume=address;throw escaped;}
function direct(target) {
 switch(target) {
  case 0x10014f30:return !(I[V(esp+20)>>2]&24);
  case 0x10015220:return !(I[V(ecx+0x4ac)>>2]&0x1000000);
  case 0x10001350:return I[V(I[V(ecx+0x58)>>2]+4)>>2]===1;
  case 0x10002d70:{
   const display=I[V(ecx+0x128)>>2], lighting=I[V(display+0x120)>>2];
   return I[V(I[V(lighting)>>2]+0xc)>>2]===0x10a01550;
  }
  case 0x10006420:{
   const display=I[V(ecx+0x128)>>2], texture=I[V(ecx+0x4b0)>>2];
   if(!I[V(ecx+0x144)>>2])return I[V(display+0x58)>>2] && !B[V(display+0x92)] &&
     !B[V(0x100291a4)] && I[V(0x10029238)>>2]===0x10105670 && I[V(0x100291c4)>>2]===0x10101420;
   // Sprites placed by WALK3D use one original mip level. Handle only
   // the verified indexed path; other palette and depth modes run in NGI.
   if((I[V(texture+0x14)>>2]&0x1000000) && !B[V(display+0x92)]) {
     const flags=I[V(ecx+0x4ac)>>2];
     return (flags===0x2102 || flags===0x2302) && I[V(texture+12)>>2]===1 &&
       I[V(display+0x58)>>2] && !B[V(0x100291a4)] && I[V(0x1002926c)>>2]===0x10103310 &&
       (I[V(ecx+0x140)>>2] || (I[V(ecx+0x1ac)>>2]===3 && I[V(ecx+0x1a0)>>2]<8));
   }
   if((I[V(texture+0x14)>>2]&0x1000000) && B[V(display+0x92)]===2) {
     // Predict NGI's upper mip level before entering the span loop.
     // Mode 7 is verified only for the first eight indexed fillers.
     const first=Math.min(Math.clz32(I[V(texture+4)>>2]<<23),5);
     const last=first+I[V(texture+12)>>2]-1;
     return last>=first && last<8 && I[V(display+0x58)>>2] && !B[V(0x100291a4)] &&
       I[V(0x1002927c)>>2]===0x10104990 && I[V(0x10029268)>>2]===0x10102c10 &&
       (I[V(ecx+0x140)>>2] || (I[V(ecx+0x1ac)>>2]===7 && I[V(ecx+0x1a0)>>2]<8)) &&
       (I[V(ecx+0x4ac)>>2]===0x2102 || I[V(ecx+0x4ac)>>2]===0x2302);
   }
   return !(I[V(texture+0x14)>>2]&0x1000000) &&
       I[V(display+0x58)>>2] && !B[V(display+0x92)] && !B[V(0x100291a4)] &&
       I[V(0x10029268)>>2]===0x10102c10;
  }
 }
 return false;
}

const funcs=new Map([
 [0x10726ab0,f10726ab0],
 [0x10726cf0,f10726cf0],
 [0x10727340,f10727340],

 [0x10b01370,f10b01370],
 [0x10101744,null],[0x1070e0c3,null],[0x1071b2ac,null],[0x10b01f9e,null],
 [0x1071bc37,()=>f1071bbda(0x1071bc37)],
 [0x10002420,f10002420],
 [0x10002ed0,f10002ed0],
 [0x10b01760,f10b01760],
 [0x10b01aa0,f10b01aa0],
 [0x10710010,f10710010],
 [0x10724500,f10724500],
 [0x107248d0,f107248d0],
 [0x107102c0,f107102c0],
 [0x10901ad0,f10901ad0],
 [0x1071cb60,f1071cb60],
 [0x107108f0,f107108f0],
 [0x1071bbda,f1071bbda],
 [0x10709020,f10709020],

 [0x10001ff0,f10001ff0],
 [0x10002d70,f10002d70],
 [0x100033a0,f100033a0],
 [0x10005210,f10005210],
 [0x10004f60,f10004f60],
 [0x10004eb0,f10004eb0],
 [0x10005350,f10005350],
 [0x10001350,f10001350],
 [0x100110b9,drawPanel],
 [0x10015220,f10015220],
 [0x10006420,f10006420],
 [0x100074a0,f100074a0],
 [0x10007130,f10007130],
 [0x10005bf0,f10005bf0],
 [0x10007ea0,f10007ea0],
 [0x100079e0,f100079e0],
 [0x10008290,f10008290],
]);
const aliases=new Map();
cpu.mem_map(0x540000,4096);
for(const [pc,n] of [[0x10001ff0,5],[0x10002d70,3],[0x10001350,3],[0x100110b9,4],[0x10015220,3],[0x10006420,2],[0x100074a0,3],[0x10007130,3],[0x10005bf0,3],[0x10007ea0,7],[0x100079e0,3],[0x10008290,3]]) {
  const alt=0x540000+aliases.size*16;
  aliases.set(pc,alt);
  cpu.mem_write(alt,cpu.mem_read(pc,n));
  cpu.mem_write(alt+n,[0xe9,...new Uint8Array(Int32Array.of(pc-alt-5).buffer)]);
}
let skipped=0,hit=0;
function process(pc){
 refresh();
 // WALK3D!1000e020 updates three vertices of every effects triangle in
 // order. The original lifespan, lighting and cleanup paths follow it.
 if(pc===0x1070e0c3){
    const obj=V(cpu.reg_read('ESI'))>>2, count=I[obj+11];
    const vertices=V(I[obj+10])>>2;
    const velocity=cpu.reg_read(22);
    let v=V(velocity)>>2;
    const first=cpu.reg_read('EBX');
    let record=V(cpu.reg_read(24)+cpu.reg_read(19))>>2;
    for(let i=first;i<count;i++,v++,record+=19){
       const dx=F[v-300],dy=F[v],dz=F[v+300];
       for(let j=1;j<=3;j++){
          const offset=vertices+I[record+j]*8;
          F[offset]+=dx;F[offset+1]+=dy;F[offset+2]+=dz;
       }
       if(I[record+9]<-80)I[record+9]+=3;
    }
    cpu.reg_write('EBX',count);cpu.reg_write('EDI',count);
    cpu.reg_write(22,velocity+4*(count-first));
    return 0x1070e1d2;
 }
 // Skip invisible wall records, preserving the index and per-wall mark.
 // Restart the original code at the first wall that needs its geometry.
 if(pc===0x1071b2ac){
    const sp=V(cpu.reg_read(30))>>2, count=W[V(I[sp+11]+0x1078d310)>>1]<<16>>16;
    const walls=I[V(0x107678f0)>>2];
    let idx=I[sp+9],ptr=I[sp+6];
    for(;;){
       const id=W[V(ptr)>>1]<<16>>16,mark=V(0x1085bdc0+id);
       I[sp+8]=id;
       if(!B[mark]){
          B[mark]=1;
          const offset=id*128;
          I[sp+5]=offset;
          if(W[V(walls+offset+36)>>1]){
             cpu.reg_write(19,walls);cpu.reg_write(24,offset);
             I[sp+9]=idx;I[sp+6]=ptr;
             return 0x1071b2e6;
          }
       }
       ptr+=2;
       if(++idx>=count)break;
    }
    I[sp+9]=idx;I[sp+6]=ptr;
    cpu.reg_write(19,idx);cpu.reg_write('EDI',ptr);
    return 0x1071b8c8;
 }
 // Only the aligned middle of the 8-bit filler. Keep the original
 // handling of leading and trailing bytes for partially clipped rows.
 if(pc===0x10101744){
   const addr=cpu.reg_read(24),n=cpu.reg_read(19),offset=V(addr)>>2;
   I.fill(cpu.reg_read(22),offset,offset+(n>>>2));
   cpu.reg_write(24,addr+n);cpu.reg_write(19,0);
   return 0x1010174e;
 }
 // Clear exactly the original 50,000 bytes of the BSP visibility list.
 if(pc===0x10b01f9e) {
   const addr=cpu.reg_read('EDI'),len=cpu.reg_read(22)*4;
   B.fill(0,V(addr),V(addr)+len);
   cpu.reg_write('EDI',addr+len);cpu.reg_write(22,0);
   return 0x10b01fa0;
 }
 if(pc===0x100110b9)return drawPanel();
 if(pc===0x10001ff0){
   const s=V(cpu.reg_read(30))>>2;
   if(I[s+4]!==2 || B[V(I[s+1]+0x93)])return aliases.get(pc);
 }
 ecx=cpu.reg_read(22);
 if(pc===0x10002d70) {
   const display=I[V(ecx+0x128)>>2], lighting=I[V(display+0x120)>>2];
   if(I[V(I[V(lighting)>>2]+0xc)>>2]!==0x10a01550)return aliases.get(pc);
 }
 if(pc===0x10001350 && I[V(I[V(ecx+0x58)>>2]+4)>>2]!==1)return aliases.get(pc);
 if(pc===0x10015220 && (I[V(ecx+0x4ac)>>2]&0x1000000))return aliases.get(pc);
 if(pc===0x10006420){
   if(!direct(pc)){
       skipped++;return aliases.get(pc);
   }
 }
 if(pc===0x100074a0||pc===0x10007130) {
   const mode=I[V(ecx+0x1ac)>>2],level=I[V(ecx+0x1a0)>>2],fill=I[V(0x10029260+4*mode)>>2];
   // Modes 6 and 7 share their fillers.
   const known=mode===2 || mode===3&&fill===0x10103310 || level<8 &&
       (mode===4&&fill===0x10103b90 || (mode===6||mode===7)&&fill===0x10104990);
   if(!known||B[V(0x100291a4)]||level>8||I[V(0x10029268)>>2]!==0x10102c10){skipped++;return aliases.get(pc);}
 }
 hit++;
 esp=cpu.reg_read(30);
 const ret=I[V(esp)>>2];
 cw=cpu.reg_read(246);
 top=-1;
 eax=cpu.reg_read(19)|0;edx=cpu.reg_read(24)|0;
 ebx=ebp=esi=edi=0;
 if(extra.has(pc)){
   ebx=cpu.reg_read('EBX')|0;ebp=cpu.reg_read('EBP')|0;esi=cpu.reg_read('ESI')|0;edi=cpu.reg_read('EDI')|0;
   try{ funcs.get(pc)(); }
   catch(e){
     if(e!==escaped)throw e;
     if(top!==-1)throw Error('x87 state at '+resume.toString(16)+' '+top);
     cpu.reg_write('EBX',ebx);cpu.reg_write('EBP',ebp);cpu.reg_write('ESI',esi);cpu.reg_write('EDI',edi);
     cpu.reg_write(30,esp);cpu.reg_write(19,eax);cpu.reg_write(22,ecx);cpu.reg_write(24,edx);
     return resume;
   }
 } else funcs.get(pc)();
 if(top!==-1)throw Error('FPU '+pc.toString(16)+' '+top);
 cpu.reg_write(30,esp);cpu.reg_write(19,eax);cpu.reg_write(22,ecx);cpu.reg_write(24,edx);
 return ret;
}
// The flight mesh loop has already checked the texture and fog modes.
function invoke(pc,context,stack,control) {
 refresh();
 ecx=context;esp=stack;cw=control;top=-1;
 ebx=ebp=esi=edi=0;
 funcs.get(pc)();
 if(top!==-1)throw Error('FPU '+pc.toString(16)+' '+top);
 return eax&255;
}
return {funcs,process,invoke,stats:()=>[hit,skipped]};
}

