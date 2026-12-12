import {describe,it,expect} from 'vitest';
import {worldTo3D,worldFrom3D,frustumHeight,groundScreenScale,depthOf,contactShadow,TOWN_K,DUNGEON_K} from './coords';
import {DUNGEON_PROPS,pushOutOfProps} from './dungeon-props';

describe('座標一致性（單一世界座標權威）',()=>{
 it('投影往返恆等：世界->3D->世界 不漂移（主城/副本/任意點）',()=>{
  for(const K of [TOWN_K,DUNGEON_K])
   for(const [x,y] of [[400,300],[168,300],[0,0],[-2100,-1550],[3060,2285],[650,500]]){
    const p=worldTo3D(x,y,K),back=worldFrom3D(p.x,p.z,K);
    expect(back.x).toBeCloseTo(x,6);expect(back.y).toBeCloseTo(y,6);
   }
 });
 it('3D 地面螢幕尺度 = Phaser zoom，X/Y 同尺度（直向/橫向/任意 zoom）',()=>{
  for(const [viewH,zoom,K] of [[844,2.22,DUNGEON_K],[844,1.62,TOWN_K],[390,1.2,DUNGEON_K],[844,4.4,DUNGEON_K],[1080,1.9,TOWN_K]]){
   const s=groundScreenScale(viewH,frustumHeight(viewH,zoom,K),K);
   expect(s.x).toBeCloseTo(zoom,6);
   expect(s.y).toBeCloseTo(zoom,6);
  }
 });
 it('深度依腳底 Y 單調：越南越前面',()=>{
  expect(depthOf(200)).toBeLessThan(depthOf(300));
  expect(depthOf(300)).toBeLessThan(depthOf(400));
 });
 it('物件佔地不可進入：任意點推擠後不在任一碰撞圓內',()=>{
  for(const prop of DUNGEON_PROPS.filter(p=>p.r>0)){
   for(const [dx,dy] of [[0,0],[3,0],[-4,3],[0,-5],[6,6]]){
    const pt={x:prop.x+dx,y:prop.y+dy};
    pushOutOfProps(pt,8);
    // 推擠後與該物件距離 >= 碰撞半徑+身體半徑（或被鄰近物件再推開只會更遠）
    expect(Math.hypot(pt.x-prop.x,pt.y-prop.y)).toBeGreaterThanOrEqual(prop.r+8-0.01);
   }
  }
 });
 it('接觸影小而貼腳：寬不超過身寬、高為寬的三分之一上下',()=>{
  for(const w of [20,28,36,60]){
   const s=contactShadow(w);
   expect(s.w).toBeLessThanOrEqual(w);
   expect(s.h).toBeLessThan(s.w*0.5);
   expect(s.h).toBeGreaterThan(0);
  }
 });
});
