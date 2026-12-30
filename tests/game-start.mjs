import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const path='watch/src/pages/game/game.ux',ux=readFileSync(path,'utf8');
assert(!ux.includes('style="{{r.st}}"'));
const load=async file=>import('data:text/javascript;base64,'+Buffer.from(readFileSync(file,'utf8')).toString('base64'));
const engine=await load('watch/src/common/engine.js'),renderer=await load('watch/src/common/renderer.js');
let clock=10000,callback=null;
const storage={get({success}){success('')},set(){}},router={back(){}};
const script=ux.split('<script>')[1].split('</script>')[0].replace(/^import .*$/gm,'').replace('export default {','return {');
const factory=new Function('storage','router','World','NAMES','raster','imageUri','rectangles','compactFrame','Date','setTimeout','clearTimeout',script);
const page=factory(storage,router,engine.World,engine.NAMES,renderer.raster,renderer.imageUri,renderer.rectangles,renderer.compactFrame,{now:()=>clock},fn=>{callback=fn;return 1},()=>{callback=null});
const vm={...page.private,...page.protected,...page};
vm.onInit();vm.onReady();assert.equal(vm.screen,'game');
for(let i=0;i<75;i++){clock+=34;const fn=callback;assert(fn,'game loop stopped');fn();assert.equal(vm.screen,'game',vm.menuStatus);if(i===2)vm.forward();if(i===40)vm.stopMove();}
assert(vm.pixels.length>0&&vm.pixels.length<=48);
for(const q of vm.pixels){assert(Number.isFinite(q.x)&&Number.isFinite(q.y)&&q.w>0&&q.h>0);assert(/^#[0-9a-f]{6}$/.test(q.c))}
vm.pause();assert.equal(vm.screen,'pause');vm.resume();clock+=34;callback();assert.equal(vm.screen,'game');
vm.onHide();assert.equal(callback,null);
console.log('PASS: game script boot, movement, frame generation, pause and lifecycle (mock platform)');
