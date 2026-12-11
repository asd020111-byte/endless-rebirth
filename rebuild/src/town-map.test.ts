import {describe,it,expect} from 'vitest';
import {blockedAt,npcs,townBlocked} from './town-map';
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
  expect(blockedAt(160,120)).toBe(false);
  expect(blockedAt(160,60)).toBe(false);
 });
 it('blocked rects stay inside the 320x220 map',()=>{
  for(const b of townBlocked){
   expect(b.x0).toBeGreaterThanOrEqual(0);expect(b.y0).toBeGreaterThanOrEqual(0);
   expect(b.x1).toBeLessThanOrEqual(320);expect(b.y1).toBeLessThanOrEqual(220);
  }
 });
 it('manifest validates and lists both town art effects',()=>{
  expect(validate(manifest).clips).toBe(32);
  expect(manifest.effects).toEqual({
   'town-ground':'assets/town/ground.png',
   'town-map':'assets/town/map.png',
  });
 });
});
