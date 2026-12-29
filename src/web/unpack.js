// NGI32 resource compression. Same adaptive Huffman tree (0x100167c0,
// 0x1001688e), 4096-byte LZ window and integer scratch fields as 0x10016a0e.
// The original module still creates, allocates and releases every resource.
export const unpackPC=0x10016a0e;
const BASE=0x100297c0, SIZE=0x3798, N=314, T=627, ROOT=T-1;
const types=[1,3,8,12,24,16];
function resetTree(scratch) {
    const word=(address,n)=>new Uint32Array(scratch.buffer,scratch.byteOffset+address-BASE,n);
    const code=word(0x1002a7fc,256),width=scratch.subarray(0x1002abfc-BASE,0x1002acfc-BASE);
    for(let i=0,k=0,pos=0;i<types.length;i++) {
        let step=32>>i;
        for(let j=0;j<types[i];j++){
            code.fill((k++)<<22,pos,pos+step);
            width.fill(i+1,pos,pos+step);
            pos+=step;
        }
    }
    const freq=word(0x1002acfc,T+1),parent=word(0x1002b6cc,T+N),son=word(0x1002c580,T);
    for(let i=0;i<N;i++){
        freq[i]=1;parent[i+T]=i;son[i]=i+T;
    }
    for(let i=N,j=0;i<T;i++,j+=2){
        freq[i]=freq[j]+freq[j+1];
        son[i]=j;
        parent[j]=parent[j+1]=i;
    }
    freq[T]=0xffff;parent[ROOT]=0;
    return {code,width,freq,parent,son};
}
function rebuild(f,p,s){
    for(let i=0,k=0;i<T;i++){
        if(s[i]>=T){s[k]=s[i];f[k++]=(f[i]+1)>>>1;}
    }
    for(let i=N,j=0;i<T;i++,j+=2){
        const sum=f[j]+f[j+1];
        let k=i;
        while(k>0 && f[k-1]>sum)k--;
        f.copyWithin(k+1,k,i);s.copyWithin(k+1,k,i);
        f[k]=sum;s[k]=j;
    }
    for(let i=0;i<T;i++){
        const k=s[i];p[k]=i;
        if(k<T) p[k+1]=i;
    }
}
function update(sym,f,p,s){
    if(f[ROOT]===0x8000)rebuild(f,p,s);
    let k=p[sym+T];
    do{
        const w=++f[k];
        if(w>f[k+1]){
            let j=k+1;
            while(w>f[j+1]) j++;
            f[k]=f[j];f[j]=w;
            const a=s[k],b=s[j];
            p[a]=j;if(a<T)p[a+1]=j;
            p[b]=k;if(b<T)p[b+1]=k;
            s[j]=a;s[k]=b;
            k=j;
        }
        k=p[k];
    }while(k!==0);
}
export function unpack(flags,dest,out,src,scratch){
    const state=new Uint32Array(scratch.buffer,scratch.byteOffset+0x1002cf4c-BASE,3);
    const adaptive=!!(flags&128);
    let pos=adaptive?0xfc4:0xfee;
    state[0]=dest+out.length;
    state[1]=pos;
    scratch.fill(32,0,pos);
    let i=0,k=0;
    if(!adaptive){
        let ah=0x20, ecx=0;
        while(i<src.length && k<out.length){
            let group=src[i++];
            for(let b=0;b<8 && k<out.length && i<src.length;b++,group>>>=1){
                if(group&1){
                    scratch[pos]=out[k++]=src[i++];
                    pos=(pos+1)&4095;
                }else{
                    if(i+1>=src.length)throw Error('NGI truncated reference');
                    const a=src[i++],z=src[i++];
                    ecx=a|((z&240)<<4);
                    for(ah=(z&15)+3;ah>0;ah--){
                        scratch[pos]=out[k++]=scratch[ecx];
                        pos=(pos+1)&4095;
                        ecx=(ecx+1)&4095;
                        if(k===out.length)break;
                    }
                }
            }
        }
        return {eax:((state[0]&0xffff0000)|(ah<<8)|out[k-1])>>>0,ecx,n:k};
    }
    const {code,width,freq,parent,son}=resetTree(scratch);
    let high=0;
    const bit=()=> (src[i>>>3] >>> (7-((i++)&7))) & 1;
    while(k<out.length){
        if(i>src.length*8+32)throw Error('NGI truncated bit stream');
        let sym=son[ROOT];
        while(sym<T)sym=son[sym+bit()];
        sym-=T;
        update(sym,freq,parent,son);
        if(sym<256){
            scratch[pos]=out[k++]=sym;pos=(pos+1)&4095;
            high=0;
        }else{
            state[2]=sym;
            let prefix=0;
            for(let j=0;j<8;j++)prefix=(prefix<<1)|bit();
            let lo=prefix;
            for(let j=width[prefix];j>0;j--)lo=(lo<<1)|bit();
            const dist=(code[prefix]>>>16)|(lo&63);
            let start=(pos-1-dist)&4095;
            for(let j=sym-253;j>0 && k<out.length;j--){
                scratch[pos]=out[k++]=scratch[start];pos=(pos+1)&4095;start=(start+1)&4095;
            }
            high=dist&0xf00;
        }
    }
    state[1]=pos;
    return {eax:high|out[k-1],ecx:(i%8===0?0:(i%8)+248),n:k};
}
export function unpackCall(cpu) {
    const sp=cpu.reg_read('ESP');
    const [next,flags,,dest,n,src,len]=new Uint32Array(cpu.mem_read(sp,28).buffer);
    if(!n || n>0x4000000 || len>0x4000000)throw Error('NGI resource size');
    const scratch=cpu.mem_read(BASE,SIZE);
    const result=new Uint8Array(n);
    const {eax,ecx,n:produced}=unpack(flags,dest,result,cpu.mem_read(src,len),scratch);
    cpu.mem_write(dest,result.subarray(0,produced));
    cpu.mem_write(BASE,scratch);
    cpu.reg_write('EAX',eax);cpu.reg_write('ECX',ecx);cpu.reg_write('EDX',src+len);
    cpu.reg_write('ESP',sp+28);
    return next;
}
