// Start the game in Node with the files of ../parkan-archive.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {engine} from '../web/engine.js';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const source='../parkan-archive/', root=source+'Parkan/';
// code: the contents of web/aot.wasm, or nothing to run the emulator.
export async function boot({code,slots={},load=0,seed=12345,...options}={}){
 const g=await engine(fs.readFileSync('web/core.wasm'),options);
 if(code)await g.translate(code);
 for(const f of fs.readFileSync(source+'classic/package-files.txt','utf-8').trim().split('\n')){
  if(!f.includes('/'))g.add(f,fs.readFileSync(root+f));
 }
 for(const [name,bytes] of Object.entries(slots))g.add(name,bytes);
 g.call('start',seed,load);
 if(code&&!g.translated())throw Error('web/aot.wasm does not fit web/. Run python3 tools/aot.py');
 return g;
}
