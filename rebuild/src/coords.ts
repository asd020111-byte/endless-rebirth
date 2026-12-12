// 單一世界座標權威（2026-12-12 座標根治）：
// 玩家/怪物/NPC/掉落/寶箱/物件碰撞/深度排序全部使用同一套世界 X/Y（單位=世界 px，
// 原點中心 400,300）。Phaser 2D sprite 腳底點 = 世界座標；Three.js 3D 地面與物件
// 由同一座標經 worldTo3D 投影，禁止各系統各自偏移/平滑/縮放。
//
// 舊版根因：副本 3D 相機距離寫死 46、Phaser zoom 卻隨螢幕變化，3D 地面每世界 px
// 只移動約 0.7 螢幕 px、2D 角色移動 2.22 螢幕 px，相差約 3 倍——離畫面中心越遠
// 3D 物件與 2D 碰撞/腳底偏差越大，看起來站在石柱/樹冠上、影子與腳分離。
// 新版：正交相機（線性投影，無透視非線性）+ frustum 依 Phaser zoom 校準 +
// Z 軸補償 1/sin(pitch)，使 3D 地面點與 2D sprite 腳底點在螢幕上重合。
export const WORLD_ORIGIN={x:400,y:300};
/** 世界 px -> 3D 單位（場景縮放 K 另乘：主城 2.3、副本 1）。 */
export const UNITS_PER_PX=1/28;
/** 3D 相機俯角（弧度，自水平面起算）。 */
export const CAM_PITCH=0.95;
/** 地面 Z 軸在螢幕上的壓縮率 sin(pitch)；位置需除以它補償，Y 方向才與 X 同尺度。 */
export const Z_COMP=1/Math.sin(CAM_PITCH);
export const TOWN_K=2.3;
export const DUNGEON_K=1;

/** 世界座標 -> 3D 地面座標（x 右、z 向南）。K 為場景縮放。 */
export function worldTo3D(x:number,y:number,K:number):{x:number;z:number}{
 return {x:(x-WORLD_ORIGIN.x)*UNITS_PER_PX*K,z:(y-WORLD_ORIGIN.y)*UNITS_PER_PX*K*Z_COMP};
}
/** 3D 地面座標 -> 世界座標（worldTo3D 的逆運算，往返必須恆等）。 */
export function worldFrom3D(x:number,z:number,K:number):{x:number;y:number}{
 return {x:x/(UNITS_PER_PX*K)+WORLD_ORIGIN.x,y:z/(UNITS_PER_PX*K*Z_COMP)+WORLD_ORIGIN.y};
}
/**
 * 正交相機 frustum 高度（3D 單位）：使 3D 地面每世界 px 的螢幕位移
 * 恰等於 Phaser zoom（X 軸），Y 軸經 Z_COMP 補償後同尺度。
 * 推導：螢幕 px/3D單位 = viewH/frustumH；每世界 px = 該值 * UNITS_PER_PX*K = phaserZoom。
 */
export function frustumHeight(viewH:number,phaserZoom:number,K:number):number{
 return viewH*UNITS_PER_PX*K/Math.max(0.01,phaserZoom);
}
/** 給定 frustum 下 3D 地面點的螢幕尺度（螢幕 px / 世界 px），X 與 Y 必須相等。 */
export function groundScreenScale(viewH:number,frustumH:number,K:number):{x:number;y:number}{
 const perUnit=viewH/frustumH;
 return {x:perUnit*UNITS_PER_PX*K,y:perUnit*UNITS_PER_PX*K*Z_COMP*Math.sin(CAM_PITCH)};
}
/** 深度排序唯一規則：依腳底世界 Y，越南（越大）越前面。 */
export function depthOf(footY:number):number{return footY*0.01;}
/** 接觸影尺寸（世界 px）：小而貼腳，寬約身寬、永遠在腳底正下方。 */
export function contactShadow(bodyW:number):{w:number;h:number}{
 return {w:Math.max(10,bodyW*0.72),h:Math.max(4,bodyW*0.24)};
}
