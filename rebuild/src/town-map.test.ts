import {describe,it,expect} from 'vitest';
import {blockedAt,blockedAtWorld,mapToWorld,nearestNpc,npcs,townBlocked,worldToMap} from './town-map';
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
  expect(validate(manifest).clips).toBe(32);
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
  expect(blockedAtWorld(162,215)).toBe(false); // 房子南側門口可站
  expect(blockedAtWorld(20,300)).toBe(false); // 世界放大，廣場外可走
  expect(blockedAtWorld(-600,-400)).toBe(false);
  expect(blockedAtWorld(1400,1000)).toBe(false);
  expect(blockedAtWorld(100,300)).toBe(false);
  // 噴泉水池邊緣不可站入（視覺半徑約90px）、路燈/NPC 碰撞圈、出生點可站。
  expect(blockedAtWorld(400,375)).toBe(true);
  expect(blockedAtWorld(485,310)).toBe(true);
  expect(blockedAtWorld(300,250)).toBe(true); // 路燈
  expect(blockedAtWorld(650,214)).toBe(true); // 鐵匠 NPC
  expect(blockedAtWorld(400,448)).toBe(false); // 出生點
 });
 it('nearestNpc finds NPCs within 35 map px and nothing far away',()=>{
  expect(nearestNpc(65,90)?.name).toBe('旅館／補給');
  expect(nearestNpc(160,60)?.name).toBe('商店');
  expect(nearestNpc(160,110)).toBeNull();
 });
});
