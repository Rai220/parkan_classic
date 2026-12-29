import {createCapture} from './scene.js';
import {raster} from './raster.js';
import {installArchiveSort} from './sort.js';
import {scanfPC, scanCall} from './geometry.js';
import {unpackPC, unpackCall} from './unpack.js';
import { splitGuestBlocks } from './cpu/segments.js';
import { createCPU } from "./cpu/index.js";

const regs = ['EAX','EBX','ECX','EDX','ESI','EDI','EBP','ESP','EIP','FPCW'];
const text = new TextDecoder();
const encode = new TextEncoder();

export async function engine(wasm,{report=()=>{},save=()=>{},sound=()=>({}),trace=false}={}) {
    const cpu=await createCPU();let fast;
    const capture=createCapture(cpu);
    let api, problem, eip, calls=0, slots={};
    const mem=()=>api.memory;
    const slice=(p,n)=>new Uint8Array(mem().buffer,p>>>0,n);
    const env={
        pk_map:(a,n)=>cpu.mem_map(a>>>0,n>>>0),
        pk_write:(a,p,n)=>cpu.mem_write(a>>>0,slice(p,n)),
        pk_read:(a,p,n)=>cpu.mem_read_into(a>>>0,slice(p,n)),
        pk_getreg:id=>id===8?eip:cpu.reg_read(regs[id]),
        pk_setreg:(id,x)=>cpu.reg_write(regs[id],x>>>0),
        pk_run:p=>{
            if(trace && (++calls%100000===1))console.log('run',calls,p.toString(16),performance.now().toFixed(2));
            try { eip=cpu.emu_start(p>>>0);while(eip===unpackPC||eip===scanfPC||fast.funcs.has(eip))eip=cpu.emu_start(eip===unpackPC?unpackCall(cpu):eip===scanfPC?scanCall(cpu):fast.process(eip)); } catch(e){console.error("cpu",calls,p.toString(16),cpu.reg_read("EIP").toString(16),cpu.reg_read("ESP").toString(16));throw e;}
            if(eip===0x10010560 || eip===0x10010740) capture.flush();
        },
        pk_exits:(p,n)=>{
            const exits=new Uint32Array(mem().buffer,p,n);
            splitGuestBlocks(cpu,exits);
            capture.install();
            installArchiveSort(cpu);
            fast=raster(cpu);cpu.setExits([...exits,unpackPC,scanfPC,...fast.funcs.keys()]);
            for(const [addr,mode] of [[0x10014f52,8],[0x10014f62,16]]){
                cpu.hook(addr,()=>{
                    const table=cpu.reg_read('ECX');
                    if(table && new DataView(cpu.mem_read(table+4,4).buffer).getUint32(0,true)===0)cpu.mem_write(table+4,[mode,0,0,0]);
                });
            }
        },
        report:(kind,p,n)=>{
            const s=text.decode(slice(p,n));
            if(kind===0)problem=s;
            if(kind===4){save(slots);slots={};}
            else report(kind,s);
        },
        put_slot:(p,n,buf,len)=>{slots[text.decode(slice(p,n))]=slice(buf,len).slice();},
        pk_audio_time:()=>performance.now(),pk_audio_sample(){},pk_audio_voice(){},pk_audio_cd(){},
        ...sound(mem)
    };
    const {instance}=await WebAssembly.instantiate(wasm,{env});api=instance.exports;
    function call(name,...params){
        if(name==="step")capture.begin();
        let result;
        try{result=api[name](...params)>>>0;}catch(e){throw new Error(problem||e.message,{cause:e});}
        if(result===0xffffffff)throw Error(problem||'Не удалось обработать команду');
        return result;
    }
    return {
        cpu,call,mem,capture,stats:()=>fast.stats(),
        add(name,bytes){
            const key=encode.encode(name.toUpperCase());
            const n=key.length+bytes.length, dest=slice(api.stage(n),n);
            dest.set(key);dest.set(bytes,key.length);
            call('add_file',key.length);
        },
        pixels(cursor=true){return slice(call('pixels',cursor?1:0),640*480*4);},
        close:()=>cpu.close()
    };
}
