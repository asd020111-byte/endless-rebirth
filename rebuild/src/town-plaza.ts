// 主城重做：空曠大廣場（容納單分流 50 人）、建築退邊緣、3D 感深度。
// 地面：中央寬闊石板廣場＋噴泉、透視石紋、草地邊緣、寬動線道路。
// 建築：立面＋屋頂＋側面陰影（假 3D 體積），腳底陰影，Y 軸遮擋。
import Phaser from 'phaser';

export const PLAZA={cx:400,cy:310,rx:300,ry:185,fountainR:52};
export const BUILDINGS=[
 {id:'inn',name:'旅館／補給',x:150,y:190,roof:'#b3543f',w:170,h:150},
 {id:'smith',name:'鐵匠鋪',x:650,y:190,roof:'#5a6b7a',w:170,h:150},
 {id:'guild',name:'公會委託',x:150,y:500,roof:'#4a6fa5',w:170,h:150},
 {id:'dungeon',name:'副本',x:650,y:500,roof:'#6b4a8e',w:170,h:150},
 {id:'shop',name:'商店',x:400,y:118,roof:'#c98a2e',w:190,h:150},
];

function canvas(scene:Phaser.Scene,key:string,w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
 if(scene.textures.exists(key))return key;
 const tex=scene.textures.createCanvas(key,w,h);if(!tex)return key;
 draw(tex.getContext());tex.refresh();return key;
}
const rng=(seed:number)=>{let a=seed;return()=>{a=(a*1103515245+12345)%2147483648;return a/2147483648;};};

export function plazaGroundTexture(scene:Phaser.Scene){
 return canvas(scene,'town-plaza-ground',1600,1200,c=>{
  const r=rng(20261211);
  // 草地底（邊緣）
  const g=c.createLinearGradient(0,0,0,1200);g.addColorStop(0,'#4e7d3c');g.addColorStop(1,'#3a632e');
  c.fillStyle=g;c.fillRect(0,0,1600,1200);
  for(let i=0;i<2600;i++){c.fillStyle=`rgba(${60+r()*50|0},${115+r()*45|0},55,${.25+r()*.4})`;
   c.fillRect(r()*1600,r()*1200,3+r()*5,2+r()*3);}
  // 寬動線道路（十字，透視收窄向遠方）
  c.fillStyle='#b8a37e';
  c.beginPath();c.moveTo(700,0);c.lineTo(900,0);c.lineTo(960,1200);c.lineTo(640,1200);c.closePath();c.fill();
  c.beginPath();c.moveTo(0,520);c.lineTo(1600,520);c.lineTo(1600,760);c.lineTo(0,760);c.closePath();c.fill();
  // 中央石板廣場（大橢圓，空曠）
  const cx=800,cy=620,rx=620,ry=380;
  const pg=c.createRadialGradient(cx,cy-80,80,cx,cy,rx);
  pg.addColorStop(0,'#c9b48c');pg.addColorStop(.75,'#b39d72');pg.addColorStop(1,'#967f56');
  c.fillStyle=pg;c.beginPath();c.ellipse(cx,cy,rx,ry,0,0,7);c.fill();
  // 石板透視紋：同心橢圓＋放射線（地面透視深度）
  c.strokeStyle='rgba(120,105,78,.45)';c.lineWidth=3;
  for(let i=1;i<=7;i++){c.beginPath();c.ellipse(cx,cy,rx*i/7,ry*i/7,0,0,7);c.stroke();}
  for(let i=0;i<28;i++){const a=i/28*Math.PI*2;
   c.beginPath();c.moveTo(cx+Math.cos(a)*70,cy+Math.sin(a)*44);
   c.lineTo(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry);c.stroke();}
  // 石板噪點
  for(let i=0;i<900;i++){const a=r()*Math.PI*2,d=Math.sqrt(r());
   c.fillStyle=`rgba(110,95,70,${.08+r()*.16})`;
   c.fillRect(cx+Math.cos(a)*rx*d,cy+Math.sin(a)*ry*d,4+r()*7,3+r()*4);}
  // 廣場邊緣石圈陰影（凹凸深度）
  c.strokeStyle='rgba(70,58,40,.55)';c.lineWidth=10;
  c.beginPath();c.ellipse(cx,cy+6,rx,ry,0,0,7);c.stroke();
  c.strokeStyle='rgba(240,230,205,.7)';c.lineWidth=4;
  c.beginPath();c.ellipse(cx,cy-3,rx,ry,0,0,7);c.stroke();
  // 噴泉水池（地面部分，立體柱另建物件）
  c.fillStyle='rgba(60,50,35,.35)';c.beginPath();c.ellipse(cx,cy+16,150,92,0,0,7);c.fill();
  c.fillStyle='#9a8f78';c.beginPath();c.ellipse(cx,cy,148,90,0,0,7);c.fill();
  c.fillStyle='#b7ab90';c.beginPath();c.ellipse(cx,cy-8,140,83,0,0,7);c.fill();
  const wg=c.createRadialGradient(cx-30,cy-30,10,cx,cy,130);
  wg.addColorStop(0,'#a8dcf0');wg.addColorStop(1,'#4a90b8');
  c.fillStyle=wg;c.beginPath();c.ellipse(cx,cy-10,124,72,0,0,7);c.fill();
  c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=3;
  for(let i=0;i<5;i++){c.beginPath();c.ellipse(cx,cy-10,30+i*22,17+i*13,0,0,7);c.stroke();}
  // 手繪質感層：草叢筆觸（避開廣場/道路）、小花、泥土碎石與車轍、石板逐塊明暗裂紋
  c.lineCap='round';
  for(let i=0;i<5200;i++){const x=r()*1600,y=r()*1200;
   const inPlaza=((x-cx)/rx)**2+((y-cy)/ry)**2<1.04;
   const onRoad=(x>630&&x<970)||(y>510&&y<770);
   if(inPlaza||onRoad)continue;
   c.strokeStyle=`rgba(${52+r()*46|0},${108+r()*52|0},52,${.5+r()*.5})`;c.lineWidth=2.4;
   const h=6+r()*9;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+2-r()*4,y-h*.6,x+4-r()*8,y-h);c.stroke();}
  for(let i=0;i<420;i++){const x=r()*1600,y=r()*1200;
   if(((x-cx)/rx)**2+((y-cy)/ry)**2<1.05)continue;
   c.fillStyle=['#f2d06b','#e58bb1','#f5f0dc','#b48be5'][i%4];c.globalAlpha=.85;
   c.beginPath();c.arc(x,y,2.6+r()*2.2,0,7);c.fill();c.globalAlpha=1;}
  for(let i=0;i<2600;i++){const vert=r()>.45;
   const x=vert?660+r()*280:r()*1600, y=vert?r()*1200:535+r()*210;
   if(((x-cx)/rx)**2+((y-cy)/ry)**2<1)continue;
   c.fillStyle=`rgba(${130+r()*60|0},${108+r()*44|0},78,${.25+r()*.45})`;
   c.beginPath();c.ellipse(x,y,2+r()*5,1.6+r()*3,r()*3,0,7);c.fill();}
  c.strokeStyle='rgba(120,98,70,.35)';c.lineWidth=7;
  for(const dx of [-72,72]){c.beginPath();c.moveTo(800+dx,0);c.lineTo(800+dx*1.35,1200);c.stroke();}
  for(let ring=0;ring<7;ring++)for(let i=0;i<44;i++){
   const a0=i/44*Math.PI*2,a1=(i+1)/44*Math.PI*2;
   const r0=ring/7,r1=(ring+1)/7;
   c.fillStyle=(ring+i)%2?`rgba(255,246,222,${.05+r()*.1})`:`rgba(105,90,64,${.05+r()*.12})`;
   c.beginPath();
   c.ellipse(cx,cy,rx*r1,ry*r1,0,a0,a1);c.ellipse(cx,cy,rx*r0,ry*r0,0,a1,a0,true);
   c.closePath();c.fill();}
  c.strokeStyle='rgba(110,95,70,.4)';c.lineWidth=1.6;
  for(let i=0;i<130;i++){const a=r()*Math.PI*2,d=.18+Math.sqrt(r())*.8;
   const x=cx+Math.cos(a)*rx*d,y=cy+Math.sin(a)*ry*d;
   c.beginPath();c.moveTo(x,y);c.lineTo(x+10-r()*20,y+4-r()*8);c.stroke();}
 });
}

export function fountainTexture(scene:Phaser.Scene){
 return canvas(scene,'town-fountain',220,240,c=>{
  // 中央石柱＋上層水盤＋水花（立體物件，Y 遮擋）
  c.fillStyle='rgba(40,45,30,.35)';c.beginPath();c.ellipse(110,228,72,14,0,0,7);c.fill();
  c.fillStyle='#8f8672';c.fillRect(98,120,24,104);
  c.fillStyle='#a79d86';c.fillRect(98,120,10,104);
  c.fillStyle='#9a8f78';c.beginPath();c.ellipse(110,122,62,20,0,0,7);c.fill();
  c.fillStyle='#7fc4e8';c.beginPath();c.ellipse(110,118,54,16,0,0,7);c.fill();
  c.fillStyle='#8f8672';c.fillRect(103,62,14,58);
  c.fillStyle='#9a8f78';c.beginPath();c.ellipse(110,64,34,11,0,0,7);c.fill();
  c.fillStyle='#a8dcf0';c.beginPath();c.ellipse(110,61,28,9,0,0,7);c.fill();
  c.fillStyle='#cfeefc';c.beginPath();c.ellipse(110,40,7,20,0,0,7);c.fill();
  c.strokeStyle='rgba(180,225,250,.85)';c.lineWidth=3;c.lineCap='round';
  for(const dx of [-46,-28,28,46]){c.beginPath();c.moveTo(110+dx*.4,66);
   c.quadraticCurveTo(110+dx,92,110+dx*1.25,116);c.stroke();}
  for(const dx of [-16,16]){c.beginPath();c.moveTo(110+dx*.3,44);
   c.quadraticCurveTo(110+dx,54,110+dx*1.6,60);c.stroke();}
 });
}

export function buildingTexture(scene:Phaser.Scene,id:string,roof:string){
 return canvas(scene,'town-bld-'+id,340,320,c=>{
  const r=rng(id.length*7919+13);
  // 側面牆（右側，暗面＝體積感）
  c.fillStyle='#c9b894';
  c.beginPath();c.moveTo(268,120);c.lineTo(322,92);c.lineTo(322,262);c.lineTo(268,292);c.closePath();c.fill();
  c.fillStyle='rgba(90,70,45,.35)';
  c.beginPath();c.moveTo(268,120);c.lineTo(322,92);c.lineTo(322,262);c.lineTo(268,292);c.closePath();c.fill();
  // 正面牆
  const wg=c.createLinearGradient(0,110,0,300);wg.addColorStop(0,'#f0e2c4');wg.addColorStop(1,'#ddc9a2');
  c.fillStyle=wg;c.fillRect(38,118,230,174);
  // 木樑
  c.fillStyle='#7a5636';
  c.fillRect(38,118,230,12);c.fillRect(38,196,230,9);c.fillRect(38,282,230,10);
  c.fillRect(38,118,11,174);c.fillRect(257,118,11,174);c.fillRect(147,118,10,174);
  // 屋頂（正面坡＋側面坡＋屋脊高光）
  c.fillStyle=roof;
  c.beginPath();c.moveTo(18,122);c.lineTo(92,38);c.lineTo(214,38);c.lineTo(288,122);c.closePath();c.fill();
  c.fillStyle='rgba(0,0,0,.28)';
  c.beginPath();c.moveTo(214,38);c.lineTo(272,14);c.lineTo(340,96);c.lineTo(288,122);c.closePath();c.fill();
  c.strokeStyle='rgba(60,40,25,.4)';c.lineWidth=2;
  for(let i=0;i<5;i++){const y=58+i*15;c.beginPath();c.moveTo(48+i*6,y+34);c.lineTo(262-i*6,y+34);c.stroke();}
  c.fillStyle='rgba(255,240,210,.5)';c.fillRect(88,34,130,7);
  // 門＋窗（暖光）
  c.fillStyle='#5d3d22';c.fillRect(128,212,50,80);
  c.fillStyle='#7a5636';c.fillRect(134,218,38,74);
  c.fillStyle='#ffd98a';c.beginPath();c.arc(166,254,4,0,7);c.fill();
  for(const wx of [62,204]){c.fillStyle='#6b4a2c';c.fillRect(wx,140,44,48);
   c.fillStyle='#ffe6a8';c.fillRect(wx+5,145,34,38);
   c.fillStyle='#6b4a2c';c.fillRect(wx+20,145,4,38);c.fillRect(wx+5,162,34,4);}
  // 招牌板
  c.fillStyle='#8a6b42';c.fillRect(108,176,90,26);
  c.strokeStyle='#5d4526';c.lineWidth=3;c.strokeRect(108,176,90,26);
  // 牆面噪點
  for(let i=0;i<120;i++){c.fillStyle=`rgba(140,115,80,${.06+r()*.12})`;
   c.fillRect(40+r()*226,122+r()*166,4+r()*6,3+r()*4);}
  // 手繪質感：屋瓦逐列明暗＋描邊、石砌基座、門前遮陽棚、牆腳陰影
  c.lineCap='round';
  for(let row=0;row<6;row++){const y=52+row*13,w0=66-row*8;
   for(let x=w0;x<268-row*2;x+=17){
    c.fillStyle=(row+(x/17|0))%2?'rgba(255,244,218,.16)':'rgba(40,26,16,.16)';
    c.beginPath();c.arc(x+8,y+12,8.5,0,Math.PI);c.fill();
    c.strokeStyle='rgba(56,38,24,.45)';c.lineWidth=1.8;
    c.beginPath();c.arc(x+8,y+12,8.5,0,Math.PI);c.stroke();}}
  c.strokeStyle='rgba(66,44,26,.75)';c.lineWidth=4;
  c.beginPath();c.moveTo(18,122);c.lineTo(92,38);c.lineTo(214,38);c.lineTo(288,122);c.stroke();
  c.fillStyle='#9a8d76';c.fillRect(34,284,238,18);
  for(let x=38;x<264;x+=30){c.fillStyle=(x/30|0)%2?'rgba(255,248,228,.2)':'rgba(70,58,40,.22)';
   c.fillRect(x,286,26,14);c.strokeStyle='rgba(80,66,46,.6)';c.lineWidth=2;c.strokeRect(x,286,26,14);}
  for(let i=0;i<6;i++){c.fillStyle=i%2?'#e8dcc2':'#b3543f';
   c.beginPath();const x=112+i*15;c.moveTo(x,206);c.lineTo(x+15,206);c.lineTo(x+19,224);c.lineTo(x-4,224);c.closePath();c.fill();}
  c.strokeStyle='rgba(90,60,36,.6)';c.lineWidth=2;c.strokeRect(108,204,96,22);
  const shg=c.createLinearGradient(0,250,0,302);shg.addColorStop(0,'rgba(80,60,36,0)');shg.addColorStop(1,'rgba(80,60,36,.34)');
  c.fillStyle=shg;c.fillRect(38,250,230,52);
  c.strokeStyle='rgba(96,68,40,.55)';c.lineWidth=3;c.strokeRect(38,118,230,174);
 });
}
