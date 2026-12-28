// Copies Sage's published files from the live site into the staged Pages folder.
// They are fetched at deploy time and never committed. Usage: node scripts/mirror-sage.mjs _site
import {mkdir,writeFile,access} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';

const ORIGIN='https://marcmachaalani.com';
const PAGES=['/projects/sage/','/projects/sage/app/'];
const ALLOWED=/^\/(?:projects\/sage|_astro|assets)\//;
const REFERENCE=/["'`(=](\.{0,2}\/[\w@./-]+\.(?:js|mjs|css|woff2?|svg|png|jpg|webp|json|webmanifest|wasm))/g;
const MAX_FILES=200;

const out=process.argv[2];
if(!out)throw new Error('Usage: node scripts/mirror-sage.mjs <staging folder>');
const root=resolve(out);

async function download(path){
  for(let attempt=1;;attempt++){
    try{
      const response=await fetch(ORIGIN+path,{signal:AbortSignal.timeout(30_000)});
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      if(new URL(response.url).origin!==ORIGIN)throw new Error(`redirected to ${response.url}`);
      const type=response.headers.get('content-type')??'';
      // A missing file or a bot challenge can come back as an HTML page.
      if(type.includes('text/html')!==path.endsWith('/'))throw new Error(`unexpected type ${type}`);
      return {type,body:Buffer.from(await response.arrayBuffer())};
    }catch(error){
      if(attempt===3)throw new Error(`Could not fetch ${path}: ${error.message}`);
      await new Promise(done=>setTimeout(done,attempt*2000));
    }
  }
}

const files=new Map(),queue=[...PAGES];
while(queue.length){
  const path=queue.shift();
  if(files.has(path))continue;
  if(files.size>=MAX_FILES)throw new Error(`Sage references more than ${MAX_FILES} files`);
  const {type,body}=await download(path);
  files.set(path,body);
  if(!/html|css|javascript|json/.test(type))continue;
  for(const [,reference] of body.toString().matchAll(REFERENCE)){
    const url=new URL(reference,ORIGIN+path);
    if(url.origin===ORIGIN&&ALLOWED.test(url.pathname))queue.push(url.pathname);
  }
}

if(!files.get('/projects/sage/').includes('<title>Sage')||!files.get('/projects/sage/app/').includes('SageApp'))
  throw new Error('The fetched pages do not look like Sage');

// Everything is downloaded and checked before anything is written.
for(const [path,body] of files){
  const target=join(root,path.endsWith('/')?`${path}index.html`:path);
  if(await access(target).then(()=>true,()=>false))throw new Error(`${path} would overwrite a file of this site`);
  await mkdir(dirname(target),{recursive:true});
  await writeFile(target,body);
}
console.log(`Mirrored Sage: ${files.size} files.`);
