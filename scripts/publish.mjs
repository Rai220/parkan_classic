// Prepare the public site in a new, isolated directory. Never upload the
// repository itself, local files or the key to the Pages artifact.
import {mkdirSync,copyFileSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {createHash,createDecipheriv} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const out=resolve(process.argv[2]||'_site');
const token=process.env.PARKAN_BUILD_KEY||(!process.stdin.isTTY&&readFileSync(0,'utf8').trim());
if(!token || !/^[a-zA-Z0-9_-]{43}$/.test(token))throw Error('A release key is required.');
const key=Buffer.from(token,'base64url');
const db=JSON.parse(readFileSync('src/inventory.json','utf8'));
const ids=new Set([...Object.values(db.art),...Object.values(db.audio),
 ...[db.code,...db.boot,...db.cabin,...db.packs,...Object.values(db.films)].flatMap(g=>g.parts??[])]);
const html=readFileSync('index.html','utf8');
const app=html.match(/src="\.\/(app\.[a-f0-9]{12}\.js)"/)?.[1];
if(!app)throw Error('Missing application');
const runtime=[...new Set(readFileSync(app,'utf8').match(/(?:worker|nav|core)\.[a-f0-9]{12}\.(?:js|wasm)/g))];
if(runtime.length!==3)throw Error('Unexpected runtime list');
mkdirSync(out);
mkdirSync(join(out,'play'));
mkdirSync(join(out,'compare'));
for(const path of [app,...runtime,'CREDITS.txt','compare/index.html',...readdirSync('compare').filter(f=>/^[0-9a-f]{32}\.bin$/.test(f)).map(f=>'compare/'+f)]){
 copyFileSync(path,join(out,path));
}
let bytes=0;
for(const id of ids){
 if(!/^[a-f0-9]{32}$/.test(id))throw Error('Invalid asset ID');
 const b=readFileSync('data/'+id+'.bin');
 if(createHash('sha256').update(b).digest('hex').slice(0,32)!==id)throw Error('Archive integrity failure');
 const cipher=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
 cipher.setAuthTag(b.subarray(-16));
 const asset=Buffer.concat([cipher.update(b.subarray(12,-16)),cipher.final()]);
 writeFileSync(join(out,'play',id+'.bin'),asset,{flag:'wx'});
 bytes+=asset.length;
}
writeFileSync(join(out,'index.html'),html.replace('<title>','<meta name="parkan-public" content="1">\n<title>'));
console.log('Staged',ids.size,'game chunks and',bytes,'bytes');
