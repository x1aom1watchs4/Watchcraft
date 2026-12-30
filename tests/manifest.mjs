import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const src='watch/src';
const manifest=JSON.parse(readFileSync(join(src,'manifest.json'),'utf8'));
const declared=new Set((manifest.features||[]).map(x=>x.name));
function walk(dir){for(const item of readdirSync(dir,{withFileTypes:true})){const path=join(dir,item.name);if(item.isDirectory())walk(path);else if(/\.(ux|js)$/.test(path)){const code=readFileSync(path,'utf8');for(const match of code.matchAll(/['"]@(system\.[a-zA-Z0-9_.]+)['"]/g))assert(declared.has(match[1]),path+': missing '+match[1])}}}
walk(src);
for(const [page,info] of Object.entries(manifest.router.pages)){assert(readFileSync(join(src,page,info.component+'.ux'),'utf8').includes('<template>'))}
console.log('PASS: manifest features and route files');
