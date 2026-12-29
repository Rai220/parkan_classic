import {W,H,PARAMS,visorMask} from './motion.js';
import {wgsl,vertex,fragment} from './shaders.js';

export class CanvasView {
  constructor(canvas){
    this.name='Canvas2D';
    this.canvas=canvas;
    canvas.width=W;
    canvas.height=H;
    this.ctx=canvas.getContext('2d',{alpha:false});
    if(!this.ctx)throw Error('Не удалось открыть холст игры');
    this.image=this.ctx.createImageData(W,H);
  }
  upload(frame){
    this.image.data.set(new Uint8Array(frame.rgba));
    if(frame.camera?.sky){
      const bytes=this.image.data;
      for(let i=3;i<bytes.length;i+=4)bytes[i]=255;
    }
  }
  paint(){this.ctx.putImageData(this.image,0,0)}
  clear(){this.ctx.clearRect(0,0,W,H)}
  destroy(){}
}

// Both GPU paths alternately write to two endpoint textures. Labels never
// enter either endpoint; the current overlay has a single dedicated texture.
class Textures {
  constructor(canvas){
    this.canvas=canvas;
    this.index=0;
  }
  upload(frame){
    const {rgba,camera:c}=frame;
    this.index ^= 1;
    this.write(this.index,new Uint8Array(c?.sky||rgba));
    if(c?.sky)this.write(2,new Uint8Array(rgba));
    if(c?.depth)this.write(this.index+4,new Float32Array(c.depth));
  }
  resize(scale){
    const height=Math.round(H*scale);
    if(this.canvas.height!==height || this.canvas.width!==Math.round(W*scale)){
      this.canvas.width=Math.round(W*scale);
      this.canvas.height=height;
    }
  }
}

export async function webgpu(canvas, onLoss, forced){
  if(!navigator.gpu)throw Error('WebGPU unavailable');
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'low-power'});
  if(!adapter || (!forced && adapter.info?.isFallbackAdapter))throw Error('No hardware WebGPU adapter');
  const device=await adapter.requestDevice();
  try{return await new GPUView(canvas,device,adapter.info?.isFallbackAdapter).start(onLoss)}
  catch(error){device.destroy();throw error;}
}

class GPUView extends Textures {
  constructor(canvas,device,software){
    super(canvas);
    this.name='WebGPU';
    this.gpu=device;
    this.software=!!software;
  }
  async start(onLoss){
    const d=this.gpu;
    const module=d.createShaderModule({label:'Parkan',code:wgsl});
    const format=navigator.gpu.getPreferredCanvasFormat();
    const F=GPUShaderStage.FRAGMENT;
    const layout=d.createBindGroupLayout({entries:[
      {binding:0,visibility:F,buffer:{type:'uniform'}},
      {binding:1,visibility:F,sampler:{type:'filtering'}},
      ...[2,3,4,5,6,7].map(binding=>({binding,visibility:F,texture:{sampleType:binding>=6?'unfilterable-float':'float'}}))
    ]});
    this.pipeline=await d.createRenderPipelineAsync({
      label:'Parkan display',layout:d.createPipelineLayout({bindGroupLayouts:[layout]}),
      vertex:{module,entryPoint:'triangle'},
      fragment:{module,entryPoint:'present',targets:[{format}]},
      primitive:{topology:'triangle-list'}
    });
    this.uniforms=d.createBuffer({size:PARAMS*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    const sampler=d.createSampler({minFilter:'linear',magFilter:'linear'});
    this.tex=['rgba8unorm','rgba8unorm','rgba8unorm','r8unorm','r32float','r32float'].map(format=>
      d.createTexture({size:[W,H],format,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}));
    this.write(3,visorMask());
    const views=this.tex.map(t=>t.createView());
    this.groups=[0,1].map(current=>d.createBindGroup({layout,entries:[
      {binding:0,resource:{buffer:this.uniforms}},
      {binding:1,resource:sampler},
      ...[current^1,current,2,3,4+(current^1),4+current].map((id,i)=>({binding:i+2,resource:views[id]}))
    ]}));
    this.ctx=this.canvas.getContext('webgpu');
    if(!this.ctx)throw Error('No WebGPU canvas');
    this.ctx.configure({device:d,format,alphaMode:'opaque'});
    d.lost.then(info=>{if(!this.stopped)onLoss(info.message||info.reason)});
    d.onuncapturederror=e=>{ if(!this.stopped)onLoss(e.error.message) };
    return this;
  }
  write(i,data){
    this.gpu.queue.writeTexture({texture:this.tex[i]},data,{bytesPerRow:i===3?W:4*W},[W,H]);
  }
  pass(u){
    const d=this.gpu;
    if(u)d.queue.writeBuffer(this.uniforms,0,u);
    const commands=d.createCommandEncoder();
    const pass=commands.beginRenderPass({colorAttachments:[{
      view:this.ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]
    }]});
    if(u){
      pass.setPipeline(this.pipeline);
      pass.setBindGroup(0,this.groups[this.index]);
      pass.draw(3);
    }
    pass.end();
    d.queue.submit([commands.finish()]);
  }
  paint(u){this.pass(u)}
  clear(){this.pass(null)}
  destroy(){
    this.stopped=true;
    this.ctx?.unconfigure();
    this.tex.forEach(t=>t.destroy());
    this.uniforms.destroy();
    this.gpu.destroy();
  }
}

export class GLView extends Textures {
  constructor(canvas,onLoss){
    super(canvas);
    this.name='WebGL2';
    const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
    if(!gl)throw Error('WebGL2 unavailable');
    const name=gl.getParameter(gl.RENDERER);
    const info=/^WebKit WebGL/.test(name) && gl.getExtension('WEBGL_debug_renderer_info');
    this.software=/swiftshader|llvmpipe|software|softpipe|basic render/i.test(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):name);
    this.program=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(this.program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(this.program);
    if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(this.program));
    gl.useProgram(this.program);
    // Keep attribute 0 enabled. Some desktop OpenGL drivers otherwise
    // emulate it by allocating a synthetic buffer on each draw.
    this.triangle=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.triangle);
    gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array([0,0,2,0,0,2]),gl.STATIC_DRAW);
    gl.vertexAttribPointer(0,2,gl.UNSIGNED_BYTE,false,0,0);
    gl.enableVertexAttribArray(0);
    gl.disable(gl.DITHER);
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    this.uniforms=gl.getUniformLocation(this.program,'u[0]');
    // Keep each texture bound to its own unit throughout the session.
    this.slots=['oldTex','newTex','frontTex','maskTex','zOldTex','zNewTex'].map(name=>gl.getUniformLocation(this.program,name));
    this.tex=[gl.RGBA8,gl.RGBA8,gl.RGBA8,gl.R8,gl.R32F,gl.R32F].map((format,i)=>{
      const texture=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      const mode=i<3 ? gl.LINEAR:gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,mode);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mode);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texStorage2D(gl.TEXTURE_2D,1,format,W,H);
      return texture;
    });
    this.write(3,visorMask());
    this.loss=()=>onLoss('WebGL context lost');
    canvas.addEventListener('webglcontextlost',this.loss);
  }
  upload(frame){
    super.upload(frame);
    const i=this.index;
    [i^1,i,2,3,4+(i^1),4+i].forEach((slot,n)=>this.gl.uniform1i(this.slots[n],slot));
  }
  write(i,data){
    const g=this.gl;
    g.activeTexture(g.TEXTURE0+i);
    g.texSubImage2D(g.TEXTURE_2D,0,0,0,W,H,i<3?g.RGBA:g.RED,i<4?g.UNSIGNED_BYTE:g.FLOAT,data);
  }
  paint(u){
    const gl=this.gl;
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.uniform4fv(this.uniforms,u);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  clear(){
    const gl=this.gl;
    gl.clearColor(0,0,0,1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  destroy(){
    this.canvas.removeEventListener('webglcontextlost',this.loss);
    this.tex.forEach(t=>this.gl.deleteTexture(t));
    this.gl.deleteBuffer(this.triangle);
    this.gl.deleteProgram(this.program);
  }
}
