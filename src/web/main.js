import {createLook} from './look.js';
import {createRenderer} from './gpu/index.js';
import {openGame,online,fetchBytes,chunk,track,stageFiles,filmsIndex,useFolder} from './pages.js';
import {StreamMovies} from './media/stream.js';
import {Pad} from './pad.js';
import {ownTitle} from './owner.js';
import {read,select,decode,names,movies} from './files.js';
import {readSlots,saveSlots} from './saves.js';
import {Movies} from './media/player.js';
import {GameAudio} from './sound/player.js';
import {Controls} from './controls.js';
const $=id=>document.getElementById(id);
const main=$('view'),quality=$('quality');
let submitted=null,renderer,screenReady,session,walking,interiorReady=false,pendingCD,filmError='',entering=false;
let allMaps=false;
const loadedGroups=new Set();
let picker=__PICKER__||__PAGES__,sourceSet=!picker;
const streaming=()=>__PAGES__&&online();
try{const saved=localStorage.getItem('Parkan.quality');if([...quality.options].some(o=>o.value===saved))quality.value=saved;}catch{}
function motion(){
 post('smooth',{value:main.dataset.renderer!=='Canvas2D'&&!['classic','low'].includes(quality.value)});
}
function display(){
 return screenReady??=createRenderer(main,{mode:quality.value,onInfo:info=>{
    quality.title='Графика · F9 · '+info.backend+' · '+Math.round(info.scale*640)+' × '+Math.round(info.scale*480)+(info.fps?' · '+info.fps+' FPS':'');
    if(main.dataset.active!==info.backend){main.dataset.active=info.backend;motion();}
 }}).then(r=>{renderer=r;renderer.setMode(quality.value);return r;});
}
quality.onchange=()=>{
 renderer?.setMode(quality.value);motion();
 try{localStorage.setItem('Parkan.quality',quality.value)}catch{}
 quality.blur();
 if(stage==='playing')main.focus({preventScroll:true});
};
const intro=['INTRO0','TEXT_1','INTRO1','TEXT_2','INTRO2'];
const coreNames=names.filter(name=>!name.includes('/'));
let decoder=__PAGES__?null:WebAssembly.compile(decode(__VIDEO__));
const workerURL=__PAGES__?__WORKER__:URL.createObjectURL(new Blob([decode(__WORKER__)],{type:'text/javascript'}));
const labels=['Новая игра','Загрузить игру','Управление','Видеотека','Продолжить','Сохранить игру','В главное меню','Назад','Выйти','Пропустить'];
let stage='title',worker=null,flags=0,serial=0,ready=false,clipsDone=false,playing=false,hasSlots=false;
let sound,context,player,muted=false,filmPaused=false,confirm=null,focusAfter='title';
let choice=0,choices=[],hintTimer=0,progressTimer=0,progress=0;
let slots={},lastMouse=[320,212],restoreLook=false;
const held=new Map(), downButtons=new Set();
const pad=new Pad((vk,scan,down,repeat)=>{
 if(!vk){if(down)hot(1);}
 else if(scan===513||scan===516)button(scan===513?1:2,down);
 else emit({kind:'key',vk,scan,down,repeat});
});
const controls=new Controls($('controls'),()=>mode(focusAfter));
function resize(){
 const wide=innerWidth>innerHeight;
 const x=innerWidth-(pad.visible&&wide?Math.min(312,innerWidth*.426+30):0),y=innerHeight-(pad.visible&&!wide?139:0);
 $('shell').style.top=(y/2)+'px';
 $('shell').style.setProperty('--scale',String(Math.min(x/640,y/($('shell').classList.contains('cinema')?282:514))));
}
addEventListener('resize',resize);document.addEventListener('fullscreenchange',resize);resize();
function status(s){$('status').textContent=s}
function hint(s,ms=2700){
 clearTimeout(hintTimer);$('hint').textContent=s;$('hint').hidden=!s;
 if(s&&ms)hintTimer=setTimeout(()=>hint(''),ms);
}
function post(type,obj={}){worker?.postMessage({type,...obj})}
function emit(event){post('event',{event})}
function hot(id,a,b){emit({kind:'action',id,a,b})}
const look=createLook(main,{
 // A station terminal has its own cursor. Keep the same browser lock
 // throughout the visit, including WALK3D's step-back animation.
 active:()=>stage==='playing'&&Boolean(flags&1),
 move:(x,y)=>{
   if(flags&512)emit({kind:'terminal',x,y});
   else if(flags&2)emit({kind:'pointer',relative:true,x,y});
 },pause,hint
});
function releaseInput(){
 pad.clear();
 for(const key of [...held.keys()])unpress(key);
 for(const id of [...downButtons])button(id,false);
}
function release(){releaseInput();look.leave()}
function filmLayout(short=false,cockpit=false,expand=false){
 const wide=short&&(!cockpit||expand);
 $('shell').classList.toggle('cinema',wide);
 $('shell').classList.toggle('window-film',short&&cockpit&&!wide);
 const button=$('movieFit');
 button.hidden=!(short&&cockpit);
 button.title=wide?'Вернуть приборы (F)':'Развернуть ролик (F)';
 button.setAttribute('aria-label',button.title);
 button.setAttribute('aria-pressed',String(wide));
}
$('movieFit').onclick=()=>{
 if(stage!=='movie'||$('movieFit').hidden)return;
 filmLayout(true,true,!$('shell').classList.contains('cinema'));
 resize();
};
function mode(s){
 if(stage==='movie'&&s!=='movie')filmLayout();
 stage=s;pad.set(s==='playing',flags);resize();
 for(const name of ['title','loading','paused','library','source','question','failure'])$(name).hidden=name!==s;
 $('filmUI').hidden=$('movie').hidden=s!=='movie';
 $('pause').hidden=!['playing','movie','paused'].includes(s);
 $('pause').title=(s==='paused'||(s==='movie'&&filmPaused))?'Продолжить':'Пауза';
 $('pause').setAttribute('aria-label',$('pause').title);
 $('keys').disabled=!['title','paused','playing'].includes(s);
 main.classList.toggle('playing',s==='playing');
 if(s!=='playing')hint('');
 if(s==='playing')main.focus({preventScroll:true});
 if(s==='title'){status('PARKAN  ·  1997');menu($('mainmenu'))}
 if(s==='paused'){status('ПАУЗА');menu($('options'))}
 if(s==='question')menu($('answers'));
 if(s==='library')status('ВИДЕОТЕКА  ·  54 NAV');
 if(s==='loading')status('ИНИЦИАЛИЗАЦИЯ');
 if(s==='source')status('ВЫБОР ДАННЫХ');
}
function focusChoice(n){
 if(!choices.length)return;
 choices[choice]?.classList.remove('selected');
 choice=(n+choices.length)%choices.length;
 choices[choice].classList.add('selected');
}
function menu(el){
 el.querySelectorAll('.selected').forEach(x=>x.classList.remove('selected'));
 choices=Array.from(el.querySelectorAll('button:enabled'));focusChoice(0);
}
function plate(container,row,act){
 const b=document.createElement('button');
 b.className='plate'; b.textContent=labels[row];b.style.setProperty('--row',row);
 b.onclick=act;
 b.onpointermove=()=>{if(choices.includes(b))focusChoice(choices.indexOf(b))};
 container.append(b);return b;
}
function initAudio(){
 try{
    context??=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state!=='running')context.resume().catch(()=>{});
 }catch{}
 if(!player&&sourceSet){
   const opts={canvas:$('movie'),read,context,decoder,volume:muted?0:.72};
   player=streaming()?new StreamMovies({...opts,decoder:__VIDEO__,films:filmsIndex,chunk,onError:e=>{filmError=e.message;console.warn(e.message)}}):new Movies(opts);
 }
}
function mute(){
 initAudio();muted=!muted;
 $('waves').setAttribute('d',muted?'M16 9L22 15M16 15L22 9':'M15 8Q19 12 15 16M18 5Q25 12 18 19');
 $('sound').setAttribute('aria-pressed',String(!muted));
 player?.setVolume(muted?0:.72);sound?.mute(muted);
}
function error(err){
 console.error(err); stop();$('reason').textContent=err?.message||String(err);mode('failure');status('ОШИБКА');
}
function stop(){
 serial++;release();clearInterval(progressTimer);$('loading').classList.remove('working');
 session?.abort();session=null;pendingCD=null;walking=null;allMaps=interiorReady=entering=false;loadedGroups.clear();
 worker?.terminate();worker=null;submitted=null; sound?.dispose();sound=null; player?.stop();
 flags=0;ready=playing=false; main.dataset.tick='0'; main.dataset.mode='idle';
}
function title(){
 stop();renderer?.clear();mode(sourceSet?'title':'source');
 refreshSlots();
}
function ask(text,detail,yes,no){
 release();$('ask').textContent=text;$('warning').textContent=detail;confirm={yes,no};mode('question');
}
function respond(v){
 const action=confirm;confirm=null;if(action)(v?action.yes:action.no)();
}
function settings(){
 if(!['title','paused','playing'].includes(stage))return;
 if(stage==='playing')pause();
 focusAfter=stage;mode('controls');controls.show(Boolean(flags&1));
}
function pause(){
 if(stage==='movie'){
   filmPaused=!filmPaused;player.pause(filmPaused);$('filmpause').hidden=!filmPaused;
   $('pause').title=filmPaused?'Продолжить':'Пауза';return;
 }
 if(stage==='paused'){resume();return;}
 if(stage!=='playing')return;
 restoreLook=look.locked;
 release();post('halt');sound?.pause(true);
 saveButton.disabled=!(flags&128);
 pauseLoad.disabled=!(flags&128) || !hasSlots;
 $('pauseHint').textContent=flags&128?'Esc   Продолжить    ·    F10   Управление':'Сохранение доступно в рубке';
 mode('paused');
}
function resume(){
 if(!worker||!ready)return;
 const recapture=stage==='paused'&&restoreLook;
 restoreLook=false;
 mode('playing');sound?.pause(false);post('go');
 if(pendingCD){sound?.handle(pendingCD);pendingCD=null;}
 if(flags&2)look.enter(pad.visible,recapture);
 else if(flags&512&&recapture)look.restore();
 updateStatus();
}
function updateStatus(){
 if(stage!=='playing')return;
 status(flags&512?'ТЕРМИНАЛ   ·   BACKSPACE  НАЗАД':flags&8?'ВЫБОР СЛОТА':flags&4?'БОРТОВОЕ МЕНЮ':flags&1?'СКАФАНДР   ·   P  ПАУЗА':'РУБКА   ·   F8  ИДТИ   ·   P  ПАУЗА');
}
function updateSlots(data){
 const previous=hasSlots;
 slots=data;hasSlots=Object.keys(slots).some(path=>path.endsWith('/STARSEC.DBN'));
 loadButton.disabled=!hasSlots;
 loadButton.title=hasSlots?'Загрузить сохранение':'Пока нет сохранений в этом браузере';
 if(stage==='title'&&previous!==hasSlots)menu($('mainmenu'));
 if(stage==='paused')pauseLoad.disabled=!(flags&128)||!hasSlots;
}
async function refreshSlots(){
 const token=serial;
 try{
   const data=await readSlots();
   if(token===serial)updateSlots(data);
 }catch{
   if(token===serial)hint('Хранилище браузера недоступно. Проверьте настройки сохранений.',5500);
 }
}
async function persist(token,changes){
 try{
   const result=await saveSlots(slots,changes);
   if(token!==serial)return;
   updateSlots(result.slots);
   if(result.conflict){
     hint('Слот '+result.conflict+' изменён в другой вкладке. Игра не сохранена. Выберите другой слот.',9000);
   }else hint('Игра сохранена');
 }catch{
   if(token===serial)hint('Не удалось записать сохранение в браузер',6000);
 }finally{
   // On failure the guest also gets back the last known good snapshot.
   if(token===serial)post('saved',{slots});
 }
}
plate($('mainmenu'),0,()=>start(false));
const loadButton=plate($('mainmenu'),1,()=>start(true));
plate($('mainmenu'),2,settings);
plate($('mainmenu'),3,()=>{collection(0);mode('library')});
plate($('options'),4,resume);
const saveButton=plate($('options'),5,()=>{hot(6,1);resume()});
const pauseLoad=plate($('options'),1,()=>{hot(6,0);resume()});
plate($('options'),2,settings);
plate($('options'),6,()=>ask('Вернуться в главное меню?','Несохранённый прогресс будет потерян.',title,()=>mode('paused')));
plate($('answers'),7,()=>respond(false));plate($('answers'),8,()=>respond(true));
$('pause').onclick=pause;$('sound').onclick=mute;$('keys').onclick=settings;
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{hint('Полный экран недоступен. Разверните окно браузера.')}};
$('back').onclick=title;
$('change').onclick=()=>mode('source');
$('choose').onclick=()=>$('folder').click();
$('folder').onchange=async()=>{
 try{
   $('sourceError').textContent='';
   select($('folder').files);
   $('choose').disabled=true;
   $('choose').textContent='Подготовка…';
   if(picker){
      if(__PAGES__){
         useFolder();player?.stop();player=null;
         document.documentElement.classList.add('local-files');
         decoder??=await WebAssembly.compile(await fetchBytes(__VIDEO__));
      }
      await ownTitle(read,decoder);
      sourceSet=true;
   }
   title();
 }catch(e){$('sourceError').textContent=e.message}
 finally{$('choose').disabled=false;$('choose').textContent='Выбрать папку Parkan'}
 $('folder').value='';
};
function collection(which){
 const groups=['Сюжет','Стыковка','Посадка','Взлёт'];
 const group=n=>n.startsWith('TOFF')?3:n.startsWith('LAND')?2:intro.includes(n)||n.startsWith('DEATH')||n==='FINAL'?0:1;
 const names={INTRO0:'Вступление',TEXT_1:'Хроника I',INTRO1:'Начало задания',TEXT_2:'Хроника II',INTRO2:'База «Аргус»',FINAL:'Финал',DEATH:'Гибель в космосе',DEATHW:'Гибель в вылазке',INDOOR:'Возвращение',OUTDOOR:'Выход из рубки',WANDERER:'Странник',CRUISER:'Крейсер',CARGO:'Транспорт',RSTATION:'Станция'};
 let clips=which?movies.filter(n=>group(n)===which):[...intro,'DEATH','DEATHW','FINAL'];
 $('categories').replaceChildren();$('clips').replaceChildren();
 groups.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;b.classList.toggle('current',i===which);b.onclick=()=>collection(i);$('categories').append(b)});
 clips.forEach(name=>{const b=document.createElement('button');b.textContent=names[name]||(/^(LAND|TOFF)/.test(name)?'Планета '+name.slice(-2):'Стыковка · '+name.slice(0,2));b.title=name+'.NAV';b.onclick=()=>films([name],'gallery');$('clips').append(b)});
}
$('closeLibrary').onclick=()=>mode('title');
$('filmUI').onclick=()=>player?.skip();
async function films(list,kind){
 const token=serial;initAudio();release();sound?.pause(true);
 player.onFormat=height=>{
   if(token===serial&&stage==='movie'){
     filmLayout(height===248,kind==='game');resize();
   }
 };
 filmPaused=false;player.pause(false);$('filmpause').hidden=true;
 mode('movie');$('skip').textContent=kind==='gallery'?'Назад  Esc':'Пропустить  Esc';
 let skipped=false;filmError='';
 try{
    for(const name of list){
        if(token!==serial)return;
        status('ВИДЕО   ·   '+name.replace(/\.nav$/i,'').toUpperCase());
        $('filmwait').hidden=true;
        const since=performance.now();
        const poll=setInterval(()=>{
           const current=player.active;
           $('filmwait').hidden=filmPaused||!current||performance.now()-since<300||
             (!!current.clip&&!current.buffering);
        },100);
        try{skipped=await player.play(name)}finally{clearInterval(poll);$('filmwait').hidden=true}
        if(skipped)break;
    }
    if(token!==serial)return;
    if(kind==='gallery'){mode('library');if(filmError)hint(filmError,5000);return;}
    if(kind==='story'){clipsDone=true;afterStart();return;}
    if(walking&&!interiorReady){mode('loading');await walking;}
    if(token!==serial)return;
    post('movieEnd',{skipped});
    if(flags&1 && /OUTDOOR/i.test(list[0]))enterInterior();
    else resume();
    if(filmError)hint('Не удалось показать ролик',3500);
 }catch(e){if(token===serial)error(e)}
}
function meter(v,text,detail=''){
 progress=v;$('meter').style.width=v+'%';$('phase').textContent=text;$('detail').textContent=detail;
}
function afterStart(){
 if(!clipsDone)return;
 if(!ready){mode('loading');return;}
 clearInterval(progressTimer);playing=true;resume();
}
function enterInterior(){
 entering=true;mode('loading');status('ВЫХОД ИЗ РУБКИ');
 meter(100,'Подготовка к вылазке','Построение локации…');
 $('loading').classList.add('working');
 post('go');
}
function frame(m){
 const old=flags;flags=m.flags;
 renderer.draw(m);
 // The backend has uploaded this frame and no longer needs the CPU
 // buffers of the previous one. Keep the latest in case of GPU loss.
 if(submitted){
   const buffers=[submitted.rgba,submitted.camera?.sky,submitted.camera?.depth].filter(b=>b?.byteLength);
   if(buffers.length)worker.postMessage({type:'recycle',buffers},buffers);
 }
 submitted=m;
 main.dataset.tick=m.tick;main.dataset.mode=flags&512?'terminal':flags&8?'slots':flags&4?'menu':flags&1?'walk':'flight';
 if(!playing)return;
 if(entering&&!(flags&1024)){
    entering=false;$('loading').classList.remove('working');
    mode('playing');updateStatus();sound?.pause(false);
 }
 if((old&15)!==(flags&15)){pad.set(stage==='playing',flags);resize();}
 if((old&1)!==(flags&1))release();
 else if((old^flags)&512){
    releaseInput();
    look.resetMotion();
    hint('');
 }
 if((flags&2)&&!(old&2))look.enter(pad.visible);
 if((flags&1024)&&!m.video){
   release();sound?.pause(true);mode('loading');
   const token=serial;
   if(!streaming()||interiorReady){error(Error('Не удалось открыть данные вылазки'));return;}
   interior().then(()=>{if(token===serial)enterInterior()});return;
 }
 // The classic bridge control has accepted the cabin command. Its
 // animation and subsequent film can hide most of the first download.
 if(streaming()&&(flags&256)&&!walking)interior();
 if(m.video){
    films([m.video],'game');
    if(streaming()){
       if(/(?:DOCK|CARGO|CRUISER|RSTATION|WANDERER|LAND[0-9]+)/i.test(m.video))interior(true);
       else if((flags&1)||/OUTDOOR/i.test(m.video))interior();
    }
    return;
 }
 if(m.dialog){
    const answer=yes=>{post('answer',{yes});resume()};
    sound?.pause(true);
    ask(flags&1?'Прервать вылазку?':m.dialog,flags&1?'Персонаж погибнет. Несохранённый прогресс пропадёт.':'',()=>answer(true),()=>answer(false));
    return;
 }
 if(m.fps)main.dataset.fps=String(m.fps);
 if((old^flags)&(1|4|8|512))updateStatus();
}
function staged(name,vmReady,filter){
 const token=serial;
 return stageFiles(name,worker,session.signal,(n,total)=>{
    if(token!==serial)return;
    const mb=n=>(n/1e6).toFixed(1).replace('.',',');
    meter(n/total*(name==='boot'?60:100),name==='boot'?'Загрузка рубки':'Подготовка к вылазке',mb(n)+' / '+mb(total)+' МБ');
 },vmReady,filter);
}
function interior(full=false){
 if(walking&&(!full||allMaps))return walking;
 const token=serial,prior=walking;
 allMaps=full;
 interiorReady=false;
 meter(0,'Подготовка к вылазке','Загрузка снаряжения');
 walking=(async()=>{
   if(prior)await prior;
   if(token!==serial)return;
   await staged(full?'walk':'cabin',null,key=>!loadedGroups.has(key));
   if(token!==serial)return;
   if(full===allMaps){interiorReady=true;meter(100,'Подготовка локации');}
 })().catch(e=>{if(token===serial)error(e)});
 return walking;
}
async function supplyLibrary(name){
 const token=serial;
 try{
    if(!streaming()||loadedGroups.has(name))throw Error('Не удалось подключить архив '+name);
    release();sound?.pause(true);mode('loading');
    meter(0,'Загрузка локации',name);
    await staged('walk',null,key=>key===name);
    if(token===serial)enterInterior();
 }catch(e){if(token===serial)error(e)}
}
async function start(load){
 stop();initAudio();const token=serial;
 clipsDone=load;mode('loading');meter(0,'Загрузка игры','Подготовка модулей');
 const signal=(session=new AbortController()).signal;
 sound=new GameAudio({context,read:streaming()?name=>track(name,signal):read,onError:e=>console.warn(e)});
 sound.mute(muted);sound.pause(true);
 try{
    if(!load)films(intro,'story');
    const vm=worker=new Worker(workerURL);
    let done,fail;
    const prepared=new Promise((resolve,reject)=>{done=resolve;fail=reject});
    vm.onerror=e=>{if(serial===token){fail(Error(e.message));error(Error(e.message||'Браузер не запустил игровой поток'))}};
    vm.onmessage=({data:m})=>{
        if(serial!==token)return;
        switch(m.type){
          case 'vm':done();break;
          case 'added':
            if(!m.name.endsWith('.PART'))loadedGroups.add(m.name);
            break;
          case 'library':supplyLibrary(m.name);break;
          case 'audio':
            if(m.op==='cd'&&!playing&&streaming())pendingCD=m;
            else sound?.handle(m);
            break;
          case 'progress':
            meter(61,'Создание сектора','Инициализация оригинального движка');
            progressTimer=setInterval(()=>{if(!ready)meter(Math.min(97,progress+(99-progress)*.05),'Создание сектора','Подготовка к гиперпрыжку')},300);
            break;
          case 'ready':ready=true;meter(100,'Готово');afterStart();break;
          case 'frame':frame(m);break;
          case 'save':
            persist(token,m.slots);break;
          case 'failure':fail(Error(m.error));error(Error(m.error));break;
          case 'finished':title();break;
        }
    };
    const init=async()=>{
       const wasm=__PAGES__?await fetchBytes(__CORE__,signal):decode(__CORE__);
       if(token===serial)vm.postMessage({type:'init',wasm},[wasm.buffer]);
    };
    signal.addEventListener('abort',()=>fail(signal.reason),{once:true});
    await Promise.all([display(),prepared,init(),refreshSlots(),streaming()?staged('boot',prepared):null]);
    if(token!==serial)return;
    motion();
    let i=0;
    if(!streaming())for(const name of coreNames){
        const bytes=await read(name);
        if(token!==serial)return;
        vm.postMessage({type:'file',name,bytes},[bytes.buffer]);
        meter(++i*60/coreNames.length,'Загрузка игры',name+'  ·  '+i+' / '+coreNames.length);
    }
    if(token===serial)vm.postMessage({type:'boot',seed:Date.now()>>>0,load,slots});
 }catch(e){if(serial===token)error(e);}
}
function point(ev){
 const r=main.getBoundingClientRect();
 return [Math.max(0,Math.min(639,Math.floor((ev.clientX-r.left)*640/r.width))),Math.max(0,Math.min(479,Math.floor((ev.clientY-r.top)*480/r.height)))];
}
function button(id,down){
 if(down===downButtons.has(id))return;
 down?downButtons.add(id):downButtons.delete(id);
 emit({kind:'button',id,down,x:lastMouse[0],y:lastMouse[1],terminal:!!(flags&512),virtual:look.locked});
}
function unpress(code){
 const info=held.get(code);if(!info)return;
 const [vk,scan]=info;held.delete(code);
 if([...held.values()].some(v=>v[1]===scan))return;
 if(scan===513||scan===516)button(scan===513?1:2,false);
 else emit({kind:'key',vk,scan,down:false});
}
function press(code,repeat){
 if(code==='F8'){if(!repeat)hot(1);return;}
 let pair=held.get(code);
 if(!pair){
   if(repeat)return;
   if((flags&512)&&code==='Backspace')pair=[27,1];
   else if(flags&12)pair=({Escape:[27,1],Enter:[13,28],NumpadEnter:[13,28],ArrowDown:[40,80],ArrowUp:[38,72],Tab:[9,15]})[code];
   else pair=controls.lookup(code,Boolean(flags&1));
   if(!pair)return;
   held.set(code,pair);
 }
 const [vk,scan]=pair;
 if(scan===513||scan===516)button(scan===513?1:2,true);
 else if(!repeat || scan===74 || scan===78)emit({kind:'key',vk,scan,down:true,repeat});
}
document.addEventListener('keydown',e=>{
 if(stage==='controls'||e.metaKey||e.altKey&&e.code!=='Enter')return;
 const k=e.code,esc=k==='Escape',enter=k==='Enter'||k==='NumpadEnter';
 if(k==='Enter'&&e.altKey){e.preventDefault();if(!e.repeat)$('full').click();return;}
 if(k==='F9'){
    e.preventDefault();if(!e.repeat){quality.selectedIndex=(quality.selectedIndex+1)%quality.options.length;quality.onchange()}return;
 }
 if(e.target===quality){if(esc)quality.blur();return;}
 if(k==='F10'){e.preventDefault();if(!e.repeat)settings();return;}
 if(stage==='playing'){
    if(esc && look.locked){e.preventDefault();if(!e.repeat)pause();return;}
    if(k==='F5'&&e.ctrlKey)return;
    if(k==='F12'||k==='Pause'||k==='Backquote'||k==='KeyP'&&!controls.lookup(k,!!(flags&1))){
        e.preventDefault();if(!e.repeat)pause();return;
    }
    if(e.ctrlKey&&k!=='ControlLeft'&&k!=='ControlRight'&&['KeyR','KeyW','KeyT'].includes(k))e.preventDefault();
    e.preventDefault();press(k,e.repeat);return;
 }
 if(e.repeat)return;
 if(stage==='movie'){
    if(k==='KeyF')$('movieFit').click();
    else if(k==='KeyP'||k==='F12'||(filmPaused&&k==='Space'))pause();
    else if(esc||enter||k==='Space')player.skip();
    else if(k==='KeyM')mute();
    e.preventDefault();return;
 }
 if(stage==='library'){if(esc){mode('title');e.preventDefault();}return;}
 if(stage==='failure'){if(esc||enter){title()}return;}
 if(stage==='loading'){if(esc&&!playing&&worker)title();return;}
 if(stage==='source')return;
 if(k==='KeyM'){mute();return;}
 if(esc){
   e.preventDefault();
   if(stage==='paused')resume();
   else if(stage==='question')respond(false);
   return;
 }
 if(stage==='paused'&&(k==='F12'||k==='KeyP'||k==='Backquote')){resume();return;}
 if(['ArrowDown','ArrowUp','Tab'].includes(k)){
   e.preventDefault();focusChoice(choice+(k==='ArrowUp'||e.shiftKey?-1:1));return;
 }
 if(enter||k==='Space'){e.preventDefault();choices[choice]?.click();}
});
document.addEventListener('keyup',e=>{if(held.has(e.code)){e.preventDefault();unpress(e.code)}});
main.addEventListener('pointerdown',e=>{
 if(stage!=='playing')return;
 main.focus({preventScroll:true});
 if(!look.locked)lastMouse=point(e);
 // Avoid cancelling the compatibility mousemove stream while firing.
 if((flags&2)&&look.begin(e)){e.preventDefault();initAudio();return;}
 if(!(flags&2)&&!look.locked)e.preventDefault();
 initAudio();
 if(e.button===0||e.button===2)button(e.button===0?1:2,true);
});
document.addEventListener('pointerup',e=>{
 if(stage!=='playing'||((flags&2)&&e.pointerType!=='mouse'))return;
 if(e.button===0||e.button===2)button(e.button===0?1:2,false);
});
main.addEventListener('pointermove',e=>{
 if(stage!=='playing'||(flags&2)||look.locked)return;
 lastMouse=point(e);
 emit({kind:'pointer',relative:false,x:lastMouse[0],y:lastMouse[1]});
});
$('screen').oncontextmenu=e=>{e.preventDefault();if(stage==='question')respond(false);};
window.addEventListener('blur',()=>{if(stage==='playing')pause();});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&(stage==='playing'||(stage==='movie'&&!filmPaused)))pause();
});
window.addEventListener('pagehide',stop);
document.addEventListener('pointerdown',()=>{if(context?.state==='suspended')context.resume().catch(()=>{});},{capture:true});
updateSlots({});refreshSlots();
window.addEventListener('focus',()=>{if(stage==='title')refreshSlots()});
if(__PAGES__){
 mode('loading');meter(10,'PARKAN','Подготовка главного меню');
 addEventListener('hashchange',()=>location.reload());
 openGame().then(ok=>{sourceSet=ok;mode(ok?'title':'source')}).catch(err=>{
    $('sourceError').textContent=err.message;mode('source');
 });
}else mode(picker?'source':'title');
