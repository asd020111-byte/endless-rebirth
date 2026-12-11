import type {Appearance} from './domain';
import {HAIR_COLORS} from './characters';

// 髮型／臉型／眼睛圖層（2026-12-11 使用者要求立即實作）：
// 以現有角色圖為基底，疊加向量繪製的髮型輪廓（男女各 6 款）、臉型表情（6 款）、
// 眼睛（4 款）與髮色／膚色色調，創角預覽、角色面板與主城/副本角色共用同一繪製，
// 切換即有真實可見差別。GPT 圖層圖到貨後以同介面替換繪製內容即可。
// 角色幀 192×288 內容量測（男女 s idle body bbox x66-125,y93-227）：
// 頭部中心約 (95.5,122)、頭寬約 59。所有疊加位置必須由實際幀縮放推導，
// 不可寫死偏移——舊版寫死 y-45，行走幀 scale .5/y53 時臉浮在頭上約 15px。
export const HEAD_FRAME={w:192,h:288,cx:95.5,cy:122,headW:59};
export type FacingGroup='front'|'side'|'back';
export function facingGroup(dir:string):FacingGroup{
 return dir==='n'||dir==='ne'||dir==='nw'?'back':dir==='e'||dir==='w'?'side':'front';
}
// sprite origin (.5,1)、底邊在 bottomY、幀縮放 scale（squash 為縱向擠壓）時的頭部中心與頭寬。
export function headAnchorFromBottom(bottomY:number,scale:number,squash=1,frameH=HEAD_FRAME.h){
 // 臉中心距幀底邊：idle 288 高約 166、walk 230 高約 129，皆約幀高 0.565。
 // 必須傳實際幀高——walk 幀是 192×230，用 288 算臉會浮高約 18px。
 return {dy:-frameH*0.565*scale*squash,headW:HEAD_FRAME.headW*scale};
}
const SKIN_TINTS=['rgba(255,240,225,.18)','rgba(255,225,195,.10)','rgba(210,160,110,.16)','rgba(150,100,60,.22)'];
function shade(hex:number,f:number):string{
 const r=Math.min(255,Math.round(((hex>>16)&255)*f)),g=Math.min(255,Math.round(((hex>>8)&255)*f)),b=Math.min(255,Math.round((hex&255)*f));
 return `rgb(${r},${g},${b})`;
}
// 在 canvas 上以頭部中心 (cx,cy)、頭寬 w 繪製圖層。座標以 w 為單位縮放。
export function drawAppearanceOverlay(c:CanvasRenderingContext2D,body:'male'|'female',a:Appearance,cx:number,cy:number,w:number,mode:FacingGroup='front',hairOnly=false){
 const u=w/40; // 設計單位：頭寬 40
 c.save();c.translate(cx,cy);c.scale(u,u);
 const hair=HAIR_COLORS[a.hairColor]??HAIR_COLORS[0];
 const main=shade(hair,1),dark=shade(hair,.62),light=shade(hair,1.45);
 // 膚色色調（臉部；背面不畫臉）
 if(mode!=='back'&&!hairOnly){c.fillStyle=SKIN_TINTS[a.skin]??SKIN_TINTS[1];
  c.beginPath();c.ellipse(mode==='side'?6:0,2,mode==='side'?10:13,14,0,0,7);c.fill();}
 const cap=(top:number,side:number,fringe:number)=>{
  c.fillStyle=main;c.beginPath();
  c.moveTo(-16,side);c.quadraticCurveTo(-18,top-6,0,top-11);c.quadraticCurveTo(18,top-6,16,side);
  c.quadraticCurveTo(10,fringe+9,4,fringe+5);c.quadraticCurveTo(0,fringe+10,-5,fringe+5);
  c.quadraticCurveTo(-11,fringe+9,-16,side);c.closePath();c.fill();
  c.fillStyle=light;c.beginPath();c.ellipse(-6,top+3,7,3.4,-.5,0,7);c.fill();
 };
 const longSides=(len:number,wave=false)=>{
  c.fillStyle=main;
  for(const s of[-1,1]){c.beginPath();
   c.moveTo(s*13,-8);c.quadraticCurveTo(s*19,6,s*(wave?15:17),len);
   c.quadraticCurveTo(s*11,len+4,s*10,len-6);c.quadraticCurveTo(s*11,4,s*9,-6);c.closePath();c.fill();}
 };
 const ponytail=(x:number,y:number,len:number)=>{
  c.fillStyle=main;c.beginPath();
  c.moveTo(x-4,y);c.quadraticCurveTo(x+9,y+6,x+6,y+len);c.quadraticCurveTo(x+1,y+len+5,x-2,y+len-4);
  c.quadraticCurveTo(x-5,y+len*.5,x-4,y);c.closePath();c.fill();
  c.fillStyle=dark;c.beginPath();c.ellipse(x,y+1,4.4,3.2,0,0,7);c.fill();
 };
 const bun=(x:number,y:number,r:number)=>{
  c.fillStyle=main;c.beginPath();c.arc(x,y,r,0,7);c.fill();
  c.fillStyle=light;c.beginPath();c.arc(x-r*.3,y-r*.35,r*.42,0,7);c.fill();
 };
 if(body==='male'){
  switch(a.hair){
   case 0: cap(-15,2,-6);break; // 短髮
   case 1: // 蓬鬆短髮：尖刺輪廓
    c.fillStyle=main;c.beginPath();c.moveTo(-16,3);
    for(const [x,y] of [[-17,-8],[-11,-13],[-12,-19],[-4,-15],[-2,-21],[4,-15],[9,-20],[11,-13],[17,-10],[16,3],[9,-4],[3,-7],[-4,-4],[-10,-6]] as [number,number][])c.lineTo(x,y);
    c.closePath();c.fill();c.fillStyle=light;c.beginPath();c.ellipse(-5,-13,6,3,-.5,0,7);c.fill();break;
   case 2: longSides(30);cap(-15,0,-6);break; // 長髮
   case 3: cap(-14,1,-7);bun(0,-19,6);break; // 武士髻
   case 4: // 側分短髮：斜瀏海
    c.fillStyle=main;c.beginPath();c.moveTo(-16,3);c.quadraticCurveTo(-17,-15,0,-17);
    c.quadraticCurveTo(17,-15,16,1);c.quadraticCurveTo(6,-3,-6,-1);c.quadraticCurveTo(-13,1,-16,3);c.closePath();c.fill();
    c.strokeStyle=dark;c.lineWidth=1.6;c.beginPath();c.moveTo(-10,-13);c.quadraticCurveTo(2,-8,13,-4);c.stroke();break;
   case 5: cap(-15,1,-6);ponytail(14,-12,34);break; // 馬尾
   default: cap(-15,2,-6);
  }
 }else{
  switch(a.hair){
   case 0: cap(-15,12,-6);break; // 短髮（鮑伯）
   case 1: longSides(38);cap(-15,0,-6);break; // 長髮
   case 2: cap(-15,0,-6);ponytail(13,-15,40);break; // 馬尾
   case 3: cap(-15,0,-6);ponytail(-16,-10,32);ponytail(16,-10,32);break; // 雙馬尾（鏡像近似）
   case 4: longSides(40,true);cap(-15,0,-7); // 長捲髮：波浪側髮
    c.strokeStyle=dark;c.lineWidth=1.6;
    for(const s of[-1,1]){c.beginPath();c.moveTo(s*14,2);c.quadraticCurveTo(s*18,14,s*13,24);c.quadraticCurveTo(s*17,32,s*13,40);c.stroke();}break;
   case 5: longSides(34);cap(-15,-2,-7);bun(0,-19,7);break; // 公主頭
   default: cap(-15,2,-6);
  }
 }
 if(mode==='back'){
  // 背面：只畫後腦頭髮蓋住頭部，不顯示臉／眼睛／嘴。
  c.fillStyle=main;c.beginPath();
  c.moveTo(-16,10);c.quadraticCurveTo(-18,-14,0,-17);c.quadraticCurveTo(18,-14,16,10);
  c.quadraticCurveTo(10,16,0,15);c.quadraticCurveTo(-10,16,-16,10);c.closePath();c.fill();
  c.fillStyle=light;c.beginPath();c.ellipse(-6,-10,7,3.4,-.5,0,7);c.fill();
  c.strokeStyle=dark;c.lineWidth=1.4;
  for(const sx of[-9,-3,3,9]){c.beginPath();c.moveTo(sx,-13);c.quadraticCurveTo(sx+2,0,sx,13);c.stroke();}
  c.restore();return;
 }
 if(hairOnly){c.restore();return;} // 世界中只疊髮型輪廓/髮色，不疊臉型眼睛，避免人物崩壞；創角預覽才全疊。
 if(mode==='side'){c.translate(7,0);c.scale(.58,1);} // 側面：五官壓向朝向側（東向繪製，西向由呼叫端翻轉）
 // 臉型：眉毛角度／腮紅／嘴形（6 款）
 const faces=[
  {brow:-2.6,blush:.10,mouth:'line'},   // 堅毅
  {brow:.6,blush:.30,mouth:'smile'},   // 溫柔
  {brow:1.4,blush:.38,mouth:'open'},   // 活潑
  {brow:-3.4,blush:0,mouth:'flat'},    // 冷峻
  {brow:0,blush:.12,mouth:'soft'},     // 沉穩
  {brow:2.2,blush:.45,mouth:'grin'},   // 俏皮
 ];
 const f=faces[a.face]??faces[0];
 if(f.blush>0){c.fillStyle=`rgba(244,140,150,${f.blush})`;
  for(const s of[-1,1]){c.beginPath();c.ellipse(s*9.5,7,3.6,2.2,0,0,7);c.fill();}}
 c.strokeStyle=dark;c.lineWidth=1.7;c.lineCap='round';
 for(const s of[-1,1]){c.beginPath();c.moveTo(s*4,-1.5+f.brow*.4);c.lineTo(s*10,-1.5-f.brow*.4);c.stroke();}
 // 眼睛（4 款）
 const eyes=a.eyes??0;
 for(const s of[-1,1]){
  const ex=s*7,ey=3;
  if(eyes===3){ // 笑眼：彎弧
   c.strokeStyle='#2c2018';c.lineWidth=2;c.beginPath();c.arc(ex,ey+1,3.4,Math.PI*1.12,Math.PI*1.88);c.stroke();
  }else if(eyes===1){ // 杏眼
   c.fillStyle='#2c2018';c.beginPath();c.ellipse(ex,ey,3.4,2.3,s*.25,0,7);c.fill();
   c.fillStyle='#fff';c.beginPath();c.arc(ex+1,ey-.8,1,0,7);c.fill();
  }else if(eyes===2){ // 鳳眼：上挑眼線
   c.strokeStyle='#2c2018';c.lineWidth=2.1;c.beginPath();
   c.moveTo(ex-3.6*s,ey+1);c.quadraticCurveTo(ex,ey-2.6,ex+4.2*s,ey-2.2);c.stroke();
   c.fillStyle='#2c2018';c.beginPath();c.ellipse(ex,ey,2.2,2.6,0,0,7);c.fill();
  }else{ // 圓眼
   c.fillStyle='#2c2018';c.beginPath();c.arc(ex,ey,3,0,7);c.fill();
   c.fillStyle='#fff';c.beginPath();c.arc(ex+1.1,ey-1.1,1.1,0,7);c.fill();
  }
 }
 // 嘴
 c.strokeStyle='#9a5a4a';c.lineWidth=1.7;
 c.beginPath();
 if(f.mouth==='open'){c.fillStyle='#9a5a4a';c.ellipse(0,10.5,2.6,2.2,0,0,7);c.fill();}
 else if(f.mouth==='grin'){c.arc(0,8.6,4,Math.PI*.15,Math.PI*.85);c.stroke();}
 else if(f.mouth==='smile'){c.arc(0,8.2,3.4,Math.PI*.2,Math.PI*.8);c.stroke();}
 else if(f.mouth==='soft'){c.arc(0,8.8,2.6,Math.PI*.25,Math.PI*.75);c.stroke();}
 else{c.moveTo(-2.6,10.4);c.lineTo(2.6,10.4);c.stroke();}
 c.restore();
}
