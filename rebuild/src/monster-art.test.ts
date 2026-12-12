import {describe, it, expect} from 'vitest';
import {validate, directions, type Manifest} from './art';
import {monsterKey, monsterScale, MONSTER_IDS, MONSTER_DIRS} from './monster-art';
import type {Enemy} from './combat';
import manifestJson from '../public/assets/manifest.json';

const manifest = manifestJson as unknown as Manifest;
const foe = (o: Partial<Enemy>): Enemy => ({x: 400, y: 300, hp: 20, ...o});

describe('monsterKey', () => {
  it('maps the 7 small-monster types to their ids', () => {
    expect(MONSTER_IDS.map((_, i) => monsterKey(foe({type: i})))).toEqual([...MONSTER_IDS]);
  });
  it('boss maps to boss, unknown type to null', () => {
    expect(monsterKey(foe({boss: true}))).toBe('boss');
    expect(monsterKey(foe({boss: true, type: 3}))).toBe('boss');
    expect(monsterKey(foe({type: 99}))).toBeNull();
  });
  it('elf and Elf Kingdom monsters keep procedural drawing', () => {
    expect(monsterKey(foe({elf: true}))).toBeNull();
    expect(monsterKey(foe({type: 0, elfColor: 2, kingdomMini: true}))).toBeNull();
    expect(monsterKey(foe({kingdomBoss: true, boss: true}))).toBeNull();
  });
});

describe('monsterScale', () => {
  it('normal < elite < boss', () => {
    expect(monsterScale(foe({}))).toBe(0.30); // 普通≈主角高
    expect(monsterScale(foe({elite: true}))).toBe(0.33); // 精英1.1倍
    expect(monsterScale(foe({boss: true}))).toBe(0.35); // 小王1.5倍
    expect(monsterScale(foe({boss: true, bigBoss: true}))).toBe(0.47); // 大王2倍
  });
});

describe('monster manifest', () => {
  it('validates and has 8 ids x 8 directions (import step already stat-checked every PNG)', () => {
    const r = validate(manifest);
    expect(r.clips).toBe(47);
    const m = manifest.monsters ?? {};
    expect(Object.keys(m)).toHaveLength(64);
    for (const id of [...MONSTER_IDS, 'boss']) {
      for (const d of MONSTER_DIRS) {
        expect(m[`${id}/${d}`]).toBe(`assets/monsters/${id}/${d}.png`);
      }
    }
    expect([...directions].sort()).toEqual([...MONSTER_DIRS].sort());
  });
});
