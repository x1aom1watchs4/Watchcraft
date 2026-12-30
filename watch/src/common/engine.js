// Watchcraft: original software 3D voxel raycaster.
const W=32,H=16,D=32;
const NAMES=['Воздух','Трава','Земля','Камень','Дерево','Листва','Доски','Верстак','Стекло','Яблоко','Кирка'];
const COLORS=[0,0x679b40,0x856044,0x85898a,0x80552e,0x41733b,0xbc9258,0x9a6b3a,0x9cc9ce];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const idx=(x,y,z)=>(y*D+z)*W+x;
function hash(x,z,s){let n=(x*374761393+z*668265263+s*1274126177)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}
function height(x,z,s){return clamp(3+Math.floor(Math.sin(x*.31+s*.001)*1.1+Math.cos(z*.27)*1.2+hash(x,z,s)*1.4),2,6)}
function rgb(c,f){return '#'+('000000'+((Math.round((c>>16&255)*f)<<16)|(Math.round((c>>8&255)*f)<<8)|Math.round((c&255)*f)).toString(16)).slice(-6)}
class World {
 constructor(seed=1234){
  this.seed=seed|0;this.cells=new Uint8Array(W*H*D);this.edits={};this.inv=new Array(NAMES.length).fill(0);
  this.inv[2]=6;this.inv[9]=2;this.selected=2;this.hp=10;this.food=10;this.time=0;this.walked=0;this.vy=0;this.ground=false;this.pitch=-.10;this.yaw=0;
  for(let z=0;z<D;z++)for(let x=0;x<W;x++){let h=height(x,z,this.seed);for(let y=0;y<=h;y++)this.cells[idx(x,y,z)]=y===h?1:y>=h-2?2:3}
  for(let z=3;z<D-3;z++)for(let x=3;x<W-3;x++){
   if(Math.abs(x-16)<3&&Math.abs(z-16)<3||hash(x,z,this.seed+17)>.027)continue;
   let y=height(x,z,this.seed)+1;for(let j=0;j<3;j++)this.cells[idx(x,y+j,z)]=4;
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)for(let dy=2;dy<=4;dy++){let at=idx(x+dx,y+dy,z+dz);if(!this.cells[at]&&(dy<4||dx===0||dz===0))this.cells[at]=5}
  }
  this.x=16.5;this.z=16.5;this.y=height(16,16,this.seed)+1.01;
 }
 get(x,y,z){if(y<0)return 3;if(x<0||x>=W||z<0||z>=D||y>=H)return 0;return this.cells[idx(x,y,z)]}
 set(x,y,z,b){if(x<0||x>=W||z<0||z>=D||y<1||y>=H||b<0||b>8)return false;let k=idx(x,y,z);if(!Object.prototype.hasOwnProperty.call(this.edits,k)&&Object.keys(this.edits).length>=1600)return false;this.cells[k]=b;this.edits[k]=b;return true}
 blocked(x,y,z){if(x<.28||z<.28||x>W-.28||z>D-.28||y<0)return true;for(let dx of [-.25,.25])for(let dz of [-.25,.25])for(let dy of [.04,.83,1.55])if(this.get(Math.floor(x+dx),Math.floor(y+dy),Math.floor(z+dz)))return true;return false}
 move(f,s,dt){let a=this.yaw,dx=(Math.sin(a)*f+Math.cos(a)*s)*dt*2.7,dz=(Math.cos(a)*f-Math.sin(a)*s)*dt*2.7,ox=this.x,oz=this.z;if(!this.blocked(this.x+dx,this.y,this.z))this.x+=dx;if(!this.blocked(this.x,this.y,this.z+dz))this.z+=dz;this.walked+=Math.abs(this.x-ox)+Math.abs(this.z-oz);if(this.walked>=45){this.walked-=45;this.food=Math.max(0,this.food-1)}}
 tick(dt){dt=clamp(dt,0,.16);this.time+=dt;this.vy-=10*dt;let dy=this.vy*dt,steps=Math.max(1,Math.ceil(Math.abs(dy)/.12));this.ground=false;
  for(let i=0;i<steps;i++){let step=dy/steps;if(this.blocked(this.x,this.y+step,this.z)){if(step<0){this.ground=true;if(this.vy<-8)this.hp=Math.max(0,this.hp-1)}this.vy=0;break}this.y+=step}
  if(Math.floor(this.time/30)!==Math.floor((this.time-dt)/30)&&this.food===0)this.hp=Math.max(0,this.hp-1);
  if(this.hp===0){this.x=16.5;this.z=16.5;this.y=height(16,16,this.seed)+1.01;this.vy=0;this.hp=10;this.food=6}
 }
 jump(){if(this.ground){this.vy=5.1;this.ground=false}}
 direction(){let p=this.pitch,a=this.yaw,c=Math.cos(p);return [Math.sin(a)*c,Math.sin(p),Math.cos(a)*c]}
 // DDA: nearest occupied voxel intersected by a ray in XYZ space.
 ray(ox,oy,oz,dx,dy,dz,max,out){
  let x=Math.floor(ox),y=Math.floor(oy),z=Math.floor(oz),sx=dx<0?-1:1,sy=dy<0?-1:1,sz=dz<0?-1:1;
  let ax=dx===0?Infinity:Math.abs(1/dx),ay=dy===0?Infinity:Math.abs(1/dy),az=dz===0?Infinity:Math.abs(1/dz);
  let tx=dx===0?Infinity:(sx>0?x+1-ox:ox-x)*ax,ty=dy===0?Infinity:(sy>0?y+1-oy:oy-y)*ay,tz=dz===0?Infinity:(sz>0?z+1-oz:oz-z)*az,dist=0,face=1,nx=0,ny=0,nz=0;
  for(let i=0;i<80&&dist<=max;i++){let b=this.get(x,y,z);if(b){if(!out)return {b,x,y,z,nx,ny,nz,face,dist};out.b=b;out.x=x;out.y=y;out.z=z;out.nx=nx;out.ny=ny;out.nz=nz;out.face=face;out.dist=dist;return out}nx=0;ny=0;nz=0;
   if(tx<=ty&&tx<=tz){dist=tx;tx+=ax;x+=sx;nx=-sx;face=0}
   else if(ty<=tz){dist=ty;ty+=ay;y+=sy;ny=-sy;face=sy<0?1:3}
   else{dist=tz;tz+=az;z+=sz;nz=-sz;face=2}
  }return null
 }
 target(){let d=this.direction();return this.ray(this.x,this.y+1.48,this.z,d[0],d[1],d[2],5)}
 mine(){let h=this.target();if(!h||h.y<1)return 'Нет блока';if(h.b===3&&!this.inv[10])return 'Нужна кирка';if(!this.set(h.x,h.y,h.z,0))return 'Лимит мира';if(h.b===5){this.inv[5]++;if(hash(h.x+h.y,h.z,this.seed)>.55)this.inv[9]++}else this.inv[h.b===1?2:h.b]++;return 'Добыто: '+NAMES[h.b]}
 place(){let h=this.target(),b=this.selected;if(!h||b<1||b>8||!this.inv[b])return 'Нет блока';let x=h.x+h.nx,y=h.y+h.ny,z=h.z+h.nz;if(this.get(x,y,z))return 'Занято';if(Math.abs(x+.5-this.x)<.8&&Math.abs(z+.5-this.z)<.8&&y+1>this.y&&y<this.y+1.6)return 'Слишком близко';if(!this.set(x,y,z,b))return 'Край или лимит мира';this.inv[b]--;return 'Поставлено: '+NAMES[b]}
 craft(id){const recipes={6:[[4,1],4],7:[[6,4],1],10:[[6,3],1],8:[[3,2],2]};let r=recipes[id];if(!r||this.inv[r[0][0]]<r[0][1])return 'Мало ресурсов';this.inv[r[0][0]]-=r[0][1];this.inv[id]+=r[1];return 'Готово: '+NAMES[id]}
 eat(){if(!this.inv[9])return 'Нет яблок';if(this.food===10&&this.hp===10)return 'Сытость полная';this.inv[9]--;this.food=Math.min(10,this.food+3);this.hp=Math.min(10,this.hp+1);return 'Яблоко съедено'}
 save(){return {v:1,seed:this.seed,edits:this.edits,inv:this.inv,x:this.x,y:this.y,z:this.z,yaw:this.yaw,pitch:this.pitch,hp:this.hp,food:this.food,time:this.time,selected:this.selected}}
 static load(s){if(!s||s.v!==1)return new World();let w=new World(s.seed);Object.keys(s.edits||{}).slice(0,1600).forEach(k=>{let i=Number(k),b=s.edits[k];if(Number.isInteger(i)&&i>=0&&i<w.cells.length&&Number.isInteger(b)&&b>=0&&b<=8){w.cells[i]=b;w.edits[k]=b}});if(Array.isArray(s.inv))w.inv=w.inv.map((v,i)=>clamp(Math.floor(Number(s.inv[i])||0),0,9999));['x','y','z','yaw','pitch','hp','food','time','selected'].forEach(k=>{if(typeof s[k]==='number'&&isFinite(s[k]))w[k]=s[k]});w.x=clamp(w.x,.4,W-.4);w.z=clamp(w.z,.4,D-.4);w.y=clamp(w.y,1,H+2);w.pitch=clamp(w.pitch,-1.2,1.2);w.selected=clamp(Math.floor(w.selected),1,8);return w}
 // Perspective with occlusion, shaded cube faces and distance fog.
 render(q,adaptiveSize){
  // Integer grid during rasterization, native rectangles only after merging.
  const allowed=[16,24,32,40,44,52,60];
  const cols=allowed.indexOf(adaptiveSize)>=0?adaptiveSize:(q?52:32);
  const max=cols>=44?14:cols>=32?11:8,cell=466/cols;
  const a=this.yaw,p=this.pitch,sa=Math.sin(a),ca=Math.cos(a),sp=Math.sin(p),cp=Math.cos(p);
  const light=.58+.42*(.5+.5*Math.cos(this.time/240*2*Math.PI));
  const shades=[.74,1,.85,.55],fogs=[1,.9,.78],textures=[1,.88];
  // Numeric palette indices, calculated once per frame instead of per ray.
  const palette=[];
  for(let b=1;b<=8;b++)for(let f=0;f<4;f++)for(let d=0;d<3;d++)for(let v=0;v<2;v++){
   const base=b===1&&f!==1?0x856d42:COLORS[b];
   palette[((b*4+f)*3+d)*2+v]=rgb(base,shades[f]*fogs[d]*textures[v]*light);
  }
  palette[0]=rgb(0x78b5e3,light);palette[1]=rgb(0x9ac4df,light);
  const hit={},merged=[],active={};
  const rayX=new Float32Array(cols),rayZ=new Float32Array(cols);
  for(let x=0;x<cols;x++){let sx=(2*(x+.5)/cols-1)*.62;rayX[x]=sa*cp+ca*sx;rayZ[x]=ca*cp-sa*sx}
  const ox=this.x,oy=this.y+1.48,oz=this.z;
  for(let y=0;y<cols;y++){
   const sy=(1-2*(y+.5)/cols)*.62,dx0=-sa*sp*sy,dz0=-ca*sp*sy,dy=sp+cp*sy;
   let prev=-1,left=0;
   for(let x=0;x<=cols;x++){
    let color=-1;
    if(x<cols){
     const h=this.ray(ox,oy,oz,rayX[x]+dx0,dy,rayZ[x]+dz0,max,hit);
     if(h){
      const fog=h.dist>max*.75?2:h.dist>max*.48?1:0;
      const tex=cols>=40?((h.x+h.y+h.z)&1):0;
      color=((h.b*4+h.face)*3+fog)*2+tex;
     }else color=y<cols/2?0:1;
    }
    if(x===0){prev=color;continue}
    if(color===prev)continue;
    const width=x-left,key=(left*64+width)*256+prev,old=active[key];
    if(old&&old.y+old.h===y)old.h++;
    else{const r={x:left,y:y,w:width,h:1,k:prev};merged.push(r);active[key]=r}
    left=x;prev=color;
   }
  }
  return merged.map(r=>({x:r.x*cell,y:r.y*cell,w:r.w*cell,h:r.h*cell,c:palette[r.k],id:cols*4096+r.y*64+r.x}))
 }

}
export {World,NAMES,W,H,D};
