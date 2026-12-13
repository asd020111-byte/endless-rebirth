import {describe,it,expect} from 'vitest';
import {BALANCE} from './balance';
import {monsterHpMul,monsterDmgMul,spawnInterval} from './combat';
import {miniBossHp,bigBossHp} from './timed';

// 難度 v4（2026-12-12「關卡強度太低」）：怪物隨區域/時間成長、難度加傷害倍率。
describe('difficulty v4 scaling',()=>{
 it('monster hp/damage grow with region and run time',()=>{
  expect(monsterHpMul(0,0)).toBe(5); // 普通怪血×5
  expect(monsterHpMul(900,0)).toBeCloseTo(11);
  expect(monsterHpMul(900,2)).toBeCloseTo(5*1.9*2.2);
  expect(monsterDmgMul(900,2)).toBeGreaterThan(monsterDmgMul(0,0));
 });
 it('spawn interval shrinks over the run',()=>{
  expect(spawnInterval(0)).toBe(1);
  expect(spawnInterval(900)).toBeCloseTo(0.55); // 後期怪潮
  expect(spawnInterval(450)).toBeLessThan(spawnInterval(0));
 });
 it('hard/abyss add damage multiplier, drop economy unchanged',()=>{
  expect(BALANCE.difficulties.hard.dmgMul).toBeGreaterThan(1);
  expect(BALANCE.difficulties.abyss.dmgMul).toBeGreaterThan(BALANCE.difficulties.hard.dmgMul);
  expect(BALANCE.difficulties.abyss.dropMul).toBe(2);
  expect(BALANCE.kill).toEqual({xp:2,gold:2,skillXp:2,skillRate:0.01});
 });
 it('boss hp scaled up from v3',()=>{
  expect(miniBossHp(0,'normal')).toBe(5400);
  expect(bigBossHp(0,'normal')).toBe(14400);
  expect(bigBossHp(2,'abyss')).toBeGreaterThan(60000);
 });
});
