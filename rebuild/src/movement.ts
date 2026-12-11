// R2 移動輸入：點擊走過去／按住移動／虛擬搖桿（＋鍵盤保留）。
// 純邏輯與 DOM 搖桿分開，純函式可單元測試；主城與副本共用同一套。
export type Vec={x:number;y:number};
export const ZERO:Vec={x:0,y:0};
export function clampVec(v:Vec,max=1):Vec{const n=Math.hypot(v.x,v.y);return n>max?{x:v.x/n*max,y:v.y/n*max}:v;}
/** 搖桿向量：dx/dy 為相對搖桿中心的像素位移，radius 為搖桿半徑；死區內回零。 */
export function joystickVector(dx:number,dy:number,radius:number,deadzone=.18):Vec{
 if(radius<=0)return {...ZERO};
 const v=clampVec({x:dx/radius,y:dy/radius});
 return Math.hypot(v.x,v.y)<deadzone?{...ZERO}:v;
}
/** 手勢分類：短按小位移＝點擊（走過去）；按住或拖曳＝按住移動。 */
export function classifyGesture(durationMs:number,distPx:number):'click'|'hold'{
 return durationMs<260&&distPx<14?'click':'hold';
}
/** 按住移動向量：由玩家螢幕位置指向按住點，距離越遠速度越快（上限 1）。 */
export function holdVector(playerScreen:Vec,pointer:Vec,fullDist=90):Vec{
 const dx=pointer.x-playerScreen.x,dy=pointer.y-playerScreen.y;
 const d=Math.hypot(dx,dy);
 if(d<10)return {...ZERO};
 const m=Math.min(1,d/fullDist);
 return {x:dx/d*m,y:dy/d*m};
}
/** 浮動搖桿：按住任意處為搖桿中心，人物往拖曳的相對方向移動（不是往按住位置走）。 */
export function floatingVector(down:Vec,current:Vec,radius=60):Vec{
 return joystickVector(current.x-down.x,current.y-down.y,radius,.12);
}
/**
 * 四種輸入合成，優先序：虛擬搖桿 > 按住 > 鍵盤 > 點擊目標。
 * 任一手動輸入出現即取消點擊目標（由呼叫端清掉 target）。
 */
export function resolveInput(o:{joystick:Vec;hold:Vec;keys:Vec;clickTarget:Vec|null;pos:Vec}):Vec{
 if(Math.hypot(o.joystick.x,o.joystick.y)>.01)return clampVec(o.joystick);
 if(Math.hypot(o.hold.x,o.hold.y)>.01)return clampVec(o.hold);
 if(Math.hypot(o.keys.x,o.keys.y)>.01)return clampVec(o.keys);
 if(o.clickTarget){
  const dx=o.clickTarget.x-o.pos.x,dy=o.clickTarget.y-o.pos.y,d=Math.hypot(dx,dy);
  if(d>4)return {x:dx/d,y:dy/d};
 }
 return {...ZERO};
}
export function arrived(pos:Vec,target:Vec|null,r=4):boolean{
 return !target||Math.hypot(target.x-pos.x,target.y-pos.y)<=r;
}

/** 虛擬搖桿 DOM 元件（左下角固定，不擋重要 HUD）。 */
export class VirtualJoystick{
 root=document.createElement('div');
 private knob=document.createElement('div');
 vector:Vec={...ZERO};
 private pointerId:number|null=null;
 constructor(){
  this.root.id='virtual-joystick';
  this.root.setAttribute('aria-label','虛擬搖桿');
  this.knob.className='vj-knob';
  this.root.append(this.knob);
  const R=42;
  const setFromEvent=(e:PointerEvent)=>{
   const r=this.root.getBoundingClientRect();
   const cx=r.left+r.width/2,cy=r.top+r.height/2;
   let dx=e.clientX-cx,dy=e.clientY-cy;
   const d=Math.hypot(dx,dy);
   if(d>R){dx=dx/d*R;dy=dy/d*R;}
   this.knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
   this.vector=joystickVector(dx,dy,R);
  };
  const release=(e:PointerEvent)=>{
   if(this.pointerId!==e.pointerId)return;
   this.pointerId=null;this.vector={...ZERO};
   this.knob.style.transform='translate(-50%,-50%)';
   this.root.classList.remove('active');
  };
  this.root.addEventListener('pointerdown',e=>{
   e.preventDefault();e.stopPropagation();
   this.pointerId=e.pointerId;
   this.root.setPointerCapture(e.pointerId);
   this.root.classList.add('active');
   setFromEvent(e);
  });
  this.root.addEventListener('pointermove',e=>{
   if(this.pointerId!==e.pointerId)return;
   e.preventDefault();setFromEvent(e);
  });
  this.root.addEventListener('pointerup',release);
  this.root.addEventListener('pointercancel',release);
  document.body.append(this.root);
 }
 setVisible(v:boolean){
  this.root.hidden=!v;
  if(!v&&this.pointerId!==null){this.pointerId=null;this.vector={...ZERO};this.knob.style.transform='translate(-50%,-50%)';this.root.classList.remove('active');}
 }
}
