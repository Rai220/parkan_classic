import {build} from 'esbuild';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const out='../',read=n=>fs.readFileSync('web/'+n);
const tag=b=>createHash('sha256').update(b).digest('hex').slice(0,12);
function write(type,ext,buf){
 const path=type+'.'+tag(buf)+'.'+ext;
 fs.writeFileSync(out+path,buf);
 return './'+path;
}
const bundle=async(entry,more={})=>(await build({entryPoints:['web/'+entry],platform:'browser',external:['node:*'],format:'iife',bundle:true,write:false,minify:true,target:'es2022',define:{'import.meta.url':'location.href',__PICKER__:'false',__PAGES__:'true',...more},legalComments:'none'})).outputFiles[0].contents;
const worker=write('worker','js',await bundle('worker.js'));
const core=write('core','wasm',read('core.wasm')), nav=write('nav','wasm',read('media/nav.wasm'));
const inventory=fs.readFileSync('inventory.json','utf8');
const app=write('app','js',await bundle('main.js',{__INVENTORY__:inventory,__CORE__:JSON.stringify(core),__WORKER__:JSON.stringify(worker),__VIDEO__:JSON.stringify(nav)}));
const style=(read('game.css')+'\n'+read('controls.css')).replace('url(__TITLE__)','var(--title-art,none)').replace('url(__SWITCHES__)','var(--switches-art,none)')+'\n'+read('owned.css').toString().replaceAll('.plate', '.local-files .plate').replace('#title,#loading','.local-files #title,.local-files #loading');
const info=['CREDITS.txt','cpu/NOTICE.txt','cpu/COPYING','media/NOTICE.txt'].map(n=>read(n).toString()).join('\n\n');
fs.writeFileSync(out+'CREDITS.txt',info);
const html=read('index.html').toString().replace('<title>', '<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">\n<title>')
 .replace('/*STYLE*/',()=>style).replace('<script>/*GAME*/</script>',()=>'<script src="'+app+'"></script>').replace('id="title" class="layer"','id="title" class="layer" hidden').replace('id="loading" class="layer" hidden','id="loading" class="layer"');
fs.writeFileSync(out+'index.html',html);

