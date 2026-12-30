// Convert a real 3D framebuffer into fixed-colour 2x4 glyph masks.
// At most 13 native text nodes; no image decode, network, or disk writes.
const glyphs=new Array(256);
for(let i=0;i<256;i++)glyphs[i]=String.fromCharCode(0xE100+i);
const RGB=[0x24352b,0x83bd50,0x577d36,0xa27b50,0x75533a,0x9ca5ab,0x666f78,0x9d703b,0x417c3e,0x6da052,0xc3a36a,0x8c663c,0x9acdd2];
const lut=new Int8Array(130);
lut.fill(-1);
for(let i=2;i<130;i++){
 let k=i-2,b=(k>>4)+1,f=(k>>2)&3,far=(k>>1)&1,edge=k&1;
 let layer=0;
 if(edge)layer=0;
 else if(b===1)layer=f===1?(far?2:1):3;
 else if(b===2)layer=f===1?3:4;
 else if(b===3)layer=f===1?5:6;
 else if(b===4)layer=f===1?10:7;
 else if(b===5)layer=f===1?9:8;
 else if(b===6)layer=f===1?10:11;
 else if(b===7)layer=f===1?7:11;
 else layer=12;
 lut[i]=layer;
}
const MAX=64,mask=new Uint8Array(13*(MAX/2)*(MAX/4));
function hex(rgb,k){let r=(rgb>>16&255)*k|0,g=(rgb>>8&255)*k|0,b=(rgb&255)*k|0;return '#'+('000000'+((r<<16)|(g<<8)|b).toString(16)).slice(-6)}
function tiles(frame,time){
 const n=frame.n,tw=n>>1,th=n>>2,stride=tw*th,cell=Math.floor(448/n),origin=Math.floor((466-n*cell)/2);
 if(n%4||n>MAX||cell<1)throw Error('Tile size must be divisible by 4');
 mask.fill(0,0,stride*13);
 const minX=new Int16Array(13),minY=new Int16Array(13),maxX=new Int16Array(13),maxY=new Int16Array(13);
 minX.fill(tw);minY.fill(th);maxX.fill(-1);maxY.fill(-1);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const l=lut[frame.pixels[y*n+x]];if(l<0)continue;
  const tx=x>>1,ty=y>>2;mask[l*stride+ty*tw+tx]|=1<<((y&3)*2+(x&1));
  if(tx<minX[l])minX[l]=tx;if(tx>maxX[l])maxX[l]=tx;
  if(ty<minY[l])minY[l]=ty;if(ty>maxY[l])maxY[l]=ty;
 }
 const light=Math.round((.58+.42*(.5+.5*Math.cos(time/240*2*Math.PI)))*12)/12,out=[];
 for(let l=0;l<13;l++){
  let s='',w=0,h=0,x=origin,y=origin;
  if(maxX[l]>=0){
   const startX=minX[l],startY=minY[l];x+=startX*cell*2;y+=startY*cell*4;
   w=(maxX[l]-startX+1)*cell*2;h=(maxY[l]-startY+1)*cell*4;
   for(let yy=startY;yy<=maxY[l];yy++){
    if(yy>startY)s+='\n';
    for(let xx=startX;xx<=maxX[l];xx++)s+=glyphs[mask[l*stride+yy*tw+xx]];
   }
  }
  out.push({id:l,s:s,x:x,y:y,w:w+2,h:h+2,f:cell*4,c:hex(RGB[l],light)});
 }
 return {layers:out,sky:hex(0x87b9db,light),n:n,cell:cell};
}
export {tiles,lut};
