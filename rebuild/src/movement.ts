// 移動輸入：短點走過去／浮動搖桿拖曳（＋鍵盤保留）。
// 純邏輯與 DOM 搖桿分開，純函式可單元測試；主城與副本共用同一套。
export type Vec={x:number;y:number};
export const ZERO:Vec={x:0,y:0};
export function clampVec(v:Vec,max=1):Vec{const n=Math.hypot(v.x,v.y);return n>max?{x:v.x/n*max,y:v.y/n*max}:v;}
/**
 * 方向正規化（2026-12-13 移速統一）：所有移動方式只取方向、大小恆為 1，
 * 實際速度一律 = derivedStats.moveSpeed（px/s），移速屬性一致生效。
 * 舊版搖桿類比大小（拖 30px 只有半速）＋主城加速平滑，點擊卻全速直驅，
 * 造成「點擊移動速度跟搖桿不一樣」。點擊僅在接近目標最後 24px 煞車停穩。
 */
export function unitVec(v:Vec):Vec{const n=Math.hypot(v.x,v.y);return n>.01?{x:v.x/n,y:v.y/n}:{...ZERO};}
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
 void fullDist;return {x:dx/d,y:dy/d}; // 全速方向，與點擊/搖桿/鍵盤同一速度
}
/** 浮動搖桿：按住任意處為搖桿中心，人物往拖曳的相對方向移動（不是往按住位置走）。 */
export function floatingVector(down:Vec,current:Vec,radius=60):Vec{
 // 超過死區即全速（方向正規化），拖曳距離不再決定速度，與點擊移動同速。
 return unitVec(joystickVector(current.x-down.x,current.y-down.y,radius,.12));
}
/**
 * 輸入合成，優先序：浮動搖桿 > 鍵盤 > 點擊目標。
 * 任一手動輸入出現即取消點擊目標（由呼叫端清掉 target）。
 */
export function resolveInput(o:{joystick:Vec;hold:Vec;keys:Vec;clickTarget:Vec|null;pos:Vec}):Vec{
 if(Math.hypot(o.joystick.x,o.joystick.y)>.01)return unitVec(o.joystick);
 if(Math.hypot(o.hold.x,o.hold.y)>.01)return unitVec(o.hold);
 if(Math.hypot(o.keys.x,o.keys.y)>.01)return unitVec(o.keys);
 if(o.clickTarget)return clickVelocity(o.pos,o.clickTarget);
 return {...ZERO};
}
export function arrived(pos:Vec,target:Vec|null,r=4):boolean{
 return !target||Math.hypot(target.x-pos.x,target.y-pos.y)<=r;
}

// 左下固定搖桿已移除（2026-12-12 使用者要求）：只保留浮動搖桿＋點擊＋鍵盤。

/**
 * 點擊移動煞車（2026-12-12 亂飄根治）：接近目標時速度依距離線性衰減，
 * 速度平滑（主城 vel lerp／副本 battle.vel）不再過衝目標後反向繞圈。
 * 距離 >=24 全速、<=6 停止；中間等比例減速，停點精準不漂移。
 */
export function clickVelocity(pos:Vec,target:Vec):Vec{
 const dx=target.x-pos.x,dy=target.y-pos.y,d=Math.hypot(dx,dy);
 if(d<=6)return {...ZERO};
 const m=Math.min(1,d/24);
 return {x:dx/d*m,y:dy/d*m};
}
