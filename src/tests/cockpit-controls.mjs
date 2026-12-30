// Exercise the browser overlay and the original menu together. Use a fresh
// profile so a test binding can never replace a player's control settings.
import assert from 'node:assert/strict';
import {chromium,webkit,firefox} from 'playwright-core';
import {silentPage} from './silent.mjs';

const kind=process.argv[2]||'chromium';
const touch=process.argv.includes('--touch');
const site=process.env.URL_WEB;
assert(site,'Set URL_WEB to the staged site');
const b=await ({chromium,webkit,firefox})[kind].launch({
    headless:true, executablePath:process.env.BROWSER_BIN,
    args:kind==='chromium'?['--mute-audio']:[]
});
const p=await b.newPage(touch?
    {viewport:{width:844,height:390},isMobile:true,hasTouch:true}:
    {viewport:{width:1160,height:790}});
await silentPage(p);
p.setDefaultTimeout(20000);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
const key=k=>p.keyboard.press(k);
const activate=locator=>touch?locator.tap():locator.click();
const panel=p.locator('#controls'),row=p.locator('#cockpitKeys');
const flight=()=>p.locator('#view.playing[data-mode="flight"]').waitFor();
const saved=()=>p.evaluate(()=>localStorage.getItem('parkan.controls.v1'));
const first=panel.locator('.binding').first();
const snap=async id=>{
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+kind+(touch?'-touch':'')+'-'+id+'.png'});
};
try{
    await p.goto(site);
    await activate(p.locator('#mainmenu').getByText('Новая игра'));
    await p.locator('#movie').waitFor();
    if(touch)await p.locator('#skip').tap();else await key('Escape');
    await p.waitForFunction(()=>+document.querySelector('#view').dataset.tick>=76,null,{timeout:90000});
    await flight();
    assert(await row.isHidden());
    await key('Escape');
    await row.waitFor();
    assert.equal(await row.innerText(),'Управление');
    // Ensure that both neighbouring guest commands are still on the canvas.
    const hits=await p.locator('#view').evaluate(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        return [215,240,266].map(i=>document.elementFromPoint(x+width/2,y+i*height/480)?.id);
    });
    assert.deepEqual(hits,['view','cockpitKeys','view']);
    await snap('menu');
    await activate(row);
    await panel.waitFor();
    assert(await row.isHidden());
    await activate(first);await key('y');
    await activate(panel.locator('.apply'));
    await row.waitFor();
    assert(await p.locator('#paused').isHidden());
    const bound=await saved();
    assert.equal(JSON.parse(bound).maps[0][0],'KeyY');
    await activate(row);
    await panel.waitFor();
    assert.equal(await first.locator('kbd').innerText(),'Y');
    await activate(first);await key('u');await key('Escape');
    await row.waitFor();
    assert.equal(await saved(),bound);
    if(!touch){
        await p.mouse.move(155,80);
        for(let i=0;i<6;i++){
            await key('ArrowDown');
            await p.waitForTimeout(150);
            if(await p.locator('#cockpitKeys.selected').isVisible())break;
        }
        await p.locator('#cockpitKeys.selected').waitFor();
        await key('Enter');await panel.waitFor();
        await key('Escape');await row.waitFor();
        await key('F10');await panel.waitFor();
        await key('Escape');await row.waitFor();
    }
    await key('Escape');await flight();
    assert(await row.isHidden());
    await key('p');await p.locator('#paused').waitFor();
    await activate(p.locator('#options').getByText('Управление',{exact:true}));
    await panel.waitFor();await key('Escape');
    await p.locator('#paused').waitFor();
    await p.reload();await p.locator('#mainmenu').waitFor();
    await activate(p.locator('#mainmenu').getByText('Управление',{exact:true}));
    await panel.waitFor();
    assert.equal(await first.locator('kbd').innerText(),'Y');
    assert.deepEqual(errors,[]);
    console.log('PASS',kind,touch?'touch':'keyboard and mouse','cockpit, save, cancel, return, pause, reload');
} catch(e) {
    await snap('error');
    console.log(await p.evaluate(()=>[document.querySelector('#status').textContent, document.querySelector('#reason').textContent,document.querySelector('#view').dataset.mode]));
    throw e;
} finally {await b.close()}
