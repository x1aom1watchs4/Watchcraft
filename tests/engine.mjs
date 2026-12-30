import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../watch/src/common/engine.js',import.meta.url),'utf8');
const {World,W,H,D}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const a=new World(1234),b=new World(1234);
assert.deepEqual(a.cells,b.cells);assert.equal(a.cells.length,W*H*D);
assert.equal(a.blocked(a.x,a.y,a.z),false);
assert(a.ray(16.5,15,16.5,0,-1,0,20));
a.set(5,10,5,4);let hit=a.ray(5.5,10.5,2.5,0,0,1,8);assert.equal(hit.b,4);assert.equal(hit.z,5);
a.inv[4]=1;a.craft(6);assert.equal(a.inv[6],4);assert.equal(a.inv[4],0);
a.craft(10);assert.equal(a.inv[10],1);assert.equal(a.inv[6],1);
let copy=World.load(JSON.parse(JSON.stringify(a.save())));assert.deepEqual(copy.cells,a.cells);assert.deepEqual(copy.inv,a.inv);
for(const size of [16,24,32,40,44,52]){let runs=a.render(1,size);assert(Math.abs(runs.reduce((n,r)=>n+r.w*r.h,0)-466*466)<.01);assert(runs.every(r=>/^#[0-9a-f]{6}$/.test(r.c)));assert(runs.length>0);assert.equal(new Set(runs.map(r=>r.id)).size,runs.length)}
const m=new World(1234);m.x=16.5;m.z=16.5;m.y=8;m.yaw=0;m.pitch=0;
assert(m.set(16,9,19,4));assert.equal(m.target().b,4);assert(m.mine().startsWith('Добыто'));assert.equal(m.get(16,9,19),0);
m.set(16,9,20,4);m.selected=2;const before=m.inv[2];assert(m.place().startsWith('Поставлено'));assert.equal(m.get(16,9,19),2);assert.equal(m.inv[2],before-1);
for(let a0=0;a0<8;a0++){a.yaw=a0*Math.PI/4;for(const size of [16,24,32,40,44,52]){const rr=a.render(1,size);assert(rr.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.w>0&&v.h>0&&/^#[0-9a-f]{6}$/.test(v.c)));assert(Math.abs(rr.reduce((n,v)=>n+v.w*v.h,0)-466*466)<.01);if(size===16)assert(rr.length<=256)}}
console.log('PASS: terrain, ray hits, collision, recipes, save roundtrip and render resolutions');
