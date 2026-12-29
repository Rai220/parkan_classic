import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mergeSlots,mayReplace} from '../web/saves.js';

function slot(n,value,inventory){
    const root='GAME'+n+'.SAV/';
    const bytes=new Uint8Array(0x33fac);
    bytes[bytes.length-1]=value;
    const files={[root+'GAMENAME.DBN']:Uint8Array.of(65),[root+'STARSEC.DBN']:bytes};
    if(inventory)files[root+'STAR0003.INV']=new Uint8Array(104).fill(inventory);
    return files;
}
test('an older tab may update only its own slot, including inventory removals',()=>{
    const base={...slot(0,1,5),...slot(9,2,1)};
    const current={...slot(0,1,5),...slot(9,3,7)};
    const next=mergeSlots(base,current,slot(0,4));
    assert.deepEqual(next.slots,{...slot(0,4),...slot(9,3,7)});
    assert.deepEqual(current,{...slot(0,1,5),...slot(9,3,7)});
});
test('concurrent first save, deletion and inventory-only changes conflict',()=>{
    const mine=slot(0,3);
    for(const [base,current] of [[{},slot(0,1)],[slot(0,1),{}],
        [slot(0,1),slot(0,2)],[slot(0,1,1),slot(0,1,2)],[slot(0,1,1),slot(0,1)]]){
        assert.deepEqual(mergeSlots(base,current,mine),{slots:current,conflict:'0'});
    }
});
test('the transaction is all or nothing and a replay of identical bytes is safe',()=>{
    const current=slot(9,3);
    assert.deepEqual(mergeSlots({},current,{...slot(0,7),...slot(9,4)}),{slots:current,conflict:'9'});
    assert.deepEqual(mergeSlots({},current,slot(9,3)),{slots:current});
});
test('reject incomplete slot updates before persisting any data',()=>{
    for(const change of [{},slot(10,3),{'GAME0.SAV/GAMENAME.DBN':Uint8Array.of(65)},
       {...slot(0,1),'GAME0.SAV/STARSEC.DBN':new Uint8Array(1)}]){
        assert.throws(()=>mergeSlots({},{},change));
    }
});
test('a quick autosave keeps the snapshot of another campaign or tab',()=>{
    const old={run:.1,time:5};
    assert.ok(mayReplace(undefined,{run:.2,after:0}));
    assert.ok(!mayReplace(old,{run:.2,after:0}));
    assert.ok(mayReplace(old,{run:.2,after:0,firm:true}));
    assert.ok(mayReplace(old,{run:.1,after:0}));
    assert.ok(mayReplace(old,{run:.2,after:5}));
    assert.ok(!mayReplace({run:.1,time:6},{run:.2,after:5}));
});
