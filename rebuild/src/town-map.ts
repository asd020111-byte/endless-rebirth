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
export function blockedAt(x:number,y:number):boolean{return townBlocked.some(b=>x>=b.x0&&x<=b.x1&&y>=b.y0&&y<=b.y1);}
// 手繪主城小地圖（與 Phaser 主城背景同一張總圖縮放）：載入完成前用既有的
// 程式繪製當 fallback，絕不空白。模組層快取圖片，townUI 每次重繪不重載。
let mapImg:HTMLImageElement|null=null;let mapImgFailed=false;
function townMapImage(onReady:()=>void):HTMLImageElement|null{
 if(mapImg||mapImgFailed)return mapImg;
 try{
  const img=new Image();mapImg=img;
  img.onload=()=>{onReady();};img.onerror=()=>{mapImgFailed=true;mapImg=null;};
  img.src=(import.meta.env.BASE_URL??'/')+'assets/town/map.png';
 }catch{mapImgFailed=true;mapImg=null;}
 return mapImg;
}
export function townMap(root:HTMLElement,open:(name:string)=>void){const canvas=document.createElement('canvas');canvas.width=320;canvas.height=220;canvas.style.cssText='width:100%;max-width:420px;touch-action:none;display:block';canvas.tabIndex=0;canvas.setAttribute('aria-label','主城地圖');const c=canvas.getContext('2d')!,p={x:160,y:120};const hint=document.createElement('p'),interact=document.createElement('button');interact.textContent='與附近NPC互動';const near=()=>npcs.find(n=>Math.hypot(n.x-p.x,n.y-p.y)<=35);
const drawFallback=()=>{c.fillStyle='#243e32';c.fillRect(0,0,320,220);for(let i=0;i<140;i++){c.fillStyle=hash2(i,7)>.5?'#2a4a38':'#1e3328';c.globalAlpha=.55;c.fillRect(Math.floor(hash2(i,7)*320),Math.floor(hash2(i,13)*220),2,2);}c.globalAlpha=1;for(let i=0;i<14;i++){const fx=hash2(i,21)*320,fy=hash2(i,29)*220;if(Math.abs(fy-120)<20||Math.abs(fx-160)<20)continue;c.fillStyle=['#e58bb1','#f2d06b','#b48be5'][i%3];c.beginPath();c.arc(fx,fy,2,0,7);c.fill();}c.fillStyle='#8a7f68';c.fillRect(0,105,320,30);c.fillRect(145,0,30,220);c.fillStyle='#b6a88b';c.fillRect(2,107,316,26);c.fillRect(147,2,26,216);for(let i=0;i<36;i++){c.fillStyle='#9a8f78';c.fillRect(Math.floor(hash2(i,41)*320),107+Math.floor(hash2(i,43)*26),3,2);}const trees=[[20,20],[300,200],[30,200],[295,25],[120,195]];for(const [tx,ty] of trees){c.fillStyle='#5d3d22';c.fillRect(tx-2,ty,4,8);c.fillStyle='#2f7a44';c.beginPath();c.arc(tx,ty-4,9,0,7);c.fill();c.fillStyle='#3f9a58';c.beginPath();c.arc(tx-3,ty-7,5,0,7);c.fill();}const roofs:Record<string,string>={'旅館／補給':'#b3543f','鐵匠鋪':'#5a6b7a','公會委託':'#4a6fa5','副本':'#6b4a8e','商店':'#c98a2e'};for(const n of npcs){const roof=roofs[n.name]??'#8a6b3f';c.fillStyle='#e8dcc0';c.fillRect(n.x-13,n.y-6,26,18);c.fillStyle=roof;c.beginPath();c.moveTo(n.x-15,n.y-6);c.lineTo(n.x,n.y-18);c.lineTo(n.x+15,n.y-6);c.closePath();c.fill();c.fillStyle='#5d3d22';c.fillRect(n.x-3,n.y+4,6,8);c.fillStyle='#ffe08a';c.fillRect(n.x-9,n.y-1,4,4);c.fillRect(n.x+5,n.y-1,4,4);}};
const draw=()=>{const img=townMapImage(()=>{if(canvas.isConnected)draw();});if(img&&img.complete&&img.naturalWidth>0)c.drawImage(img,0,0,320,220);else drawFallback();for(const n of npcs){c.fillStyle='#fff';c.font='12px sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#1a2436';c.strokeText(n.name,n.x,n.y-22);c.fillText(n.name,n.x,n.y-22);}c.fillStyle='#fff';c.beginPath();c.arc(p.x,p.y,9,0,Math.PI*2);c.fill();c.fillStyle='#83c9ed';c.beginPath();c.arc(p.x,p.y,7,0,Math.PI*2);c.fill();c.fillStyle='#1d4e6b';c.beginPath();c.arc(p.x,p.y,2.5,0,Math.PI*2);c.fill();const n=near();hint.textContent=n?'附近：'+n.name:'點擊地圖或方向鍵移動';interact.disabled=!n;canvas.dataset.px=String(Math.round(p.x));canvas.dataset.py=String(Math.round(p.y));};let target={...p};let frame=0;const tick=()=>{if(!canvas.isConnected)return;const d=Math.hypot(target.x-p.x,target.y-p.y);if(d>1){p.x+=(target.x-p.x)*Math.min(1,3/d);p.y+=(target.y-p.y)*Math.min(1,3/d);draw();frame=requestAnimationFrame(tick);}else{p.x=target.x;p.y=target.y;draw();frame=0;}};const move=(x:number,y:number)=>{const tx=Math.max(10,Math.min(310,x)),ty=Math.max(10,Math.min(210,y));if(blockedAt(tx,ty))return;target={x:tx,y:ty};if(!frame)frame=requestAnimationFrame(tick);};canvas.onpointerdown=e=>{const b=canvas.getBoundingClientRect();move((e.clientX-b.left)*320/b.width,(e.clientY-b.top)*220/b.height);canvas.focus();};canvas.onkeydown=e=>{const d:Record<string,number[]>={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]};if(d[e.key]){e.preventDefault();move(p.x+d[e.key][0],p.y+d[e.key][1]);}if(e.key==='Enter')interact.click();};interact.onclick=()=>{const n=near();if(n)open(n.name);};root.append(canvas,hint,interact);draw();}
