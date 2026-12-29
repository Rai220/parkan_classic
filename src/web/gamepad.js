// Gamepads with the standard mapping press the same guest scan codes as the
// touch pad. Menus and films reuse the page's own keyboard handler.
// Buttons: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start,
// 10 and 11 stick clicks, 12-15 D-pad, u/d/l/r left stick.
const space={
 0:[1,513],1:[2,516],2:[90,44],3:[9,15],4:[109,74],5:[107,78],6:[13,28],7:[32,57],
 8:[0,0],10:[65,30],11:[106,55],12:[17,29],13:[111,309],14:[103,71],15:[105,73],
 u:[38,72],d:[40,80],l:[37,75],r:[39,77]
};
const suit={
 0:[96,82],1:[17,285],2:[49,2],3:[50,3],4:[51,4],5:[52,5],6:[1,513],7:[2,516],
 14:[100,75],15:[102,77],u:[38,328],d:[40,336],l:[37,331],r:[39,333]
};
const menu={0:[13,28],1:[27,1],12:[38,72],13:[40,80],u:[38,72],d:[40,80]};
const terminal={0:[1,513],1:[27,1],7:[1,513],8:[27,1]};
const page={0:'Enter',1:'Escape',9:'Escape',12:'ArrowUp',13:'ArrowDown',u:'ArrowUp',d:'ArrowDown'};
const layouts=[space,suit,menu,terminal];
// Quadratic response past a 15% dead zone. A full tilt looks around at
// 180 degrees per second, the guest turns 0.1146 degrees per pixel.
const curve=v=>{const n=Math.max(0,Math.abs(v)-.15)/.85;return Math.sign(v)*n*n};
export class Gamepads{
 // view() is -1 outside the game, otherwise an index into layouts.
 constructor({view,send,move,hint}){
    Object.assign(this,{view,send,move,hint});
    this.was=new Set();this.held=new Map();this.fx=this.fy=this.raf=0;
    if(!navigator.getGamepads)return;
    addEventListener('gamepadconnected',({gamepad})=>{
       if(gamepad.mapping==='standard')hint('Геймпад: RT огонь · LT ракета · LB / RB тяга · Back идти · Start пауза',6000);
       this.raf||=requestAnimationFrame(t=>this.poll(t));
    });
 }
 clear(){
    for(const [vk,scan] of [...this.held.values()])this.send(vk,scan,false,false);
    this.held.clear();this.fx=this.fy=0;
 }
 key(code){
    (document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true}));
 }
 poll(time){
    this.raf=0;
    const all=[...navigator.getGamepads()].filter(p=>p?.connected);
    const pad=all.find(p=>p.mapping==='standard');
    if(all.length)this.raf=requestAnimationFrame(t=>this.poll(t));
    const dt=Math.min(100,time-(this.time??time));this.time=time;
    const now=new Set();
    if(pad){
       pad.buttons.forEach((b,i)=>{if(b.pressed||b.value>.4)now.add(String(i))});
       const [x,y]=pad.axes;
       for(const [id,v] of [['l',-x],['r',x],['u',-y],['d',y]])if(v>(this.was.has(id)?.35:.5))now.add(id);
    }
    const view=this.view();
    for(const id of [...this.held.keys()])if(!now.has(id)){
       const [vk,scan]=this.held.get(id);this.held.delete(id);this.send(vk,scan,false,false);
    }
    // A button held across a change of view must be pressed again. A stick
    // keeps steering.
    const steer=view!==this.last&&(view===0||view===1);
    if(view!==this.last)this.free=false;
    this.last=view;
    for(const id of now)if(!this.was.has(id)||steer&&/[udlr]/.test(id)){
       if(view<0){if(page[id])this.key(page[id]);}
       else if(id==='9')this.key('Pause');
       else{
          const to=layouts[view][id];
          if(to){this.held.set(id,to);this.send(...to,true,false);}
       }
    }
    this.was=now;
    if(view<0||!pad)return;
    // The guest changes thrust only on repeated key messages.
    if(time>(this.next??0)){
       this.next=time+130;
       for(const [vk,scan] of this.held.values())if(scan===74||scan===78)this.send(vk,scan,true,true);
    }
    // Either stick moves the cursor of a station terminal, the left one only
    // after the walk up to it has ended.
    let [lx,ly,rx,ry]=pad.axes.map(curve);
    this.free||=!lx&&!ly;
    if(view===3&&this.free){rx+=lx;ry+=ly;}
    const speed=view===1?1.57:.62;
    this.fx+=rx*speed*dt;this.fy+=ry*speed*dt*.8;
    const x=Math.trunc(this.fx),y=Math.trunc(this.fy);
    this.fx-=x;this.fy-=y;
    if(x||y)this.move(x,y);
 }
}
