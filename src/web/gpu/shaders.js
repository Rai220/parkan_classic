// Fragment math common to WebGL2 and WebGPU. Language-specific texture
// access is outside the body, including WebGPU's non-filtering depth reads.
const functions = `
fn project(p:vec2f, q:vec4f) -> vec2f {
    var v:vec3f = vec3f(p-u[0].xy,u[0].z);
    v += 2.0*cross(q.xyz,cross(q.xyz,v)+q.w*v);
    return u[0].xy+v.xy*u[0].z/max(v.z,0.01);
}
fn travel(p:vec2f, offset3:vec3f, z:IMAGE) -> vec2f {
    var k:vec2f = offset3.xy*u[0].z-offset3.z*(p-u[0].xy);
    var v:vec2f = p;
    for(var i:i32=0; i<3; i++){
        v=p+k*raw(z,v).r;
    }
    return v;
}
fn world(p:vec2f) -> bool {
    if(p.x<0.0 || p.x>=640.0 || p.y<0.0 || p.y>=480.0){return false;}
    if(u[0].w==2.0){
        if(abs(p.x-320.0)<11.5 && abs(p.y-212.0)<10.5){return false;}
        return raw(maskTex,p).r>0.5;
    }
    // Without a separate sky, be conservative: the bridge has text
    // at 84 and 268 and the wide view has radio messages centred on 36.
    if(u[5].z<0.5){
        if(u[0].w==1.0 && (p.y<98.0||p.y>252.0||p.x<50.0||p.x>589.0)){return false;}
        if(u[0].w==3.0 && (p.y<92.0||p.y>400.0)){return false;}
    }
    if(u[0].w==1.0){
        if(p.y<62.0||p.y>=304.0||p.x<49.0||p.x>=591.0){return false;}
        if(p.y<95.0 && (p.y<83.0||p.x>250.0)){return false;}
        if(p.y>=262.0 && (p.x<222.0||p.x>576.0)){return false;}
    }
    return distance(p,vec2f(319.0,209.0))>50.0;
}
fn pixel(tex:IMAGE,p:vec2f,protect:bool) -> vec4f {
    if(u[5].y<0.5){return raw(tex,p);}
    // Single output-pixel transition at source texel boundaries.
    var sub:vec2f=clamp((fract(p)-vec2f(0.5))*max(u[5].x,1.0)+vec2f(0.5),vec2f(0.0),vec2f(1.0));
    var central:vec4f=linearAt(tex,floor(p)+sub);
    if((protect && central.a>0.001)||u[5].y<1.5||u[5].x<1.6){return central;}
    var centre:vec2f=floor(p+vec2f(0.5));
    var d:vec2f=p-centre;
    var amount:f32=smoothstep(0.46,0.89,abs(d.x)+abs(d.y));
    if(amount>0.0){
        var xs:vec2f=vec2f(sign(d.x),0.0);
        var ys:vec2f=vec2f(0.0,sign(d.y));
        var x:vec3f=raw(tex,centre+xs).rgb;
        var y:vec3f=raw(tex,centre+ys).rgb;
        var nx:vec3f=raw(tex,centre-xs).rgb;
        var ny:vec3f=raw(tex,centre-ys).rgb;
        var contrast:f32=min(length(x-nx),length(y-ny));
        var agree:f32=1.0-smoothstep(0.02,0.08,length(x-y));
        var k:f32=0.78*amount*agree*smoothstep(0.08,0.25,contrast);
        return vec4f(mix(central.rgb,(x+y)*0.5,k),central.a);
    }
    return central;
}
fn shade(uv:vec2f) -> vec4f {
    var p:vec2f=uv*vec2f(640.0,480.0)-vec2f(0.5);
    var t:f32=u[3].w;
    // Text, crosshairs and instrument scales always come from the latest
    // unwarped frame, including alpha-tagged space between radio glyphs.
    if(u[5].z>0.5){
        var hud:vec4f=pixel(frontTex,p,true);
        if(hud.a>0.001 || u[0].w==0.0 || !world(p)){return vec4f(hud.rgb,1.0);}
    }else if(u[0].w==0.0||!world(p)){
        return vec4f(pixel(newTex,p,false).rgb,1.0);
    }
    var x:vec2f=project(p,u[1]);
    var y:vec2f=project(p,u[2]);
    if(u[4].w>0.5){
        x=travel(x,u[3].xyz,zOldTex);
        y=travel(y,u[4].xyz,zNewTex);
    }
    for(var i:i32=0; i<i32(u[5].w); i++){
        var a:vec3f=u[6+i*2].xyz;
        var b:vec3f=u[7+i*2].xyz;
        var c:vec3f=mix(a,b,t);
        var local:vec2f=(p-c.xy)/max(c.z,0.001);
        if(dot(local,local)<1.0){x=a.xy+local*a.z;y=b.xy+local*b.z;break;}
    }
    var prevOk:bool=world(x);
    var nextOk:bool=world(y);
    if(!prevOk && !nextOk){return vec4f(pixel(newTex,p,false).rgb,1.0);}
    if(!prevOk){return vec4f(pixel(newTex,y,false).rgb,1.0);}
    var a:vec3f=pixel(oldTex,x,false).rgb;
    if(!nextOk){return vec4f(a,1.0);}
    var b:vec3f=pixel(newTex,y,false).rgb;
    var w:f32=mix(t,smoothstep(0.36,0.64,t),smoothstep(0.08,0.45,length(a-b)));
    return vec4f(mix(a,b,w),1.0);
}
`;
export const wgsl = `
struct Vertex { @builtin(position) position:vec4f, @location(0) uv:vec2f };
@vertex fn triangle(@builtin(vertex_index) i:u32) -> Vertex {
    let uv=vec2f(f32((i<<1u)&2u),f32(i&2u));
    return Vertex(vec4f(uv*vec2f(2.0,-2.0)+vec2f(-1.0,1.0),0.0,1.0),uv);
}
@group(0) @binding(0) var<uniform> u:array<vec4f,30>;
@group(0) @binding(1) var linearSampler:sampler;
@group(0) @binding(2) var oldTex:texture_2d<f32>;
@group(0) @binding(3) var newTex:texture_2d<f32>;
@group(0) @binding(4) var frontTex:texture_2d<f32>;
@group(0) @binding(5) var maskTex:texture_2d<f32>;
@group(0) @binding(6) var zOldTex:texture_2d<f32>;
@group(0) @binding(7) var zNewTex:texture_2d<f32>;
fn raw(tex:texture_2d<f32>,p:vec2f) -> vec4f {
    return textureLoad(tex,clamp(vec2i(floor(p+vec2f(0.5))),vec2i(0),vec2i(639,479)),0);
}
fn linearAt(tex:texture_2d<f32>,p:vec2f) -> vec4f {
    return textureSampleLevel(tex,linearSampler,(p+vec2f(0.5))/vec2f(640.0,480.0),0.0);
}
` + functions.replaceAll('IMAGE','texture_2d<f32>') + `
@fragment fn present(v:Vertex) -> @location(0) vec4f {return shade(v.uv);}
`;
export const vertex=`#version 300 es
layout(location=0) in vec2 position;
out vec2 coord;
void main(){
    coord=position;
    gl_Position=vec4(coord*vec2(2.0,-2.0)+vec2(-1.0,1.0),0,1);
}`;
// Only declarations differ in the common subset above. Explicit LOD 0
// avoids divergent implicit derivatives around masked HUD pixels.
export const fragment=`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 coord;
out vec4 color;
uniform vec4 u[30];
uniform sampler2D oldTex,newTex,frontTex,maskTex,zOldTex,zNewTex;
vec4 raw(sampler2D tex,vec2 p){
    return texelFetch(tex,clamp(ivec2(floor(p+vec2(0.5))),ivec2(0),ivec2(639,479)),0);
}
vec4 linearAt(sampler2D tex,vec2 p) {
    return textureLod(tex,(p+vec2(0.5))/vec2(640.0,480.0),0.0);
}
` + functions.replace(/fn (\w+)\(([^)]*)\) -> (\w+)/g,'$3 $1($2)')
    .replace(/(?:var )?(\w+):(\w+)/g,'$2 $1')
    .replace(/\bvec([234])f\b/g,'vec$1')
    .replace(/\bi32\b/g,'int').replace(/\bf32\b/g,'float')
    .replaceAll('IMAGE','sampler2D') + '\nvoid main(){color=shade(coord);}';
