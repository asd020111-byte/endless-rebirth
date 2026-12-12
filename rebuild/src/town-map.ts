import {hash2} from './polish';
export const npcs=[{name:'旅館／補給',x:65,y:65},{name:'鐵匠鋪',x:255,y:65},{name:'公會委託',x:65,y:175},{name:'副本',x:255,y:175},{name:'商店',x:160,y:35}];
// 主城地圖（320×220）不可走入的區域：左側河流（x<30）與五間房子的本體。
// 房子矩形以 NPC 座標為中心（左右 ±16、上下 -20..+12），玩家仍可在房子外圍
// 20~25px 內站立，near() 的 35px 互動距離不受影響。
export const townBlocked=[
 {x0:0,y0:0,x1:30,y1:220},
 {x0:49,y0:45,x1:81,y1:77},
 {x0:239,y0:45,x1:271,y1:77},
 {x0:49,y0:155,x1:81,y1:187},
 {x0:239,y0:155,x1:271,y1:187},
 {x0:144,y0:15,x1:176,y1:47},
];
export function blockedAt(x:number,y:number):boolean{const fountain=Math.hypot((x-160)/22,(y-114)/15)<=1;return fountain||townBlocked.some(b=>x>=b.x0&&x<=b.x1&&y>=b.y0&&y<=b.y1);}
// R1：主城世界座標（Phaser 世界，800×600，與主城地面圖顯示尺寸一致）。
// 小地圖（320×220）是世界的縮圖，x 比例 2.5、y 比例 600/220。
export const TOWN_WORLD={w:800,h:600};
export function mapToWorld(x:number,y:number){return {x:x*TOWN_WORLD.w/320,y:y*TOWN_WORLD.h/220};}
export function worldToMap(x:number,y:number){return {x:x*320/TOWN_WORLD.w,y:y*220/TOWN_WORLD.h};}
// 主城碰撞（2026-12-12 卡死修復）：
// 舊版逐軸移動以「目的地不在碰撞內」判定，角色一旦進入碰撞區每步目的地
// 仍在區內 → 全方向卡死；NPC 碰撞圈與建築矩形重疊形成夾角死角。
// 新版：玩家腳底半徑 PLAYER_R 的圓形碰撞 + 滑牆求解 + 脫困推擠。
export const PLAYER_R=9;
// 可走範圍擴大（南北直向尤其）：廣場外草地可走，邊界以樹林圍欄提示，
// 不再撞隱形牆。座標與 3D 場景統一縮放（world3d K=2.3）對齊。
export const TOWN_BOUNDS={x0:-220,y0:-180,x1:1020,y1:780};
const HOUSES:[number,number][]=[[150,190],[650,190],[150,500],[650,500],[400,118]];
// 建築碰撞=完整地面佔地（四邊一致）：3D 建築寬11/深6.5單位、場景縮放2.3
// 換算世界約134×79px，碰撞盒取半寬72、hy-46..hy+46 完整覆蓋基座，
// 北側也不能走上屋頂。門前互動點在盒外（見 NPC_POINTS）。
const houseRect=([hx,hy]:[number,number])=>({x0:hx-84,x1:hx+84,y0:hy-62,y1:hy+62}); // 視覺佔地(半寬67/半深49)+屋簷投影餘裕：腳底停在牆外不穿牆/不站屋頂下
// 路燈/樹木/灌木/岩石碰撞圈貼腳底視覺；NPC 本身不設碰撞不擋路。
const PROPS:[number,number,number][]=[[300,250,9],[500,250,9],[300,390,9],[500,390,9],
 [60,90,14],[740,80,14],[70,540,14],[735,545,14],[210,330,10],[590,330,10],[120,410,10],[680,410,10]];
/** 每個 NPC 的可達互動點與站位：站在門前廣場地面，並移出屋頂螢幕投影區
 * （屋高投影約57px，舊站位258/432落在屋頂投影內看似站屋頂）。南側建築門朝北。 */
export const NPC_POINTS=[
 {name:'旅館／補給',x:150,y:320,npcX:150,npcY:312},
 {name:'鐵匠鋪',x:650,y:320,npcX:650,npcY:312},
 {name:'公會委託',x:150,y:380,npcX:150,npcY:388},
 {name:'副本',x:650,y:380,npcX:650,npcY:388},
 {name:'商店',x:400,y:246,npcX:400,npcY:238},
];
export function nearestNpcPoint(x:number,y:number,radius=78){
 let best:typeof NPC_POINTS[number]|null=null,bd=radius;
 for(const n of NPC_POINTS){const d=Math.hypot(n.x-x,n.y-y);if(d<bd){bd=d;best=n;}}
 return best;
}
export function blockedAtWorld(x:number,y:number):boolean{
 // 噴泉水池碰撞橢圓涵蓋水池（南緣 310+82=392，出生點 448 明確在池外不壓邊）。
 if(Math.hypot((x-400)/(37+PLAYER_R),(y-310)/(39+PLAYER_R))<=1)return true; // 噴泉池視覺半徑約35px+池緣，池內不可站
 for(const h of HOUSES){const r=houseRect(h);
  const cx=Math.max(r.x0,Math.min(r.x1,x)),cy=Math.max(r.y0,Math.min(r.y1,y));
  if(Math.hypot(x-cx,y-cy)<PLAYER_R)return true;}
 return PROPS.some(([px,py,r])=>Math.hypot(x-px,y-py)<r+PLAYER_R);
}
const clampTown=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
/** 到最近碰撞體的邊距（>0 可站，越大越空曠）。 */
function townMargin(x:number,y:number):number{
 let m=(Math.hypot((x-400)/(37+PLAYER_R),(y-310)/(39+PLAYER_R))-1)*42;
 for(const h of HOUSES){const r=houseRect(h);
  const cx=Math.max(r.x0,Math.min(r.x1,x)),cy=Math.max(r.y0,Math.min(r.y1,y));
  m=Math.min(m,Math.hypot(x-cx,y-cy)-PLAYER_R);}
 for(const [px,py,r] of PROPS)m=Math.min(m,Math.hypot(x-px,y-py)-r-PLAYER_R);
 return m;
}
/** 最近可站位置：身在碰撞內（出生/傳送/舊存檔）時環狀搜尋推到最近空位。 */
export function nearestWalkableTown(x:number,y:number):{x:number;y:number}{
 const cx=clampTown(x,TOWN_BOUNDS.x0,TOWN_BOUNDS.x1),cy=clampTown(y,TOWN_BOUNDS.y0,TOWN_BOUNDS.y1);
 if(!blockedAtWorld(cx,cy))return {x:cx,y:cy};
 let fallback:{x:number;y:number}|null=null;
 for(let rad=4;rad<=220;rad+=4){
  let best:{x:number;y:number}|null=null,bd=1e9;
  for(let i=0;i<24;i++){const a=i/24*Math.PI*2;
   const px=clampTown(cx+Math.cos(a)*rad,TOWN_BOUNDS.x0,TOWN_BOUNDS.x1),py=clampTown(cy+Math.sin(a)*rad,TOWN_BOUNDS.y0,TOWN_BOUNDS.y1);
   if(blockedAtWorld(px,py))continue;
   if(!fallback)fallback={x:px,y:py};
   // 優先選邊距充足的空位，不落在建築與 NPC 之間的夾角口袋。
   if(townMargin(px,py)>=3){const d=Math.hypot(px-cx,py-cy);if(d<bd){bd=d;best={x:px,y:py};}}}
  if(best)return best;
 }
 if(fallback)return fallback;
 return {x:400,y:448};
}
/**
 * 主城移動求解：滑牆 + 脫困保證。
 * 先脫困推擠，再以小步分段移動；每段依序試全向、X 軸、Y 軸、
 * 左右偏轉 35°/70°（點擊目標在建築後方時沿牆滑行繞角），
 * 任一成功即前進，永遠不會貼牆停死。
 */
export function moveTownCollision(pos:{x:number;y:number},dx:number,dy:number,step:number):{x:number;y:number}{
 let p=nearestWalkableTown(pos.x,pos.y);
 const len=Math.hypot(dx,dy);if(len<1e-6||step<=0)return p;
 const ux=dx/len,uy=dy/len,total=step*Math.min(1,len);
 const tries:[number,number][]=[[ux,uy],[ux,0],[0,uy]];
 // 偏轉方向依前方暢通程度選邊（探測 8/16/24px），避免左右振盪回原地。
 const clearance=([tx,ty]:[number,number])=>[8,16,24,36].reduce((n,d)=>
  n+(blockedAtWorld(clampTown(p.x+tx*d,TOWN_BOUNDS.x0,TOWN_BOUNDS.x1),clampTown(p.y+ty*d,TOWN_BOUNDS.y0,TOWN_BOUNDS.y1))?0:1),0);
 // 偏轉角度由小到大（含 90° 純側滑貼牆繞角），同角度左右依暢通程度選邊。
 for(const deg of [35,60,80,90,115,140]){ // >90 僅在邊距改善時接受（夾角脫困）
  const pair:[number,number][]=[deg,-deg].map(d=>{const a=d*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   return [ux*c-uy*s,ux*s+uy*c] as [number,number];});
  pair.sort((a,b)=>clearance(b)-clearance(a)||b[0]-a[0]); // 同暢通固定偏東，選邊一致不振盪
  tries.push(...pair);
 }
 let remain=total;
 while(remain>0.01){
  const d=Math.min(4,remain);let moved=false;
  for(let ti=0;ti<tries.length;ti++){
   const [tx,ty]=tries[ti];
   const tl=Math.hypot(tx,ty);if(tl<0.25)continue; // 微小分量不算移動，避免擋住偏轉滑行
   const nx=clampTown(p.x+tx/tl*d,TOWN_BOUNDS.x0,TOWN_BOUNDS.x1),ny=clampTown(p.y+ty/tl*d,TOWN_BOUNDS.y0,TOWN_BOUNDS.y1);
   if(blockedAtWorld(nx,ny)||(Math.abs(nx-p.x)<=0.01&&Math.abs(ny-p.y)<=0.01))continue;
   // 偏轉滑行不得更貼近碰撞體（擦牆振盪來源）；全向/逐軸不受此限。
   if(ti>=3&&townMargin(nx,ny)<Math.min(townMargin(p.x,p.y),2)-0.5)continue;
   p={x:nx,y:ny};moved=true;break;
  }
  if(!moved)break;
  remain-=d;
 }
 return p;
}
/**
 * 主城格網尋路（A*，16px 格）：點擊目標在建築/噴泉另一側時繞行抵達，
 * 不再直線撞牆停死。回傳簡化後的路徑點（不含起點、含終點）。
 */
export function townPath(from:{x:number;y:number},to:{x:number;y:number}):{x:number;y:number}[]{
 const start=nearestWalkableTown(from.x,from.y),goal=nearestWalkableTown(to.x,to.y);
 const cell=16,x0=TOWN_BOUNDS.x0,y0=TOWN_BOUNDS.y0,nx=Math.floor((TOWN_BOUNDS.x1-x0)/cell)+1,ny=Math.floor((TOWN_BOUNDS.y1-y0)/cell)+1;
 const node=(i:number,j:number)=>({x:x0+i*cell,y:y0+j*cell});
 const si=Math.round((start.x-x0)/cell),sj=Math.round((start.y-y0)/cell);
 const gi=Math.round((goal.x-x0)/cell),gj=Math.round((goal.y-y0)/cell);
 const key=(i:number,j:number)=>j*nx+i;
 const open=new Map<number,number>([[key(si,sj),0]]);
 const came=new Map<number,number>(),gs=new Map<number,number>([[key(si,sj),0]]);
 const h=(i:number,j:number)=>Math.hypot(i-gi,j-gj)*cell;
 let found=-1;
 while(open.size){
  let cur=-1,best=1e18;
  for(const [k,f] of open)if(f<best){best=f;cur=k;}
  open.delete(cur);
  const ci=cur%nx,cj=Math.floor(cur/nx);
  if(ci===gi&&cj===gj){found=cur;break;}
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
   if(!di&&!dj)continue;
   const i=ci+di,j=cj+dj;if(i<0||j<0||i>=nx||j>=ny)continue;
   const p=node(i,j);if(blockedAtWorld(p.x,p.y))continue;
   if(di&&dj&&(blockedAtWorld(node(ci+di,cj).x,node(ci+di,cj).y)||blockedAtWorld(node(ci,cj+dj).x,node(ci,cj+dj).y)))continue;
   const g=(gs.get(cur)??1e18)+Math.hypot(di,dj)*cell,k=key(i,j);
   if(g<(gs.get(k)??1e18)){gs.set(k,g);came.set(k,cur);open.set(k,g+h(i,j));}
  }
 }
 if(found<0)return [goal];
 const pts:{x:number;y:number}[]=[];
 for(let k=found;k!==undefined;k=came.get(k) as number){
  pts.push(node(k%nx,Math.floor(k/nx)));
  if(k===key(si,sj))break;
 }
 pts.reverse();pts.push(goal);
 // 直線可達簡化：貪婪跳過中間點。
 const clear=(a:{x:number;y:number},b:{x:number;y:number})=>{
  const d=Math.hypot(b.x-a.x,b.y-a.y),n=Math.max(1,Math.ceil(d/6));
  for(let i=1;i<n;i++)if(blockedAtWorld(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;
  return true;
 };
 const out:{x:number;y:number}[]=[];let anchor=start;
 for(let i=0;i<pts.length;i++){
  if(i===pts.length-1||!clear(anchor,pts[i+1])){out.push(pts[i]);anchor=pts[i];}
 }
 return out;
}
/** 地圖座標下 35px 互動距離內的 NPC，沒有則 null（座標與舊版 near() 一致）。 */
export function nearestNpc(x:number,y:number){return npcs.find(n=>Math.hypot(n.x-x,n.y-y)<=35)??null;}
// 手繪主城小地圖（與 Phaser 主城背景同一張總圖縮放）：載入完成前用既有的
// 程式繪製當 fallback，絕不空白。模組層快取圖片，townUI 每次重繪不重載。
let mapImg:HTMLImageElement|null=null;let mapImgFailed=false;
function townMapImage(onReady:()=>void):HTMLImageElement|null{
 if(mapImg||mapImgFailed)return mapImg;
 try{
  const img=new Image();mapImg=img;
  img.onload=()=>{onReady();};img.onerror=()=>{mapImgFailed=true;mapImg=null;};
  img.src=(import.meta.env.BASE_URL??'/')+'assets/town/map.jpg';
 }catch{mapImgFailed=true;mapImg=null;}
 return mapImg;
}
// R1：小地圖改為唯讀顯示。玩家位置由主城世界（main.ts）每幀傳入，
// 小地圖只負責顯示玩家點與 NPC 點，不再是移動控制器（移動改點世界地面／方向鍵）。
let minimapPos={x:160,y:120};
export function setTownMinimapPos(x:number,y:number){minimapPos={x,y};}
export function townMap(root:HTMLElement){
 const canvas=document.createElement('canvas');canvas.width=320;canvas.height=220;canvas.style.cssText='width:100%;display:block';canvas.setAttribute('aria-label','主城小地圖');
 const c=canvas.getContext('2d')!;
 const drawFallback=()=>{c.fillStyle='#243e32';c.fillRect(0,0,320,220);for(let i=0;i<140;i++){c.fillStyle=hash2(i,7)>.5?'#2a4a38':'#1e3328';c.globalAlpha=.55;c.fillRect(Math.floor(hash2(i,7)*320),Math.floor(hash2(i,13)*220),2,2);}c.globalAlpha=1;for(let i=0;i<14;i++){const fx=hash2(i,21)*320,fy=hash2(i,29)*220;if(Math.abs(fy-120)<20||Math.abs(fx-160)<20)continue;c.fillStyle=['#e58bb1','#f2d06b','#b48be5'][i%3];c.beginPath();c.arc(fx,fy,2,0,7);c.fill();}c.fillStyle='#8a7f68';c.fillRect(0,105,320,30);c.fillRect(145,0,30,220);c.fillStyle='#b6a88b';c.fillRect(2,107,316,26);c.fillRect(147,2,26,216);for(let i=0;i<36;i++){c.fillStyle='#9a8f78';c.fillRect(Math.floor(hash2(i,41)*320),107+Math.floor(hash2(i,43)*26),3,2);}const trees=[[20,20],[300,200],[30,200],[295,25],[120,195]];for(const [tx,ty] of trees){c.fillStyle='#5d3d22';c.fillRect(tx-2,ty,4,8);c.fillStyle='#2f7a44';c.beginPath();c.arc(tx,ty-4,9,0,7);c.fill();c.fillStyle='#3f9a58';c.beginPath();c.arc(tx-3,ty-7,5,0,7);c.fill();}const roofs:Record<string,string>={'旅館／補給':'#b3543f','鐵匠鋪':'#5a6b7a','公會委託':'#4a6fa5','副本':'#6b4a8e','商店':'#c98a2e'};for(const n of npcs){const roof=roofs[n.name]??'#8a6b3f';c.fillStyle='#e8dcc0';c.fillRect(n.x-13,n.y-6,26,18);c.fillStyle=roof;c.beginPath();c.moveTo(n.x-15,n.y-6);c.lineTo(n.x,n.y-18);c.lineTo(n.x+15,n.y-6);c.closePath();c.fill();c.fillStyle='#5d3d22';c.fillRect(n.x-3,n.y+4,6,8);c.fillStyle='#ffe08a';c.fillRect(n.x-9,n.y-1,4,4);c.fillRect(n.x+5,n.y-1,4,4);}};
 const draw=()=>{const img=townMapImage(()=>{if(canvas.isConnected)draw();});if(img&&img.complete&&img.naturalWidth>0)c.drawImage(img,0,0,320,220);else drawFallback();for(const n of npcs){c.fillStyle='#fff';c.font='12px sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#1a2436';c.strokeText(n.name,n.x,n.y-22);c.fillText(n.name,n.x,n.y-22);}const p=minimapPos;c.fillStyle='#fff';c.beginPath();c.arc(p.x,p.y,9,0,Math.PI*2);c.fill();c.fillStyle='#83c9ed';c.beginPath();c.arc(p.x,p.y,7,0,Math.PI*2);c.fill();c.fillStyle='#1d4e6b';c.beginPath();c.arc(p.x,p.y,2.5,0,Math.PI*2);c.fill();};
 root.append(canvas);draw();
 // 位置變動才重畫（主城每幀呼叫 setTownMinimapPos，不需要每幀重繪整張圖）。
 let last={...minimapPos};let frame=0;
 let lastDraw=0;const tick=(t:number)=>{if(!canvas.isConnected)return;if(t-lastDraw>100&&(Math.abs(minimapPos.x-last.x)>.5||Math.abs(minimapPos.y-last.y)>.5)){lastDraw=t;last={...minimapPos};draw();}frame=requestAnimationFrame(tick);};
 frame=requestAnimationFrame(tick);void frame;
}
