// Bounded framebuffer renderer. All render state stays outside the reactive UI.
const SIZE=64, CAP=SIZE*SIZE;
const pixels=new Uint8Array(CAP), faces=new Int32Array(CAP);
const palette=new Uint8Array(256*3), colors=new Array(256);
const xs=new Float32Array(SIZE),zs=new Float32Array(SIZE);
const coarse=new Int32Array(CAP),hits=new Int32Array(CAP),rowX=new Float32Array(SIZE),rowY=new Float32Array(SIZE),rowZ=new Float32Array(SIZE);
const BASE=[0,0x679b40,0x856044,0x85898a,0x80552e,0x41733b,0xbc9258,0x9a6b3a,0x9cc9ce];
let lightKey=-1;
function shade(id,base,k){
 const R=(base>>16&255)*k|0,G=(base>>8&255)*k|0,B=(base&255)*k|0;
 palette[id*3]=R;palette[id*3+1]=G;palette[id*3+2]=B;
 colors[id]='#'+('000000'+((R<<16)|(G<<8)|B).toString(16)).slice(-6);
}
function makePalette(time){
 const q=Math.round((.58+.42*(.5+.5*Math.cos(time/240*2*Math.PI)))*16);
 if(q===lightKey)return;lightKey=q;
 const light=q/16;
 shade(0,0x78b5e3,light);shade(1,0x9ac4df,light);
 const sides=[.72,1,.85,.55];
 for(let b=1;b<=8;b++)for(let f=0;f<4;f++)for(let d=0;d<2;d++){
  const i=2+((b-1)*4+f)*4+d*2,base=b===1&&f!==1?0x856d42:BASE[b],k=sides[f]*(d?.79:1)*light;
  shade(i,base,k);shade(i+1,base,k*.67)
 }
}
// A bounded, allocation-free DDA uses the packed 32x16x32 voxel array.
function trace(cells,ox,oy,oz,dx,dy,dz,max){
 let x=Math.floor(ox),y=Math.floor(oy),z=Math.floor(oz),sx=dx<0?-1:1,sy=dy<0?-1:1,sz=dz<0?-1:1;
 const ax=dx===0?Infinity:Math.abs(1/dx),ay=dy===0?Infinity:Math.abs(1/dy),az=dz===0?Infinity:Math.abs(1/dz);
 let tx=dx===0?Infinity:(sx>0?x+1-ox:ox-x)*ax,ty=dy===0?Infinity:(sy>0?y+1-oy:oy-y)*ay,tz=dz===0?Infinity:(sz>0?z+1-oz:oz-z)*az,dist=0,f=1;
 for(let n=0;n<48&&dist<=max;n++){
  if(x<0||x>=32||z<0||z>=32||y>=16&&dy>=0)return 0;
  let index=(y<<10)|(z<<5)|x,b=y<0?3:y>=16?0:cells[index];
  if(b){
   const code=2+((b-1)*4+f)*4+(dist>max*.65?2:0);
   return (((index+1)&32767)<<10)|(f<<8)|code;
  }
  if(tx<=ty&&tx<=tz){dist=tx;tx+=ax;x+=sx;f=0}
  else if(ty<=tz){dist=ty;ty+=ay;y+=sy;f=sy<0?1:3}
  else{dist=tz;tz+=az;z+=sz;f=2}
 }
 return 0
}
function raster(world,n,outline,budget){
 n=Math.max(8,Math.min(SIZE,n|0));
 makePalette(world.time);
 const a=world.yaw,p=world.pitch,sa=Math.sin(a),ca=Math.cos(a),sp=Math.sin(p),cp=Math.cos(p);
 const ox=world.x,oy=world.y+1.48,oz=world.z,max=n>=36?13:n>=24?10:7;
 for(let x=0;x<n;x++){const s=(2*(x+.5)/n-1)*.70;xs[x]=sa*cp+ca*s;zs[x]=ca*cp-sa*s}
 // Coarse first, then refine only areas where neighboring rays hit different faces.
 // Full mode remains available for diagnostics and reference tests.
 const step=budget&&n>=24?4:1,cn=Math.ceil(n/step);
 let count=0;
 for(let y=0;y<n;y++){
  const s=(1-2*(y+.5)/n)*.70;
  rowX[y]=-sa*sp*s;rowZ[y]=-ca*sp*s;rowY[y]=sp+cp*s;
 }
 for(let cy=0;cy<cn;cy++)for(let cx=0;cx<cn;cx++){
  const x=Math.min(n-1,cx*step+(step>>1)),y=Math.min(n-1,cy*step+(step>>1));
  coarse[cy*cn+cx]=trace(world.cells,ox,oy,oz,xs[x]+rowX[y],rowY[y],zs[x]+rowZ[y],max);
  count++;
 }
 for(let cy=0;cy<cn;cy++)for(let cx=0;cx<cn;cx++){
  const k=cy*cn+cx,h=coarse[k],x0=cx*step,y0=cy*step;
  const x1=Math.min(n,x0+step),y1=Math.min(n,y0+step);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)hits[y*n+x]=h;
 }
 if(step>1){
  const limit=Math.max(count,Math.min(n*n,budget|0)),mid=cn>>1;
  // Process from the crosshair outward; ensure close construction targets
  // are refined before peripheral scenery when the budget is exhausted.
  for(let ring=0;ring<cn&&count<limit;ring++){
   const ya=Math.max(0,mid-ring),yb=Math.min(cn-1,mid+ring);
   for(let cy=ya;cy<=yb&&count<limit;cy++){
    const xa=Math.max(0,mid-ring),xb=Math.min(cn-1,mid+ring);
    for(let cx=xa;cx<=xb&&count<limit;cx++){
     if(Math.max(Math.abs(cx-mid),Math.abs(cy-mid))!==ring)continue;
     const k=cy*cn+cx,h=coarse[k],face=h>>>8;
     const edge=ring<=1||(cx>0&&coarse[k-1]>>>8!==face)||(cx+1<cn&&coarse[k+1]>>>8!==face)||(cy>0&&coarse[k-cn]>>>8!==face)||(cy+1<cn&&coarse[k+cn]>>>8!==face);
     if(!edge)continue;
     const x0=cx*step,y0=cy*step,x1=Math.min(n,x0+step),y1=Math.min(n,y0+step);
     // Refine a whole tile or leave it coarse, avoiding partially torn tiles.
     if(count+(x1-x0)*(y1-y0)>limit)continue;
     for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      hits[y*n+x]=trace(world.cells,ox,oy,oz,xs[x]+rowX[y],rowY[y],zs[x]+rowZ[y],max);count++;
     }
    }
   }
  }
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,h=hits[i];pixels[i]=h?h&255:y<n/2?0:1;faces[i]=h>>>8;
 }
 if(outline){
  // Darken one side of genuine adjacent voxel/face boundaries.
  for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){let k=y*n+x;if(faces[k]&&((faces[k+1]&&faces[k]!==faces[k+1])||(faces[k+n]&&faces[k]!==faces[k+n])))pixels[k]++}
 }
 return {n:n,pixels:pixels,palette:palette,rays:count}
}
const crcTable=new Uint32Array(256);
for(let n=0;n<256;n++){let c=n;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[n]=c>>>0}
function u32(a,p,n){a[p]=n>>>24;a[p+1]=n>>>16;a[p+2]=n>>>8;a[p+3]=n}
function chunk(dst,pos,type,data){
 u32(dst,pos,data.length);pos+=4;let c=0xffffffff;
 for(let i=0;i<4;i++){let b=type.charCodeAt(i);dst[pos++]=b;c=crcTable[(c^b)&255]^(c>>>8)}
 for(let i=0;i<data.length;i++){let b=data[i];dst[pos++]=b;c=crcTable[(c^b)&255]^(c>>>8)}
 u32(dst,pos,(c^0xffffffff)>>>0);return pos+4
}
function png(frame){
 const n=frame.n,rawLen=n*(n+1),z=new Uint8Array(rawLen+11);
 // zlib stored block: bounded, no expensive compression and no third-party dependency.
 z[0]=0x78;z[1]=0x01;z[2]=1;z[3]=rawLen&255;z[4]=rawLen>>>8;z[5]=(~rawLen)&255;z[6]=((~rawLen)>>>8)&255;
 let j=7,a=1,b=0,k=0;
 for(let y=0;y<n;y++){z[j++]=0;b=(b+a)%65521;for(let x=0;x<n;x++){let v=frame.pixels[k++];z[j++]=v;a=(a+v)%65521;b=(b+a)%65521}}
 u32(z,j,((b<<16)|a)>>>0);
 const ih=new Uint8Array(13);u32(ih,0,n);u32(ih,4,n);ih[8]=8;ih[9]=3;
 const pl=frame.palette.subarray(0,130*3);
 const out=new Uint8Array(8+25+12+pl.length+12+z.length+12);
 out.set([137,80,78,71,13,10,26,10]);let pos=chunk(out,8,'IHDR',ih);pos=chunk(out,pos,'PLTE',pl);pos=chunk(out,pos,'IDAT',z);chunk(out,pos,'IEND',new Uint8Array(0));return out
}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function imageUri(frame){
 const bytes=png(frame);let s='data:image/png;base64,';
 for(let i=0;i<bytes.length;i+=3){let x=bytes[i],y=i+1<bytes.length?bytes[i+1]:0,z=i+2<bytes.length?bytes[i+2]:0;let v=x<<16|y<<8|z;s+=alphabet[v>>>18]+alphabet[v>>>12&63]+(i+1<bytes.length?alphabet[v>>>6&63]:'=')+(i+2<bytes.length?alphabet[v&63]:'=')}
 return s
}
// Stable slot IDs, no per-frame VDOM insertion/deletion. Compress flat areas.
function rectangles(frame){
 const n=frame.n,cell=466/n,rows=[],prev={};
 for(let y=0;y<n;y++){
  let x=0;
  while(x<n){const col=frame.pixels[y*n+x];let end=x+1;while(end<n&&frame.pixels[y*n+end]===col)end++;
   const w=end-x,key=(x*64+w)*256+col,r=prev[key];
   if(r&&r.y+r.h===y)r.h++;else{const q={x:x,y:y,w:w,h:1,k:col};rows.push(q);prev[key]=q}x=end
  }
 }
 return rows.map((r,i)=>({id:i,x:Math.round(r.x*cell),y:Math.round(r.y*cell),w:Math.round((r.x+r.w)*cell)-Math.round(r.x*cell),h:Math.round((r.y+r.h)*cell)-Math.round(r.y*cell),c:colors[r.k]}))
}
const compactPixels=new Uint8Array(CAP);
function compactFrame(frame,limit){
 const source=frame.n;
 // Choose sky palette 0 for both halves, and remove subtle fog differences.
 // Preserve material, face lighting and near cube outline where budget permits.
 const sky=colors[0];
 let n=source,rects=[];
 while(n>=4){
  const reduced=n!==source;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   let c=frame.pixels[Math.min(source-1,Math.floor((y+.5)*source/n))*source+Math.min(source-1,Math.floor((x+.5)*source/n))];
   if(c<2)c=0;
   else if(reduced)c=2+((c-2)&~3);
   else c=2+((c-2)&~2);
   compactPixels[y*n+x]=c;
  }
  rects=rectangles({n:n,pixels:compactPixels}).filter(q=>q.c!==sky);
  if(rects.length<=limit)break;
  n=Math.max(4,n-4);
  if(n===4){
   for(let y=0;y<4;y++)for(let x=0;x<4;x++){let c=frame.pixels[Math.floor((y+.5)*source/4)*source+Math.floor((x+.5)*source/4)];compactPixels[y*4+x]=c<2?0:2+((c-2)&~3)}
   rects=rectangles({n:4,pixels:compactPixels}).filter(q=>q.c!==sky);break
  }
 }
 return {rects:rects,sky:sky,n:n}
}
// Keep already displayed rectangles in their existing slots, even if render order changes.
// Changed slots only are returned. Rectangles never overlap.
function matchSlots(previous,next,limit){
 const out=new Array(limit),used=new Uint8Array(next.length);
 for(let i=0;i<limit;i++){
  const a=previous[i];if(!a)continue;
  for(let j=0;j<next.length;j++){let b=next[j];if(!used[j]&&a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h&&a.c===b.c){out[i]=a;used[j]=1;break}}
 }
 let pos=0;
 for(let j=0;j<next.length;j++)if(!used[j]){while(pos<limit&&out[pos])pos++;if(pos<limit)out[pos++]=next[j]}
 return out
}
export {raster,png,imageUri,rectangles,trace,compactFrame,matchSlots};
