import {createLook} from './look.js';
import {createRenderer} from './gpu/index.js';
import {openGame,online,outdated,fetchBytes,chunk,share,track,trackLink,stageFiles,stages,level,packsFor,filmsIndex,useFolder} from './pages.js';
import {StreamMovies} from './media/stream.js';
import {Pad} from './pad.js';
import {Gamepads} from './gamepad.js';
import {ownTitle} from './owner.js';
import {read,select,part,decode,names,movies} from './files.js';
import {readSlots,saveSlots,snapshot} from './saves.js';
import {Movies} from './media/player.js';
import {GameAudio} from './sound/player.js';
import {Controls} from './controls.js';
const $=id=>document.getElementById(id);
const main=$('view'),quality=$('quality');
let submitted=null,renderer,screenReady,session,walking,interiorReady=false,pendingCD,filmError='',entering=false;
let lastMiss='',repeats=0,scenery=[];
// Sounds of a game that is being prepared behind the main menu.
let early=null,made,campaign,takeoff='',emulate=false;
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
const scriptURL=text=>URL.createObjectURL(new Blob([text],{type:'text/javascript'}));
// The published worker script arrives like the data, with retries.
const workerURL=scriptURL(__PAGES__?'onmessage=({data:m})=>{m.script&&importScripts(m.script)}':decode(__WORKER__));
const labels=['Новая игра','Загрузить игру','Управление','Видеотека','Продолжить','Сохранить игру','В главное меню','Назад','Выйти','Пропустить'];
let stage='title',worker=null,flags=0,serial=0,ready=false,clipsDone=false,playing=false,hasSlots=false,blocked=false;
let sound,context,player,muted=false,filmPaused=false,confirm=null,focusAfter='title';
let choice=0,choices=[],hintTimer=0,progressTimer=0,progress=0,since=0;
let slots={},auto,lastMouse=[320,212],restoreLook=false;
const held=new Map(), downButtons=new Set();
const send=(vk,scan,down,repeat)=>{
 if(!vk){if(down)hot(1);}
 // In a terminal these buttons click where its own cursor stands.
 else if(scan===513||scan===516)button(scan===513?1:2,down,true);
 else emit({kind:'key',vk,scan,down,repeat});
};
const pad=new Pad(send,()=>pause());
const gamepads=new Gamepads({
 view:()=>stage!=='playing'?-1:flags&12?2:flags&512?3:flags&1,send,hint,
 move(x,y){
    if(flags&(2|512))hint('');
    if(flags&512)emit({kind:'terminal',x,y});
    else if(flags&2)emit({kind:'pointer',relative:true,x,y});
    else if(!(flags&1)){
       lastMouse=[Math.max(0,Math.min(639,lastMouse[0]+x)),Math.max(0,Math.min(479,lastMouse[1]+y))];
       emit({kind:'pointer',relative:false,x:lastMouse[0],y:lastMouse[1]});
    }
 }
});
const controls=new Controls($('controls'),()=>focusAfter==='playing'?resume():mode(focusAfter));
function resize(){
 // A phone may report a wider window while the page is still unscaled.
 const width=Math.min(innerWidth,document.documentElement.clientWidth||innerWidth);
 const wide=width>innerHeight,edge=pad.visible?parseFloat(getComputedStyle(pad.root).paddingLeft)+8:0;
 // Beside the game, fit the keys between its edge and the screen cutout.
 const least=Math.max(37,Math.min(48,width*.045));
 const x=width-(pad.visible&&wide?2*(edge+3*least):0),y=innerHeight-(pad.visible&&!wide?pad.root.offsetHeight+46:0);
 const scale=Math.min(x/640,y/($('shell').classList.contains('cinema')?282:514));
 $('shell').style.top=(y/2)+'px';
 $('shell').style.setProperty('--scale',String(scale));
 if(pad.visible)pad.root.style.setProperty('--key',(wide?Math.min(48,((width-640*scale)/2-edge)/3):48)+'px');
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
 pad.clear();gamepads.clear();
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
 stage=s;since=performance.now();pad.set(s==='playing',flags);resize();keepAwake();
 for(const name of ['title','loading','paused','library','source','question','failure'])$(name).hidden=name!==s;
 $('filmUI').hidden=$('movie').hidden=s!=='movie';
 $('pause').hidden=!['playing','movie','paused'].includes(s);
 $('pause').title=(s==='paused'||(s==='movie'&&filmPaused))?'Продолжить':'Пауза';
 $('pause').setAttribute('aria-label',$('pause').title);
 $('keys').disabled=!['title','paused','playing'].includes(s);
 main.classList.toggle('playing',s==='playing');
 if(s!=='playing')hint('');
 if(s==='playing')main.focus({preventScroll:true});
 if(s==='title'){status('PARKAN  ·  1997');menu($('mainmenu'));if(blocked)warn();setTimeout(prepare,300)}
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
// The player exists before a click unlocks its sound.
function cinema(){
 if(player||!sourceSet)return;
 const opts={canvas:$('movie'),read,context,decoder,volume:muted?0:.72};
 player=streaming()?new StreamMovies({...opts,decoder:()=>fetchBytes(__VIDEO__,undefined,()=>{}),films:filmsIndex,chunk,share,onError:e=>{filmError=e.message;console.warn(e.message)}}):new Movies(opts);
}
// Fetch the opening of the movie that comes next, so that it starts at once.
function expect(name){
 if(streaming())player?.expect(name);
}
// The same for a movie that may come. Not worth it if traffic is dear.
function guess(...names){
 if(!navigator.connection?.saveData)names.forEach(expect);
}
function initAudio(){
 try{
    // Otherwise the silent switch of an iPhone mutes effects and films.
    if(!context&&navigator.audioSession)navigator.audioSession.type='playback';
    context??=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state!=='running')context.resume().catch(()=>{});
 }catch{}
 cinema();player?.attach(context);
}
function mute(){
 initAudio();muted=!muted;
 $('waves').setAttribute('d',muted?'M16 9L22 15M16 15L22 9':'M15 8Q19 12 15 16M18 5Q25 12 18 19');
 $('sound').setAttribute('aria-pressed',String(!muted));
 player?.setVolume(muted?0:.72);sound?.mute(muted);
}
function error(err){
 console.error(err); stop();$('reason').textContent=err?.message||String(err);mode('failure');status('ОШИБКА');
 const token=serial;
 if(streaming())outdated().then(yes=>{
   if(!yes||token!==serial)return;
   $('reason').textContent='Вышла новая версия игры. Обновите страницу. Сохранения останутся в браузере.';
   $('back').textContent='Обновить страницу';$('back').onclick=()=>location.reload();
 });
}
function discard(){
 clearInterval(progressTimer);
 session?.abort();session=null;worker?.terminate();worker=early=null;
}
function stop(){
 serial++;release();$('loading').classList.remove('working');
 discard();pendingCD=null;walking=null;interiorReady=entering=false;lastMiss=takeoff='';
 submitted=lost=asking=null; sound?.dispose();sound=null; player?.stop();
 flags=0;ready=playing=false; main.dataset.tick='0'; main.dataset.mode='idle';
}
function title(){
 stop();renderer?.clear();mode(sourceSet?'title':'source');
 refreshSlots();
}
function ask(text,detail,yes,no){
 release();$('ask').textContent=text;$('warning').textContent=detail;confirm={yes,no};mode('question');
}
function quit(back){ask('Вернуться в главное меню?','Несохранённый прогресс будет потерян.',title,back)}
// The same during a loading. What follows the loading waits for the answer.
let asking=null;
function quitLoading(){
 let answered;
 asking=new Promise(done=>{answered=done});
 quit(()=>{asking=null;mode('loading');answered()});
}
function respond(v){
 const action=confirm;confirm=null;if(action)(v?action.yes:action.no)();
}
function settings(){
 if(!['title','paused','playing'].includes(stage))return;
 // The original Esc menu is still open in the suspended game.
 const fromCockpitMenu=stage==='playing'&&Boolean(flags&4);
 if(stage==='playing')pause();
 focusAfter=fromCockpitMenu?'playing':stage;
 mode('controls');controls.show(Boolean(flags&1));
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
const warn=()=>hint('Хранилище браузера недоступно. Проверьте настройки сохранений.',9000);
async function refreshSlots(){
 const token=serial;
 try{
   const [data,last]=await Promise.all([readSlots(),snapshot()]);
   if(token!==serial)return;
   updateSlots(data);updateAuto(last);blocked=false;
 }catch{
   blocked=true;
   if(token===serial&&stage==='title')warn();
 }
}
async function persist(token,changes){
 try{
   const saved=saveSlots(slots,changes).then(r=>{if(token===serial)updateSlots(r.slots);return r;});
   // The game waits for the answer. Storage that never gives one must not stop it.
   const result=await Promise.race([saved,new Promise((_,fail)=>setTimeout(fail,10000))]);
   if(token!==serial)return;
   if(result.conflict){
     hint('Слот '+result.conflict+' изменён в другой вкладке. Игра не сохранена. Выберите другой слот.',9000);
   }else{
     hint('Игра сохранена');
     // Otherwise the browser may evict the slots when it needs space.
     navigator.storage?.persist?.().catch(()=>{});
   }
 }catch{
   if(token===serial)hint('Не удалось записать сохранение в браузер',6000);
 }finally{
   // On failure the guest also gets back the last known good snapshot.
   if(token===serial)post('saved',{slots});
 }
}
function updateAuto(data){
 auto=data;
 if(continueButton.disabled!==!auto){
   continueButton.hidden=continueButton.disabled=!auto;
   if(stage==='title')menu($('mainmenu'));
 }
 if(auto)continueButton.title='Автосохранение · '+new Date(auto.time).toLocaleString('ru',{dateStyle:'short',timeStyle:'short'});
}
const continueButton=plate($('mainmenu'),4,()=>start(2));
continueButton.hidden=continueButton.disabled=true;
plate($('mainmenu'),0,()=>start(false));
const loadButton=plate($('mainmenu'),1,()=>start(true));
plate($('mainmenu'),2,settings);
plate($('mainmenu'),3,()=>{collection(0);mode('library')});
plate($('options'),4,resume);
const saveButton=plate($('options'),5,()=>{hot(6,1);resume()});
const pauseLoad=plate($('options'),1,()=>{hot(6,0);resume()});
plate($('options'),2,settings);
plate($('options'),6,()=>quit(()=>mode('paused')));
plate($('answers'),7,()=>respond(false));plate($('answers'),8,()=>respond(true));
const cockpitKeys=plate($('screen'),2,settings);
cockpitKeys.id='cockpitKeys';
cockpitKeys.title='Управление (F10)';
cockpitKeys.onpointerenter=()=>emit({kind:'cockpitKeys'});
$('pause').onclick=pause;$('sound').onclick=mute;$('keys').onclick=settings;
async function fullscreen(){
 const page=document.documentElement;
 // Safari before 16.4 has only the prefixed name. An iPhone has neither.
 await (page.requestFullscreen??page.webkitRequestFullscreen).call(page);
 if(pad.media.matches)await screen.orientation?.lock?.('landscape').catch(()=>{});
 // Chromium can hand these keys to a fullscreen page. A long Esc still leaves it.
 navigator.keyboard?.lock?.(['Escape','KeyW','KeyN','KeyT']).catch(()=>{});
}
$('full').onclick=async()=>{
 try{
    if(document.fullscreenElement??document.webkitFullscreenElement)await (document.exitFullscreen??document.webkitExitFullscreen).call(document);
    else await fullscreen();
 }catch{hint(/iPhone|iPod/.test(navigator.userAgent)?'Чтобы играть без панелей, добавьте сайт на экран «Домой»':'Полный экран недоступен. Разверните окно браузера.',5000)}
};
// A phone or a gamepad gives no input that keeps the display on. The browser
// itself drops the lock of a hidden page.
let awake=null;
function keepAwake(){
 if(!document.hidden&&['playing','movie','loading'].includes(stage))awake??=navigator.wakeLock?.request('screen').catch(()=>null);
 else{awake?.then(lock=>lock?.release());awake=null;}
}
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
    for(const [i,name] of list.entries()){
        if(token!==serial)return;
        status('ВИДЕО   ·   '+name.replace(/\.nav$/i,'').toUpperCase());
        $('filmwait').hidden=true;
        const since=performance.now();
        const poll=setInterval(()=>{
           const current=player.active;
           $('filmwait').hidden=filmPaused||!current||performance.now()-since<300||
             (!!current.clip&&!current.buffering);
        },100);
        const shown=player.play(name);
        if(list[i+1])expect(list[i+1]);
        try{skipped=await shown}finally{clearInterval(poll);$('filmwait').hidden=true}
        if(skipped)break;
    }
    if(token!==serial)return;
    if(kind==='gallery'){mode('library');if(filmError)hint(filmError,5000);return;}
    if(kind==='story'){clipsDone=true;afterStart();return;}
    if(walking&&!interiorReady){mode('loading');await walking.done;await asking;}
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
 playing=true;resume();
 // The first jump ends in front of a planet after 2.5 s.
 const token=serial;
 if(streaming())spare([...scenery,...modules(),...stages.voice,...stages.cabin,...stages.flight,...stages.ambient]).then(()=>{if(token===serial)guess('DEATH')});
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
 main.dataset.tick=m.tick;main.dataset.cpu=m.translated?'translated':'emulator';main.dataset.mode=flags&512?'terminal':flags&8?'slots':flags&4?'menu':flags&1?'walk':'flight';
 if(!playing)return;
 if((old|flags)&4)cockpitKeys.classList.toggle('selected',m.cockpitKeys);
 if(entering&&!(flags&1024)){
    entering=false;$('loading').classList.remove('working');
    if(asking){post('halt');asking.then(resume);}
    else{mode('playing');updateStatus();sound?.pause(false);}
    guess('INDOOR','DEATHW');
 }
 if((old^flags)&(15|512)){pad.set(stage==='playing',flags);resize();}
 if(flags&256&~old)expect('OUTDOOR');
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
   interior().then(()=>asking).then(()=>{if(token===serial)enterInterior()});return;
 }
 // The classic bridge control has accepted the cabin command. Its
 // animation and subsequent film can hide most of the first download.
 if(streaming()&&(flags&256)&&!walking)interior();
 if(m.video){
    films([m.video],'game');
    // Docking and landing end with the way out, a return with the take-off.
    const land=/LAND(\d+)/i.exec(m.video);
    if(land)takeoff='TOFF'+land[1];
    if(/INDOOR/i.test(m.video)){if(takeoff)guess(takeoff);takeoff='';}
    else if(/DOCK|CARGO|CRUISER|RSTATION|WANDERER|LAND/i.test(m.video))expect('OUTDOOR');
    if(streaming()){
       if(/(?:DOCK|CARGO|CRUISER|RSTATION|WANDERER|LAND[0-9]+)/i.test(m.video))interior(m.level);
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
 // Loading or a film can end while the player is looking at another tab.
 if(document.hidden&&stage==='playing')pause();
}
// Downloads resume by themselves and the worker keeps the campaign meanwhile.
// Ask only when the player sees a loading screen and no data for 7 seconds.
let moved=0,limit=0,lost=null;
const wait=()=>mode('loading');
function pulse(){
 moved=performance.now();limit=7000;
 if(!lost)return;
 meter(...lost);lost=null;
 if(stage==='question'&&confirm?.no===wait)respond(false);
}
function patient(job){
 const token=serial;
 const alive=()=>{if(token===serial)pulse()};
 const watch=setInterval(()=>{
    if(token!==serial||stage!=='loading'||performance.now()-Math.max(moved,since)<limit)return;
    limit+=20000;
    lost??=[progress,$('phase').textContent,$('detail').textContent];
    meter(progress,'Нет связи','Загрузка продолжится сама');
    ask('Нет связи с сайтом игры','Загрузка продолжится сама, когда связь вернётся.'+(playing?' При выходе несохранённый прогресс будет потерян.':''),title,wait);
 },500);
 alive();
 return job(alive).finally(()=>clearInterval(watch));
}
function staged(list,text,ready,share=100){
 const token=serial;
 return patient(alive=>stageFiles(list,worker,session.signal,{ready,alive,progress:(n,total)=>{
    if(token!==serial)return;
    const mb=n=>(n/1e6).toFixed(1).replace('.',',');
    meter(n/total*share,text,mb(n)+' / '+mb(total)+' МБ');
 }}));
}
// Fetch what the next minutes can need while the player is busy. Anything
// that is still missing is loaded ahead of this when the game asks for it.
async function spare(list){
 if(!streaming())return;
 // Every campaign needs these, so they are worth the traffic.
 if(navigator.connection?.saveData)list=[...modules(),...stages.voice];
 await stageFiles(list,worker,session.signal,{alive:pulse,spare:true}).catch(()=>{});
}
// The translated game modules, unless they have failed in this tab.
const modules=()=>emulate?[]:[stages.code];
// Load the equipment and the first zone of a level. The other zones follow
// while the approach film is running and the player is in the airlock.
function interior(name){
 if(walking&&(name===undefined||walking.name===name))return walking.done;
 const token=serial,[first,rest]=level(name),place={name};
 interiorReady=false;
 meter(0,'Подготовка к вылазке','Загрузка снаряжения');
 walking=place;
 return place.done=staged([...stages.cabin,...first],'Подготовка к вылазке').then(()=>{
   if(token!==serial||walking!==place)return;
   interiorReady=true;meter(100,'Подготовка локации');
   // Every place starts one of the five ambient sounds at random.
   spare([...stages.ambient,...rest,...stages.later]);
 }).catch(e=>{if(token===serial)error(e)});
}
// The worker is suspended inside a call that needs a library record.
async function supplyLibrary(request){
 const token=serial,[name,...range]=request.split(' ');
 if(request!==lastMiss){lastMiss=request;repeats=0;}
 const hidden=entering||!playing;
 let shown=false;
 // Most packs arrive before the player could notice a stop.
 const wait=setTimeout(()=>{
    if(token!==serial||hidden||stage!=='playing')return;
    shown=true;release();sound?.pause(true);meter(0,'Загрузка данных');mode('loading');
 },250);
 try{
    const packs=streaming()?packsFor(name,...range.map(Number)):[];
    if(!packs.length||repeats>4)throw Error('Не удалось подключить архив '+name);
    await staged(packs,playing?'Загрузка данных':'Загрузка рубки',null,playing?100:progress);
    await asking;
    if(token!==serial)return;
    // Every pause during the download repeats the request. Count only the
    // records that are still missing after their packs have arrived.
    repeats++;
    // After a pause the player continues the game himself.
    if(shown)resume();
    else if(hidden||stage==='playing')post('go');
 }catch(e){if(token===serial)broken(e)}
 finally{clearTimeout(wait)}
}
// Most of the wait is spent on the download and on creating the sector. Do
// both while the player looks at the menu. A failure here stays silent, the
// menu command then starts from the beginning.
function prepare(){
 if(stage!=='title'||worker||document.hidden||!streaming())return;
 const net=navigator.connection;
 if(net?.saveData||net?.type==='cellular'||/2g|3g/.test(net?.effectiveType)||navigator.deviceMemory<4)return;
 early=[];launch();
}
document.addEventListener('visibilitychange',prepare);
function broken(e){
 if(early)discard();else error(e);
}
async function start(load){
 if(!early)stop();
 const token=serial,events=early??[];
 early=null;initAudio();
 // Browser bars take too much of a phone. On a tablet there is room for them,
 // and a swipe that looks around could leave fullscreen.
 if(pad.media.matches&&Math.min(screen.width,screen.height)<600&&!document.fullscreenElement)fullscreen().catch(()=>{});
 clipsDone=!!load;mode('loading');
 if(!worker)meter(0,'Загрузка игры','Подготовка модулей');
 const {signal}=session??=new AbortController();
 sound=new GameAudio({context,...(streaming()?{read:name=>track(name,signal),link:trackLink}:{read}),onError:e=>console.warn(e)});
 sound.mute(muted);sound.pause(true);
 events.forEach(receive);
 // The film goes first, so that its opening does not share a slow link.
 if(!load)films(intro,'story');
 if(!worker)launch();
 // Some private windows never answer, the game can start without the slots.
 await Promise.all([made,Promise.race([refreshSlots(),new Promise(done=>setTimeout(done,3000))])]);
 if(token!==serial)return;
 // The site data can be cleared while the menu is open.
 if(load===2&&!auto){title();hint('Автосохранение не найдено',5000);return;}
 campaign={run:Math.random(),after:load===2?auto.time:0};
 post('open',{load,slots:{...slots,...load===2?auto.files:{}}});
}
// Create the worker, load the cabin and build the sector. The worker then
// waits for the menu choice.
function launch(){
 const {signal}=session??=new AbortController();
 let vm=null;
 made=(async()=>{
    vm=worker=new Worker(workerURL);
    let done,fail,coded;
    const began=performance.now(),taken=new Promise(resolve=>{coded=resolve});
    const prepared=new Promise((resolve,reject)=>{done=resolve;fail=reject});
    vm.onerror=e=>{if(worker===vm){fail(Error(e.message));broken(Error(e.message||'Браузер не запустил игровой поток'))}};
    vm.onmessage=({data:m})=>{
        if(worker!==vm)return;
        if(m.type==='vm')done();
        else if(m.type==='code')coded();
        else if(m.type==='failure'){emulate||=m.translated;fail(Error(m.error));broken(Error(m.error));}
        else receive(m);
    };
    const init=async()=>{
       const [wasm,script]=__PAGES__?await patient(alive=>Promise.all([__CORE__,__WORKER__].map(url=>fetchBytes(url,signal,alive)))):[decode(__CORE__)];
       if(worker!==vm)return;
       if(script){
          const url=scriptURL(script),drop=()=>URL.revokeObjectURL(url);
          prepared.then(drop,drop);
          vm.postMessage({script:url});
       }
       vm.postMessage({type:'init',wasm},[wasm.buffer]);
    };
    signal.addEventListener('abort',()=>fail(signal.reason),{once:true});
    await Promise.all([display(),prepared,init(),streaming()?staged(stages.boot,'Загрузка рубки',prepared,60):null]);
    if(worker!==vm)return;
    motion();
    let i=0;
    if(!streaming())for(const name of coreNames){
        const bytes=await read(name);
        if(worker!==vm)return;
        vm.postMessage({type:'file',name,bytes},[bytes.buffer]);
        meter(++i*60/coreNames.length,'Загрузка игры',name+'  ·  '+i+' / '+coreNames.length);
    }
    // The translated modules create the sector 0.8 s sooner than the emulator
    // and are a sixth of the size of the cabin. Wait for them only on a link
    // that is fast enough. Otherwise they follow the first planets and take
    // over between two steps.
    if(!emulate&&(streaming()?performance.now()-began<4800:!picker)){
        if(streaming())stageFiles([stages.code],vm,signal,{alive:pulse,spare:true});
        else part('aot').then(bytes=>vm.postMessage({type:'code',bytes},[bytes.buffer])).catch(e=>{console.warn(e);coded()});
        await Promise.race([taken,new Promise(go=>setTimeout(go,1000))]);
        if(worker!==vm)return;
    }
    vm.postMessage({type:'boot',seed:Date.now()>>>0});
    if(early){cinema();expect(intro[0]);}
 })().catch(e=>{if(worker===vm)broken(e)});
}
function receive(m){
 switch(m.type){
   case 'library':supplyLibrary(m.name);break;
   case 'audio':
     if(early)early.push(m);
     else if(m.op==='cd'&&!playing&&streaming())pendingCD=m;
     else sound?.handle(m);
     break;
   case 'progress':
     meter(61,'Создание сектора','Инициализация оригинального движка');
     progressTimer=setInterval(()=>meter(Math.min(97,progress+(99-progress)*.05),'Создание сектора','Подготовка к гиперпрыжку'),300);
     break;
   case 'made':case 'ready':
     clearInterval(progressTimer);meter(100,'Готово');
     if(streaming())scenery=m.scenery.map(n=>stages.scenery+n);
     if(m.type==='made'){spare([...scenery,...modules()]);break;}
     ready=true;afterStart();break;
   case 'near':guess(m.name);break;
   case 'frame':
     if(!early){frame(m);break;}
     // The first picture also builds the shaders.
     renderer.draw(m);renderer.clear();break;
   case 'save':persist(serial,m.slots);break;
   case 'autosave':snapshot({...campaign,files:m.files,firm:m.firm}).catch(e=>console.warn(e));break;
   case 'cockpitKeys':if(stage==='playing'&&(flags&4))settings();break;
   case 'finished':title();break;
 }
}
function point(ev){
 const r=main.getBoundingClientRect();
 return [Math.max(0,Math.min(639,Math.floor((ev.clientX-r.left)*640/r.width))),Math.max(0,Math.min(479,Math.floor((ev.clientY-r.top)*480/r.height)))];
}
function button(id,down,virtual=look.locked){
 if(down===downButtons.has(id))return;
 down?downButtons.add(id):downButtons.delete(id);
 emit({kind:'button',id,down,x:lastMouse[0],y:lastMouse[1],terminal:!!(flags&512),virtual});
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
 if(e.metaKey||e.altKey&&e.code!=='Enter')return;
 const k=e.code,esc=k==='Escape',enter=k==='Enter'||k==='NumpadEnter';
 if(stage==='controls'){
    // Keys that reach the page were pressed after a click outside the panel.
    if(e.altKey||e.target===quality)return;
    e.preventDefault();$('controls').focus({preventScroll:true});
    if(!e.repeat)controls.key(k);
    return;
 }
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
 if(stage==='failure'){if(esc||enter)$('back').click();return;}
 if(stage==='loading'){
    // Not at once: a second Esc after a film may still be on its way.
    if(esc&&worker&&!playing)title();
    else if(esc&&worker&&performance.now()-since>2000)quitLoading();
    return;
 }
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
// Ctrl+W cannot be cancelled by a page, and Ctrl and W are both game keys.
window.addEventListener('beforeunload',e=>{if(playing&&worker){e.preventDefault();e.returnValue=true;}});
document.addEventListener('wheel',e=>{if(stage==='playing')e.preventDefault()},{passive:false});
$('screen').oncontextmenu=e=>{e.preventDefault();if(stage==='question')respond(false);};
window.addEventListener('blur',()=>{if(stage==='playing')pause();});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&(stage==='playing'||(stage==='movie'&&!filmPaused)))pause();
 keepAwake();
});
window.addEventListener('pagehide',stop);
// iOS reports a call or Siri as "interrupted", and touch only counts as a
// user action when the finger is lifted.
for(const type of ['pointerdown','pointerup','keydown'])document.addEventListener(type,()=>{
 if(context&&!['running','closed'].includes(context.state))context.resume().catch(()=>{});
},{capture:true});
updateSlots({});refreshSlots();
window.addEventListener('focus',()=>{if(stage==='title')refreshSlots()});
if(globalThis.unsupported);
else if(__PAGES__){
 mode('loading');meter(10,'PARKAN','Подготовка главного меню');
 addEventListener('hashchange',()=>location.reload());
 openGame().then(ok=>{sourceSet=ok;mode(ok?'title':'source')}).catch(err=>{
    $('sourceError').textContent=err.message;mode('source');
 });
}else mode(picker?'source':'title');
