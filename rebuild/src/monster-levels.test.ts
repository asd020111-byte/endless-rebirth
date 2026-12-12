import {describe,it,expect} from 'vitest';
import {monsterLevelAt,monsterLevelRanges,monsterLevelHpMul,monsterLevelDmgMul,monsterLevelXp,monsterLevelRangeText} from './content';
import {dungeonDropLines,monsterDropText,bossDropText,monsterEquipDrop} from './drop-info';
import {BALANCE} from './balance';
import {dungeons} from './town';

describe('monster levels per dungeon',()=>{
 it('first dungeon Lv1-10 over time, later dungeons higher',()=>{
  expect(monsterLevelAt('forest',0)).toBe(1);
  expect(monsterLevelAt('forest',900)).toBe(10);
  expect(monsterLevelAt('forest',450)).toBe(6); // round(1+9*.5)=6 (banker's? JS rounds .5 up)
  expect(monsterLevelRanges.mist).toEqual({min:8,max:18});
  expect(monsterLevelRanges.ruins).toEqual({min:16,max:26});
  expect(monsterLevelRanges.ember).toEqual({min:24,max:34});
  expect(monsterLevelRanges.abyss).toEqual({min:32,max:45});
  expect(monsterLevelAt('abyss',900)).toBe(45);
  expect(monsterLevelRangeText('forest')).toContain('Lv.1-10');
 });
 it('elite/mini/big higher level',()=>{
  expect(monsterLevelAt('forest',0,'elite')).toBe(3);
  expect(monsterLevelAt('forest',180,'mini')).toBe(7); // base3+4
  expect(monsterLevelAt('forest',900,'big')).toBe(16);
 });
 it('hp/damage/xp scale with level, capped within range',()=>{
  expect(monsterLevelHpMul(1,'forest')).toBe(1);
  expect(monsterLevelHpMul(10,'forest')).toBeCloseTo(1.225);
  expect(monsterLevelHpMul(16,'forest')).toBeCloseTo(1.225); // cap
  expect(monsterLevelDmgMul(10,'forest')).toBeCloseTo(1.135);
  expect(monsterLevelXp(1)).toBe(BALANCE.kill.xp);
  expect(monsterLevelXp(10)).toBeGreaterThan(monsterLevelXp(1));
  expect(monsterLevelXp(45)).toBeCloseTo(BALANCE.kill.xp*(1+0.03*44));
 });
});
describe('drop info matches actual tables',()=>{
 it('dungeon lines include level range, rates, per-monster and boss drops',()=>{
  for(const d of dungeons){
   const lines=dungeonDropLines(d).join('\n');
   expect(lines).toContain('怪物 Lv.'+monsterLevelRanges[d.id].min+'-'+monsterLevelRanges[d.id].max);
   expect(lines).toContain('0.3%'); // normal equip dropRate v8 0.25% 四捨五入顯示
   expect(lines).toContain('1.5%'); // elite equip
   expect(lines).toContain('0.5%'); // normal card
   expect(lines).toContain('史詩'); // clear reward / boss floor
  }
 });
 it('monster equip drop follows regionalReward index rule',()=>{
  expect(monsterEquipDrop(0,0).name).toBe('翠木長劍');
  expect(monsterEquipDrop(3,0).name).toBe('森王之心');
  expect(monsterEquipDrop(6,2).name).toBe('星界雷霆');
  expect(monsterDropText(0,0)).toContain('翠凝膠');
  expect(bossDropText(0)).toContain('星界印記×3');
 });
});
