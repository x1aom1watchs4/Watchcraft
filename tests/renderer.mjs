import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL(path,import.meta.url),'utf8')).toString('base64'));
const {World}=await load('../watch/src/common/engine.js');
const {raster,png,imageUri,rectangles,trace,compactFrame,matchSlots}=await load('../watch/src/common/renderer.js');
const w=new World(1234);
for(const n of [8,12,16,24,32,48,56]){
 const f=raster(w,n,true),p=png(f),decoded=Buffer.from(imageUri(f).split(',')[1],'base64');
 assert.deepEqual(decoded,Buffer.from(p));assert.equal(p[0],137);
 let pos=8,raw;while(pos<p.length){const count=decoded.readUInt32BE(pos),name=decoded.toString('ascii',pos+4,pos+8);if(name==='IDAT')raw=inflateSync(decoded.subarray(pos+8,pos+8+count));pos+=count+12}
 assert.equal(raw.length,n*(n+1));for(let y=0;y<n;y++){assert.equal(raw[y*(n+1)],0);for(let x=0;x<n;x++)assert.equal(raw[y*(n+1)+1+x],f.pixels[y*n+x])}
 const rr=rectangles(f);assert.equal(rr.reduce((v,r)=>v+r.w*r.h,0),466*466);assert(rr.every(r=>/^#[0-9a-f]{6}$/.test(r.c)));
}
w.set(16,9,19,4);assert(trace(w.cells,16.5,9.5,16.5,0,0,1,6));
let start=Date.now();for(let i=0;i<60;i++){w.yaw=i*.08;imageUri(raster(w,48,true))}
console.log('PASS: framebuffer, PNG decode, palette, 3D ray and area. Host-only mean ms:',(Date.now()-start)/60);

for(let angle=0;angle<12;angle++){
 w.yaw=angle*Math.PI/6;w.pitch=-.2;
 for(const n of [24,32,48,56,64]){
  const f=raster(w,n,true,480);assert(f.rays<=480);assert(f.rays>=Math.ceil(n/4)**2);
  assert(f.pixels.subarray(0,n*n).every(v=>v<130));
  const rect=rectangles(f);assert.equal(rect.reduce((v,r)=>v+r.w*r.h,0),466*466);
 }
}
console.log('PASS: bounded adaptive 3D sampling');

let prev=[];
for(let i=0;i<16;i++){
 w.yaw=i*Math.PI/8;
 for(const cap of [16,24,32]){
  const f=raster(w,24,true,256),c=compactFrame(f,cap);
  assert(c.rects.length<=cap);assert(c.n>=4);
  for(const a of c.rects){assert(a.w>0&&a.h>0&&a.x>=0&&a.y>=0&&a.x+a.w<=466&&a.y+a.h<=466)}
  const next=matchSlots(prev,c.rects,32);assert.equal(next.filter(Boolean).length,c.rects.length);
  const same=matchSlots(next,c.rects,32);for(let j=0;j<32;j++)assert.equal(same[j],next[j]);prev=next
 }
}
console.log('PASS: bounded compact renderer and stable slot reuse');
