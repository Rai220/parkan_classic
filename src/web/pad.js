// Supplement the cockpit's pointer controls on touch screens. The pad
// uses the game's scan codes, independent of the keyboard profile.
const space=[
 [['−',109,74],['↑',38,72],['+',107,78],['←',37,75],['↓',40,80],['→',39,77]],
 [['Форс.',106,55],['Захв.',17,29],['Авто',65,30],['Цель',90,44],['Рак.',13,28],['Огонь',32,57],['Идти',0,0],['Экран',9,15],['Стык.',111,309]]
];
const suit=[
 [['↶',100,75],['↑',38,328],['↷',102,77],['←',37,331],['↓',40,336],['→',39,333]],
 [['1',49,2],['2',50,3],['3',51,4],['Приц.',52,5],['Лезть',96,82],['Лечь',17,285],['Фокус',16,54],['Лазер',1,513],['Огонь',2,516]]
];
const menu=[[['Назад',27,1],['↑',38,72],['↓',40,80]],[['Ввод',13,28]]];
// The station computer is pointed at by touch. It has no other way out.
const terminal=[[['Назад',27,1]],[['Выбор',1,513]]];
export class Pad{
 constructor(onKey,onStop){
    this.active=new Map();this.onKey=onKey;
    this.root=document.createElement('div');this.root.id='pad';this.root.hidden=true;
    this.media=matchMedia('(pointer: coarse)');
    document.body.append(this.root);
    const stop=this.stop=document.createElement('button');stop.className='stop';
    stop.textContent='II';stop.setAttribute('aria-label','Пауза');
    // Works under a second finger too, which never becomes a click.
    stop.onpointerdown=e=>{e.preventDefault();onStop()};
    this.root.oncontextmenu=e=>e.preventDefault();
 }
 get visible(){return !this.root.hidden}
 clear(){for(const stop of [...this.active.values()])stop()}
 set(play,flags){
    const target=flags&12?menu:flags&512?terminal:flags&1?suit:space;
    const hide=!this.media.matches||!play;
    if(this.layout===target&&this.root.hidden===hide)return;
    this.layout=target;this.clear();this.root.hidden=hide;
    if(hide)return;
    this.root.replaceChildren(this.stop);
    for(const group of target){
        const side=document.createElement('div');this.root.append(side);
        for(const [label,vk,scan] of group){
            const b=document.createElement('button');b.textContent=label;side.append(b);
            b.onpointerdown=e=>{
                e.preventDefault();if(this.active.has(b))return;
                b.setPointerCapture(e.pointerId); b.classList.add('down');
                this.onKey(vk,scan,true,false);
                let timer=null;
                if(scan===74||scan===78)timer=setInterval(()=>this.onKey(vk,scan,true,true),130);
                this.active.set(b,()=>{
                    clearInterval(timer);b.classList.remove('down');this.active.delete(b);
                    this.onKey(vk,scan,false,false);
                });
            };
            b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>this.active.get(b)?.();
        }
    }
 }
}
