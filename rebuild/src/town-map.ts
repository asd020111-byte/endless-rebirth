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
export function blockedAtWorld(x:number,y:number):boolean{
 // 世界放大後只擋建築本體與噴泉，廣場外草原/道路皆可走（50 人活動範圍）。
 // 噴泉水池視覺半徑約 90 世界px，碰撞橢圓須涵蓋水池，角色不得站進水裡。
 if(Math.hypot((x-400)/94,(y-310)/96)<=1)return true;
 const houses=[[150,190],[650,190],[150,500],[650,500],[400,118]];
 if(houses.some(([hx,hy])=>Math.abs(x-hx)<68&&y>hy-108&&y<hy+10))return true;
 // 路燈/樹木/灌木/岩石/NPC 碰撞圈（與 world3d 物件位置一致），繞行不穿模。
 const props:[number,number,number][]=[[300,250,15],[500,250,15],[300,390,15],[500,390,15],
  [60,90,20],[740,80,20],[70,540,20],[735,545,20],[210,330,16],[590,330,16],[120,410,16],[680,410,16],
  [650,214,17],[400,142,17]];
 return props.some(([px,py,r])=>Math.hypot(x-px,y-py)<r);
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
