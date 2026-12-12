import {describe,it,expect} from 'vitest';
import {clampVolume,TOWN_MELODY,BATTLE_MELODY,SFX_PROFILE} from './audio';
describe('audio',()=>{
 it('clamps volume',()=>{expect(clampVolume(2)).toBe(1);expect(clampVolume(-1)).toBe(0);expect(clampVolume(NaN)).toBe(0);});
 it('melodies are procedural note loops',()=>{expect(TOWN_MELODY).toHaveLength(16);expect(BATTLE_MELODY).toHaveLength(16);});
 it('mature sfx profile stays low-frequency',()=>{
  expect(SFX_PROFILE.maxToneFreq).toBeLessThanOrEqual(990);
  expect(SFX_PROFILE.lowpass).toBeLessThanOrEqual(1500);
  expect(SFX_PROFILE.hitThud[0]).toBeLessThan(130);
  expect(SFX_PROFILE.critThud[1]).toBeLessThan(SFX_PROFILE.hitThud[1]);
 });
});
