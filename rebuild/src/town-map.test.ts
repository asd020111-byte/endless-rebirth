import {describe,it,expect} from 'vitest';
import {blockedAt,blockedAtWorld,mapToWorld,moveTownCollision,nearestNpc,nearestNpcPoint,nearestWalkableTown,NPC_POINTS,npcs,TOWN_BOUNDS,townPath,townBlocked,worldToMap} from './town-map';
import {validate,type Manifest} from './art';
import manifestJson from '../public/assets/manifest.json';
const manifest=manifestJson as unknown as Manifest;
describe('town map art',()=>{
 it('npc positions are unchanged (5 buildings, interaction points)',()=>{
  expect(npcs).toEqual([
   {name:'旅館／補給',x:65,y:65},
   {name:'鐵匠鋪',x:255,y:65},
   {name:'公會委託',x:65,y:175},
   {name:'副本',x:255,y:175},
   {name:'商店',x:160,y:35},
  ]);
 });
 it('river on the left edge is blocked',()=>{
  expect(blockedAt(10,100)).toBe(true);
  expect(blockedAt(29,10)).toBe(true);
  expect(blockedAt(31,100)).toBe(false);
 });
 it('each house body is blocked but its surroundings stay walkable',()=>{
  for(const n of npcs)expect(blockedAt(n.x,n.y)).toBe(true);
  // 房子外圍 20px 處可站，且在 35px 互動距離內。
  expect(blockedAt(65,90)).toBe(false);
  expect(Math.hypot(65-65,90-65)).toBeLessThanOrEqual(35);
  expect(blockedAt(160,120)).toBe(true); // 中央噴泉不可走入
  expect(blockedAt(160,140)).toBe(false); // 噴泉南側廣場可站
  expect(blockedAt(160,60)).toBe(false);
 });
 it('blocked rects stay inside the 320x220 map',()=>{
  for(const b of townBlocked){
   expect(b.x0).toBeGreaterThanOrEqual(0);expect(b.y0).toBeGreaterThanOrEqual(0);
   expect(b.x1).toBeLessThanOrEqual(320);expect(b.y1).toBeLessThanOrEqual(220);
  }
 });
 it('manifest validates and lists town + dungeon ground effects',()=>{
  expect(validate(manifest).clips).toBe(48);
  expect(manifest.effects).toEqual({
   'town-ground':'assets/town/ground.jpg',
   'town-map':'assets/town/map.jpg',
   'dungeon-forest':'assets/dungeons/forest.jpg',
   'dungeon-mist':'assets/dungeons/mist.jpg',
   'dungeon-ruins':'assets/dungeons/ruins.jpg',
   'dungeon-ember':'assets/dungeons/ember.jpg',
   'dungeon-abyss':'assets/dungeons/abyss.jpg',
  });
 });
 // R1：世界座標換算（小地圖 320×220 ↔ 世界 800×600）與互動判定。
 it('map/world conversion round-trips',()=>{
  for(const n of npcs){
   const w=mapToWorld(n.x,n.y);
   expect(w.x).toBeCloseTo(n.x*2.5,6);
   expect(w.y).toBeCloseTo(n.y*600/220,6);
   const back=worldToMap(w.x,w.y);
   expect(back.x).toBeCloseTo(n.x,6);
   expect(back.y).toBeCloseTo(n.y,6);
  }
  expect(mapToWorld(160,110)).toEqual({x:400,y:300});
 });
 it('blockedAtWorld blocks buildings/fountain only, open world walkable',()=>{
  expect(blockedAtWorld(400,300)).toBe(true); // 噴泉
  expect(blockedAtWorld(400,412)).toBe(false);
  expect(blockedAtWorld(162,177)).toBe(true); // 旅館 NPC 在房子阻擋區內
  expect(blockedAtWorld(162,222)).toBe(true); // 完整佔地：南緣基座內不可站
  expect(blockedAtWorld(150,252)).toBe(true); // 牆外餘裕內不可站（不穿牆）
  expect(blockedAtWorld(150,268)).toBe(false); // 門前空地可站
  expect(blockedAtWorld(150,150)).toBe(true); // 北側完整佔地，不能走上屋頂
  expect(blockedAtWorld(150,112)).toBe(false); // 建築北側空地可站（被遮擋/半透明）
  expect(blockedAtWorld(20,300)).toBe(false); // 世界放大，廣場外可走
  expect(blockedAtWorld(-600,-400)).toBe(false);
  expect(blockedAtWorld(1400,1000)).toBe(false);
  expect(blockedAtWorld(100,300)).toBe(false);
  // 噴泉水池視覺半徑約42px，池內不可站、池緣外可站。
  expect(blockedAtWorld(400,340)).toBe(true);
  expect(blockedAtWorld(400,365)).toBe(false);
  expect(blockedAtWorld(300,250)).toBe(true); // 路燈
  expect(blockedAtWorld(650,312)).toBe(false); // NPC 本身不擋路
  expect(blockedAtWorld(400,448)).toBe(false); // 出生點
 });
 it('nearestNpc finds NPCs within 35 map px and nothing far away',()=>{
  expect(nearestNpc(65,90)?.name).toBe('旅館／補給');
  expect(nearestNpc(160,60)?.name).toBe('商店');
  expect(nearestNpc(160,110)).toBeNull();
 });
});

describe('town collision (2026-12-12 stuck fix)',()=>{
 const walk=(p:{x:number;y:number},dx:number,dy:number,steps=120)=>{
  let cur={...p};for(let i=0;i<steps;i++)cur=moveTownCollision(cur,dx,dy,3.5);return cur;};
 it('slides along building wall instead of stopping dead',()=>{
  // 旅館南牆外斜向往東北推：應沿牆往東滑行大幅前進。
  const end=walk({x:110,y:268},1,-0.6);
  expect(end.x).toBeGreaterThan(230);
  expect(blockedAtWorld(end.x,end.y)).toBe(false);
 });
 it('slides around building corners',()=>{
  const end=walk({x:60,y:268},1,-1);
  expect(end.x).toBeGreaterThan(200);
  expect(blockedAtWorld(end.x,end.y)).toBe(false);
 });
 it('escapes from inside any collider (spawn/old-save position)',()=>{
  for(const p of [{x:150,y:190},{x:400,y:310},{x:400,y:118},{x:650,y:214},{x:300,y:250},{x:400,y:142}]){
   const out=nearestWalkableTown(p.x,p.y);
   expect(blockedAtWorld(out.x,out.y)).toBe(false);
   // 脫困後任一方向都能移動。
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]] as const){
    const end=walk(out,dx,dy,30);
    expect(Math.hypot(end.x-out.x,end.y-out.y)).toBeGreaterThan(5);
   }
  }
 });
 it('click-target behind building pathfinds around instead of deadlock',()=>{
  // 目標在旅館正北，起點在正南：A* 繞行路徑逐點跟隨應抵達。
  const pts=townPath({x:150,y:280},{x:150,y:90});
  expect(pts.length).toBeGreaterThan(1);
  let p={x:150,y:280};
  for(const t of pts)for(let i=0;i<300&&Math.hypot(t.x-p.x,t.y-p.y)>5;i++)
   p=moveTownCollision(p,t.x-p.x,t.y-p.y,3.5);
  expect(Math.hypot(150-p.x,90-p.y)).toBeLessThan(12);
 });
 it('fountain south edge and spawn are walkable, pool is not',()=>{
  expect(blockedAtWorld(400,448)).toBe(false);
  expect(blockedAtWorld(400,405)).toBe(false);
  expect(blockedAtWorld(400,345)).toBe(true);
  const end=walk({x:400,y:448},0,-1,60); // 往北撞噴泉沿池緣滑行繞過，不進水不卡死
  expect(Math.hypot(end.x-400,end.y-448)).toBeGreaterThan(60);
  expect(blockedAtWorld(end.x,end.y)).toBe(false);
 });
 it('cannot stand on roofs or in fountain (visual footprint fully blocked)',()=>{
  for(const [x,y] of [[150,190],[650,190],[150,500],[650,500],[400,118]])expect(blockedAtWorld(x,y)).toBe(true);
  expect(blockedAtWorld(150,145)).toBe(true); // 旅館屋頂北緣
  expect(blockedAtWorld(400,310)).toBe(true); // 噴泉中心
  expect(blockedAtWorld(400,272)).toBe(true); // 噴泉北緣池內
  for(const n of NPC_POINTS)expect(blockedAtWorld(n.npcX,n.npcY)).toBe(false); // NPC 站位在碰撞外
 });
 it('npc interaction points reachable from plaza center',()=>{
  for(const n of NPC_POINTS){
   expect(blockedAtWorld(n.x,n.y)).toBe(false);
   expect(nearestNpcPoint(n.x,n.y)?.name).toBe(n.name);
   const pts=townPath({x:400,y:448},n);let p={x:400,y:448};
   for(const t of pts)for(let i=0;i<400&&Math.hypot(t.x-p.x,t.y-p.y)>5;i++)p=moveTownCollision(p,t.x-p.x,t.y-p.y,3.5);
   expect(Math.hypot(n.x-p.x,n.y-p.y)).toBeLessThan(12);
  }
 });
 it('expanded bounds: north-south range is large',()=>{
  expect(TOWN_BOUNDS.y1-TOWN_BOUNDS.y0).toBeGreaterThanOrEqual(900);
  const end=walk({x:400,y:448},0,-1,400);
  expect(end.y).toBeLessThan(-100); // 繞噴泉/商店後可走到北邊樹林
 });
 it('no stuck point: every walkable grid point can move in some direction',()=>{
  for(let x=40;x<=760;x+=40)for(let y=40;y<=560;y+=40){
   if(blockedAtWorld(x,y))continue;
   const moved=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{
    const e=walk({x,y},dx,dy,10);return Math.hypot(e.x-x,e.y-y)>3;});
   expect(moved).toBe(true);
  }
 });
});
