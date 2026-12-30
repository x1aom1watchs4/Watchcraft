import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL(path,import.meta.url),'utf8')).toString('base64'));
const {World}=await load('../watch/src/common/engine.js');
const {raster}=await load('../watch/src/common/renderer.js');
const {tiles,lut}=await load('../watch/src/common/tiles.js');
const w=new World(1234);
for(const n of [16,24,32,40,48,56,64]){
 let f=raster(w,n,true),t=tiles(f,w.time),back=new Int8Array(n*n);back.fill(-1);
 const origin=Math.floor((466-n*t.cell)/2);
 assert.equal(t.layers.length,13);
 for(const l of t.layers){
  if(!l.s)continue;
  const x0=(l.x-origin)/t.cell,y0=(l.y-origin)/t.cell;
  l.s.split('\n').forEach((row,y)=>{for(let x=0;x<row.length;x++){
   const mask=row.charCodeAt(x)-0xE100;assert(mask>=0&&mask<=255);
   for(let b=0;b<8;b++)if(mask&(1<<b)){const pos=(y0+y*4+(b>>1))*n+x0+x*2+(b&1);assert.equal(back[pos],-1);back[pos]=l.id}
  }});
 }
 for(let i=0;i<n*n;i++)assert.equal(back[i],lut[f.pixels[i]]);
}
console.log('PASS: 13-layer tile framebuffer round trip, all supported sizes');
