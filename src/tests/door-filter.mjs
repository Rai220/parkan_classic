import {installDoorRetry} from '../web/doors.js';
import assert from 'node:assert/strict';
const base=0x10700000;
const heap=new Uint8Array(0x200000),dv=new DataView(heap.buffer),hooks={};
const w=(p,n)=>dv.setInt32(p,n,true),s=(p,n)=>dv.setInt16(p,n,true);
const face=0x190000,panel=face+128;
let regs;
const cpu={hook:(p,fn)=>hooks[p]=fn,translate:p=>p-base,getHeap:()=>heap,reg_read:r=>regs[r],reg_write:(r,n)=>{assert.equal(r,'EAX');regs[r]=n}};
installDoorRetry(cpu);
let n=0;
function test(type,ok,options={}){
 heap.fill(0);
 for(const [k,v]of Object.entries({0x11fad8:2,0x1639d0:1,0x163bc8:1,0x155ca0:-1,0xf410c:-1,0x15451c:10000,0x3b244:-1,0xf0a18:-1,0xf5f58:1,0x678f0:base+face,0xf0a28:2,0x163b30:5,...options.memory}))w(+k,v);
 s(face+36,type);s(face+33,0x0206);heap[face+104]=2;
 s(panel+36,5);s(panel+33,options.sectors??0x0206);heap[panel+104]=options.tag??2;
 w(0x30,options.id??0);
 regs={ESP:base+0x10,EAX:options.a??-1,EDX:options.b??2};
 hooks[0x1071e020]();hooks[0x1071b41e]();
 assert.equal(regs.EAX,ok?0:(options.a??-1));n++;
}
for(const type of [1,2,60])test(type,true);
for(const type of [0,5,7,61,62,70])test(type,false);
test(1,false,{id:2});test(1,false,{sectors:0x0204});test(1,false,{tag:3});test(1,false,{a:-1,b:1});
for(const memory of [{0x1639d0:0},{0x11fad8:-1},{0x163bc0:1},{0x163a54:2},{0x163a84:1},{0x163a88:1},{0x66878:1},{0x3b244:5},{0x15ad04:1},{0x155ca0:0},{0x15451c:-1},{0xf410c:3},{0xf0a18:5},{0xf0a28:4}])test(1,false,{memory});
console.log('PASS',n);
