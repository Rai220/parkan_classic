// Run against a locally staged site in a disposable Playwright profile.
// Optional PREVIOUS_WEB specifies the previous version under the same origin.
import assert from 'node:assert/strict';
import {chromium,webkit,firefox} from 'playwright-core';
import {silentPage} from './silent.mjs';

const url=process.env.URL_WEB;
assert(url,'Set URL_WEB to the staged site');
const kind=process.argv[2]||'chromium';
const driver={chromium,webkit,firefox}[kind];
const browser=await driver.launch({
    headless:true, executablePath:process.env.BROWSER_BIN,
    args:kind==='chromium'?['--mute-audio']:[]
});
const context=await browser.newContext({viewport:{width:1160,height:790}});
const errors=[];
async function tab(site=url){
    const p=await context.newPage();
    await silentPage(p);
    p.setDefaultTimeout(45000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(site);
    await p.locator('#mainmenu').waitFor({state:'visible'});
    return p;
}
async function start(p){
    await p.bringToFront();
    await p.locator('#mainmenu').getByText('Новая игра').click();
    await p.locator('#movie').waitFor({state:'visible'});
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>+document.querySelector('#view').dataset.tick>=74);
}
async function snapshot(p){
    return p.evaluate(async()=>{
        const files=await new Promise((resolve,reject)=>{
            const request=indexedDB.open('ParkanClassic-Web',1);
            request.onsuccess=()=>{
                const db=request.result;
                const r=db.transaction('saves').objectStore('saves').get('campaign');
                r.onsuccess=()=>resolve(r.result||{});
                r.onerror=()=>reject(r.error);
                db.close();
            };
            request.onerror=()=>reject(request.error);
        });
        const hashes={};
        for(const [name,data] of Object.entries(files)){
            hashes[name]=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)));
        }
        return hashes;
    });
}
const mode=(p,m)=>p.waitForFunction(m=>document.querySelector('#view').dataset.mode===m,m);
async function clickSlot(p,n){
    const box=await p.locator('#view').boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height*(120+17*n)/480;
    await p.mouse.move(x,y);
    await p.waitForTimeout(180);
    await p.mouse.click(x,y);
}
async function save(p,n,expected='Игра сохранена'){
    await p.bringToFront();
    if(!await p.locator('#paused').isVisible())await p.keyboard.press('p');
    await p.locator('#options .plate').nth(1).click();
    await mode(p,'slots');
    await clickSlot(p,n);
    await p.waitForFunction(()=>!document.querySelector('#hint').hidden ||
        !document.querySelector('#question').hidden);
    if(await p.locator('#question').isVisible())await p.keyboard.press('Enter');
    await p.waitForFunction(()=>!document.querySelector('#hint').hidden);
    const hint=await p.locator('#hint').textContent();
    console.log('slot',n,hint);
    assert(hint.includes(expected),hint);
    await mode(p,'flight');
    return snapshot(p);
}
const slot=(record,n)=>Object.fromEntries(Object.entries(record).filter(([k])=>k.startsWith('GAME'+n+'.SAV/')));
function present(record,n){
    for(const key of ['STARSEC.DBN','GAMENAME.DBN'])
        assert.ok(record['GAME'+n+'.SAV/'+key], 'Missing '+n+'/'+key);
}
try{
    if(process.env.PREVIOUS_WEB){
        const old=await tab(process.env.PREVIOUS_WEB);
        await start(old);
        const original=await save(old,0);
        present(original,0);
        await old.close();
        const upgraded=await tab();
        await upgraded.locator('#mainmenu').getByText('Загрузить игру').click();
        await mode(upgraded,'slots');
        await clickSlot(upgraded,0);
        await mode(upgraded,'flight');
        assert.deepEqual(await snapshot(upgraded),original);
        await upgraded.close();
        console.log('Previous save loaded without changes');
    }
    const a=await tab(),b=await tab();
    await start(a);
    await start(b);
    const first=process.env.PREVIOUS_WEB?1:0;
    const one=await save(a,first);
    present(one,first);
    // B still displays the old list. It must reject this occupied slot,
    // refresh the running game and allow a retry without reloading.
    const refused=await save(b,first,'изменён в другой вкладке');
    assert.deepEqual(refused,one);
    // Abort a real transaction after the put was queued. No success hint
    // or phantom slot should survive, and the running game must unfreeze.
    await b.evaluate(()=>{
        const put=IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put=function(...args){
            IDBObjectStore.prototype.put=put;
            const req=put.apply(this,args);
            this.transaction.abort();
            return req;
        };
    });
    const aborted=await save(b,first+1,'Не удалось записать');
    assert.deepEqual(aborted,one);
    const two=await save(b,first+1);
    present(two,first+1);
    assert.deepEqual(slot(two,first),slot(one,first));
    // A does not know about B's new slot. Its own overwrite must keep it.
    const three=await save(a,first);
    assert.notDeepEqual(slot(three,first),slot(one,first));
    assert.deepEqual(slot(three,first+1),slot(two,first+1));
    if(first)assert.deepEqual(slot(three,0),slot(one,0));
    await a.reload();
    await a.locator('#mainmenu').getByText('Загрузить игру').click();
    await mode(a,'slots');
    await clickSlot(a,first+1);
    await mode(a,'flight');
    assert.deepEqual(await snapshot(a),three);
    assert.deepEqual(errors,[]);
    console.log('PASS: concurrent saves, conflict, abort, retry, merge and reload');
}finally{await browser.close()}
