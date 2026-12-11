import {describe,it,expect} from 'vitest';
import {clampVolume,TOWN_MELODY,BATTLE_MELODY} from './audio';
describe('audio',()=>{
 it('clamps volume',()=>{expect(clampVolume(2)).toBe(1);expect(clampVolume(-1)).toBe(0);expect(clampVolume(NaN)).toBe(0);});
 it('melodies are procedural note loops',()=>{expect(TOWN_MELODY).toHaveLength(16);expect(BATTLE_MELODY).toHaveLength(16);});
});
