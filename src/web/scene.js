// Optional presentation metadata for the verified Russian GOG images.
// Never write guest memory or retain a view into a growable WASM heap.
const W = 640, H = 480, N = W * H;
const PRE_HUD = 0x42766d, TEXT = 0x10014230;
const WALKER = 0x1081f85c, BRIDGE = 0x4aa494, PALETTE = 0x100293bc;
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const normalize = v => {
    const length = Math.hypot(...v);
    return v.map(n=>n/length);
};

// Unit quaternion of a row-major rotation. Both scenes use X right, Y down.
function rotation(m) {
    const [a,b,c,d,e,f,g,h,i] = m;
    const det = a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
    if (!Number.isFinite(det) || Math.abs(det-1)>0.02) return null;
    const trace = a+e+i;
    const q = normalize(
        trace > 0 ? [h-f,c-g,d-b,1+trace] :
        a>e && a>i ? [1+a-e-i,b+d,c+g,h-f] :
        e>i ? [b+d,1+e-a-i,f+h,c-g] : [c+g,f+h,1+i-a-e,d-b]
    );
    return q.every(Number.isFinite) ? q : null;
}

// The first two fixed stars encode the same view rotation as Classic's
// renderer. Re-orthogonalize them before extracting the quaternion.
function cockpit(mem) {
    if (mem.u32(0x44a7e8)!==1 || mem.u32(0x4aa548)!==0) return null;
    const x = normalize(mem.vec(0x490618));
    const z = normalize(cross(x, normalize(mem.vec(0x490624))));
    const y = cross(z,x);
    const orientation = rotation([x[0],y[0],z[0], x[1],y[1],z[1], x[2],y[2],z[2]]);
    if (!orientation) return null;
    const objects = [], count = Math.min(145,mem.u32(0x4a5cd8));
    // Each entry is {range,id,left,top,width,height}, furthest first.
    for (let j=0;j<Math.min(12,count);j++) {
        const at = 0x4a6b18 + (count-1-j)*24;
        const id = mem.u32(at+4), side = mem.u32(at+16);
        if (id>=145 || side<3 || side>1200) continue;
        const tag = (1+id) | (mem.u32(0x486e4c+id*0x10c)&0xff00);
        objects.push({tag,bounds:[
            (mem.u32(at+8)|0)+(side-1)*0.5,
            (mem.u32(at+12)|0)+(side-1)*0.5,
            side*0.5,
        ]});
    }
    return {mode:mem.u32(0x4aa484)===0 ? 1 : 3,orientation,objects,
            center:[319,209],focal:639,eye:[0,0,0],depth:null};
}

// The camera used by NGI is one tick behind mouse input. Read the rendered
// surface instead of the simulation's current yaw/pitch.
function walker(mem,s) {
    const center = [mem.u32(0x107f4108),mem.u32(0x107f4134)];
    if (center[0]!==320 || center[1]!==212) return null;
    const focal = mem.f32(s+0x24), eye = mem.vec(s+0x30);
    if (!(focal>=20 && focal<3000) || !eye.every(Number.isFinite)) return null;
    const [a,b,c] = mem.vec(s+0xac);
    const [d,e,f] = mem.vec(s+0xb8);
    const [g,h,i] = mem.vec(s+0xc4);
    const orientation = rotation([a,b,c,-g,-h,-i,-d,-e,-f]);
    return orientation ? {mode:2,orientation,center,focal,eye,objects:[],sky:null,depth:null} : null;
}

// Float32 reciprocal forward distance. NGI's visible spans are valid only
// at vrtFlush, before n3dClearBuffers. Bounds checks also rule out cycles.
function depthMap(mem,s,left,top,w,h,take) {
    const pool = mem.u32(s+0x108);
    if (!pool) return null;
    const count = mem.u32(pool+8);
    const bias = mem.f32(s+0x9c), divisor = mem.f32(s+0xa4);
    if (!count || count>100000 || !(bias>=0.9 && bias<1.2 && divisor>=1 && divisor<50000)) return null;
    const address = pool+32;
    const base = mem.offset(address,count*16);
    const heads = mem.offset(s+0x130+top*16,h*16);
    const z = new Float32Array(take());
    z.fill(0);
    let valid = 0;
    for (let row=0;row<h;row++) {
        let node=mem.view.getUint32(heads+row*16+12,true), start=left;
        while (node && start<left+w) {
            const offset=node-address;
            if (offset<0 || offset>=count*16 || (offset&15)!==0) return null;
            const p=base+offset, n=mem.view.getUint32(p,true);
            if (!n || start+n>left+w) return null;
            const value=mem.view.getFloat32(p+4,true), slope=mem.view.getFloat32(p+8,true);
            if (Number.isFinite(value) && Number.isFinite(slope) && (value<1 || slope!==0)) {
                const at=(row+top)*W+start;
                for (let i=0;i<n;i++) {
                    const d=Math.fround(value+Math.fround(slope*i));
                    if (d>0 && d<1) {z[at+i]=(bias-d)/divisor;valid++;}
                }
            }
            node=mem.view.getUint32(p+12,true);
            start+=n;
        }
    }
    return valid>1000 ? z.buffer : null;
}

class Memory {
    constructor(cpu) {this.offset = cpu.translate; this.view = new DataView(cpu.getHeap().buffer);}
    u32(p) {return this.view.getUint32(this.offset(p,4),true);}
    f32(p) {return this.view.getFloat32(this.offset(p,4),true);}
    vec(p) {return [this.f32(p),this.f32(p+4),this.f32(p+8)];}
}

export function createCapture(cpu,take=()=>new ArrayBuffer(N*4)) {
    let requested=false, enabled=false, flightSurface=0, sky=null, pose=null;
    let indexed=null;
    const lines=[];
    const palette=new Uint32Array(256);
    function begin(){
        enabled=requested;
        requested=false;
        flightSurface=0;
        sky=pose=null;
        lines.length=0;
    }
    function install(){
        // 00425ca0 has finished drawing the world, but not the flight HUD.
        cpu.hook(PRE_HUD,()=>{
            if (!enabled) return;
            flightSurface=0;
            lines.length=0;
            try {
                const mem=new Memory(cpu), s=mem.u32(BRIDGE);
                if (!s || mem.u32(0x4aa548)!==0) return;
                const w=mem.u32(s+0x7c), h=mem.u32(s+0x80), ptr=mem.u32(s+0x4c);
                if (!ptr || w!==W || (h!==248 && h!==H)) return;
                if (!indexed || indexed.length!==w*h) indexed=new Uint8Array(w*h);
                cpu.mem_read_into(ptr,indexed);
                flightSurface=s;
            } catch {flightSurface=0;}
        });
        cpu.hook(TEXT,()=>{
            if (!enabled || !flightSurface || lines.length>=128) return;
            try {
                const mem=new Memory(cpu), args=cpu.reg_read('ESP')+4;
                if (mem.u32(args)!==flightSurface) return;
                const n=mem.u32(args+12), x=mem.u32(args+16), y=mem.u32(args+20);
                if (n>0 && n<=256 && x<W && y<H) lines.push([x,y,n*6]);
            } catch {flightSurface=0;}
        });
    }
    function flush(){
        if (!enabled) return;
        try {
            const mem=new Memory(cpu), s=mem.u32(cpu.reg_read('ESP')+4);
            if (!s) return;
            const left=mem.u32(s+0x5c), top=mem.u32(s+0x60);
            const w=mem.u32(s+0x7c), h=mem.u32(s+0x80);
            if (left+w>W || top+h>H) return;
            if (s===flightSurface && !sky && indexed.length===w*h) {
                // The indexed flight area uses the final palette at flush.
                const at=mem.offset(PALETTE,1024);
                for (let k=0;k<256;k++) palette[k]=mem.view.getUint32(at+k*4,true)|0xff000000;
                sky=new Uint32Array(take());
                const start=top*W;
                if (top) sky.fill(0xff000000,0,start);
                for (let j=0;j<indexed.length;j++) sky[start+j]=palette[indexed[j]];
                sky.fill(0xff000000,start+indexed.length);
            } else if (left===40 && top===76 && w===560 && h===273 && mem.u32(WALKER)===s &&
                       mem.u32(0x10863bc8) && !mem.u32(0x10863bc0) && !mem.u32(0x10863a54)) {
                pose=walker(mem,s);
                if (pose) pose.depth=depthMap(mem,s,left,top,w,h,take);
            }
        } catch {sky=pose=null;}
    }
    function frame(flags,rgba){
        requested=true;
        if (!enabled || flags&(4|8|16|32|64|512)) return null;
        if (flags&1) return flags&2 ? pose : null;
        if (!sky || sky.byteLength!==N*4 || rgba.byteLength!==N*4) return null;
        let cam;
        try {cam=cockpit(new Memory(cpu));} catch {return null;}
        if (!cam) return null;
        // Store the mask in a *copy* of the finished host frame. Keep the
        // whole panel and the spaces inside each glyph stationary.
        const front=new Uint32Array(rgba.buffer,rgba.byteOffset,N);
        const start=cam.mode===1?62*W:0, end=cam.mode===1?310*W:N;
        for (let j=start;j<end;j++) {
            if (front[j]===sky[j]) front[j]&=0xffffff;
        }
        for (const [x,y,width] of lines) {
            const x0=Math.max(0,x-2), x1=Math.min(W,x+width+2);
            for (let j=Math.max(0,y-2);j<Math.min(H,y+12);j++)
                for(let i=j*W+x0; i<j*W+x1; i++) front[i]|=0xff000000;
        }
        return {...cam,sky:sky.buffer};
    }
    return {begin,install,flush,frame};
}

export function camera(game,flags,rgba){
    return game.capture.frame(flags,rgba);
}
