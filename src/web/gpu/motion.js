// The source stays 640 x 480. The second layer is the unlabelled sky, the
// first layer (rgba) holds a 1-bit coverage flag for TV overlays and type.
export const W=640, H=480, AREA=W*H, STRIDE=4*AREA;
export const PARAMS=30*4; // 6 vec4 globals + 2 vec4 per matched object
const identity=[0,0,0,1];
const empty=[0,0,0];

function unit([x,y,z,w]){
  const n=Math.hypot(x,y,z,w);
  if(!n || !Number.isFinite(n))return null;
  const s=1/n;
  return [x*s,y*s,z*s,w*s];
}
function between([x,y,z,w],[a,b,c,d]){
  // Current orientation * conjugate(previous). Both map world to camera.
  const q=unit([x*d-w*a-y*c+z*b, y*d-w*b-z*a+x*c,
                z*d-w*c-x*b+y*a, w*d+x*a+y*b+z*c]);
  return q?.[3]<0 ? q.map(n=>-n) : q;
}
function fraction(q,t){
  return unit([q[0]*t,q[1]*t,q[2]*t,1+(q[3]-1)*Math.abs(t)]);
}
function rotate([x,y,z,w],[a,b,c]){
  const i=2*(y*c-z*b),j=2*(z*a-x*c),k=2*(x*b-y*a);
  return [a+w*i+y*k-z*j,b+w*j+z*i-x*k,c+w*k+x*j-y*i];
}

export function cameraPair(previous,current){
  if(!previous || !current || current.mode!==previous.mode
      || ![1,2,3].includes(current.mode) || (!!previous.sky !== !!current.sky)
      || (current.focal!==previous.focal) || !(current.focal>0)
      || !current.orientation || !previous.orientation || !current.center
      || current.center[0]!==previous.center?.[0] || current.center[1]!==previous.center?.[1])return null;
  const rotation=between(current.orientation,previous.orientation);
  if(!rotation || rotation[3]<0.97)return null;
  const diff=current.eye && previous.eye && current.mode===2 && previous.depth && current.depth ?
    [0,1,2].map(i=>current.eye[i]-previous.eye[i]):empty;
  const travel=Math.hypot(...diff);
  if(!Number.isFinite(travel)||travel>30000)return null;
  const objects=[];
  let changed=travel>0.00001 || rotation[3]<0.999999999;
  if(current.mode!==2 && current.objects?.length && previous.objects?.length){
    for(const body of current.objects){
      if(!body.tag)continue;
      const old=previous.objects.find(prev=>prev.tag===body.tag);
      if(!old)continue;
      const a=old.bounds,b=body.bounds;
      if(!(a?.[2]>0 && b?.[2]>0 && Math.abs(a[0]-b[0])<160 && Math.abs(a[1]-b[1])<120 &&
          b[2]/a[2]>0.4 && b[2]/a[2]<2.5))continue;
      if(a[0]!==b[0]||a[1]!==b[1]||a[2]!==b[2])changed=true;
      objects.push(a[0],a[1],a[2],0,b[0],b[1],b[2],0);
      if(objects.length===96)break;
    }
  }
  // Hold the current frame when there is no measurable view motion.
  // A plain dissolve would create ghosts around sprites and shots.
  if(!changed)return null;
  return {
    rotation,
    moveA:rotate(previous.orientation,diff),
    moveB:rotate(current.orientation,diff),
    translate:travel>0.00001,
    objects
  };
}

export function parameters(u,camera,motion,t,scale,detail){
  const pair=motion && t<1 ? motion : null;
  u[0]=camera?.center?.[0]??320;
  u[1]=camera?.center?.[1]??212;
  u[2]=camera?.focal??640;
  u[3]=pair ? camera.mode:0;
  u.set(pair?fraction(pair.rotation,-t):identity,4);
  u.set(pair?fraction(pair.rotation,1-t):identity,8);
  for(let i=0;i<3;i++){
    u[12+i]=pair ? t*pair.moveA[i]:0;
    u[16+i]=pair ? (t-1)*pair.moveB[i]:0;
  }
  u[15]=pair?t:1;
  u[19]=pair?.translate?1:0;
  u[20]=scale;
  u[21]=detail;
  u[22]=camera?.sky?1:0;
  u[23]=pair?pair.objects.length/8:0;
  if(pair?.objects.length)u.set(pair.objects,24);
  return u;
}

// The original visor is curved. Store its upper and lower edge offset
// in every column, then unpack a single 8-bit mask at renderer creation.
export function visorMask(){
  const columns=atob('2xzUGswXxRa+FbYTrxKoEaAQmQ+RDooNgw17DHQLbAtlCl0JVglPCEcIQAc5BzEGKgYjBhsFFQUPBAsECQQIAwgDBgMFAwQCBAIDAgMCAwEDAQQBBAEFAQUBBQAGAAYABgAGAAYABgAFAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBAQEBAgECAQMBAwEEAQQBBAEEAgQCBAIDAgMCAQIBAgECAgICAwIDAgMCAwIDAgMCAwMDAwMDAwMDAwQDBAMEAwQDBAQEBAQEBAQEBAQEBAQEBAUFBQUFBQUFBQUFBQUFBQUFBAUEBQQFBAYEBgQGBAYEBgQGBQYFBgUGBQYFBgUGBQYFBgUGBQcGBwYHBgcGBwYHBgcGBwYHBgcGBwcHBwcHBwcHBwgHCAcIBwgHCAcIBwgICAgICAgICAgICAgICAgICAgICAgJCAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQoJCgkKCQoJCgkKCgoKCgoKCgoKCgoKCgoKCgoKCgsKCwoLCgsKCwoLCgsKCwoLCgsKCwoLCgsKCwoLCgsLCwsLCwsLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsNCw0LDQsNCw0LDQsNCw0LDQsNCw0LDQsNCw0LDQsNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQwNDA0MDQsNCw0LDQsNCw0LDQsNCw0LDQsNCw0LDQsNCw0LDQsNCw0LDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsLCwsKCwoLCgsKCwoLCgsKCwoLCgsKCwoLCgsKCwoLCgsKCwoLCgoKCgoKCgoKCgoKCgoKCgkKCQoJCgkKCQoJCgkKCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgICAgICAgICAgICAgICAgICAgICAgIBwgHCAcIBwgHBwcHBwcHBwcHBwcHBwYHBgcGBwYHBgcGBwYHBgcGBgUGBQYFBgUGBQYFBgUGBQYFBgUGBAYEBgQGBAYEBQQFBAUEBQQFAwUDBQMFBAUEBQQFBAUEBAQEBAQEBAQEBAQEBAQEBAQEBAMEAwQDAwMDAwMDAwMDAwMDAwIDAgMCAwIDAgMCAgICAQIBAgECAQIBAgECAwEDAQQBBAEEAQQBBAEEAQMBAwECAAIAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABQAGAAYABgAGAAYABgAFAAUBBQEEAQQBAwEDAQMCAwIEAgQCBQMGAwcDCAMJBAsEDwQVBRsFIwYqBjEGOQdAB0cITwhWCV0JZQpsC3QLewyDDYoNkQ6ZD6AQqBGvErYTvhXFFswX1BrbHA=='),mask=new Uint8Array(AREA);
  for(let x=0;x<560;x++){
    for(let y=76+columns.charCodeAt(x*2);y<=348-columns.charCodeAt(x*2+1);y++){
      mask[y*W+x+40]=255;
    }
  }
  return mask;
}
