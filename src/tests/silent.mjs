// Silence this test page only. Continue decoding and scheduling audio on
// the real browser clock, without connecting to hardware audio output.
export async function silentPage(page) {
 await page.addInitScript(()=>{
   if(window.AudioNode){
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(node,...rest){
         if(node===this.context.destination)return node;
         return connect.call(this,node,...rest);
      };
   }
   const media=HTMLMediaElement.prototype, play=media.play;
   for (const [name,value] of [['muted',true],['volume',0]]){
      const d=Object.getOwnPropertyDescriptor(media,name);
      Object.defineProperty(media,name,{...d,set(){d.set.call(this,value)}});
   }
   media.play=function(...args){
      this.muted=true;
      this.volume=0;
      if(!this.muted)throw Error('Cannot silence test media');
      return play.apply(this,args);
   };
 });
}
