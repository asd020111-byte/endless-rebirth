import {describe, it, expect} from 'vitest';
import {validate, directions, type Manifest} from './art';
import {monsterKey, monsterScale, bossArtScale, isElf, elfScale, elfTint, MONSTER_IDS, MONSTER_DIRS} from './monster-art';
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
  it('big boss uses per-dungeon art, mini boss keeps forest-king art', () => {
    expect(monsterKey(foe({boss: true, bigBoss: true}), 'forest')).toBe('boss');
    expect(monsterKey(foe({boss: true, bigBoss: true}), 'mist')).toBe('boss-mist');
    expect(monsterKey(foe({boss: true, bigBoss: true}), 'ruins')).toBe('boss-ruins');
    expect(monsterKey(foe({boss: true, bigBoss: true}), 'ember')).toBe('boss-ember');
    expect(monsterKey(foe({boss: true, bigBoss: true}), 'abyss')).toBe('boss-abyss');
    expect(monsterKey(foe({boss: true, bigBoss: true}))).toBe('boss');
    expect(monsterKey(foe({boss: true}), 'mist')).toBe('boss'); // 小王專屬圖製作中
    expect(bossArtScale('boss-abyss', foe({boss: true, bigBoss: true}))).toBe(0.62);
    expect(bossArtScale('boss-mist', foe({boss: true, bigBoss: true}))).toBe(0.47);
  });
  it('elf and Elf Kingdom monsters use the dedicated elf sprite, not the 8-direction pipeline', () => {
    expect(monsterKey(foe({elf: true}))).toBeNull();
    expect(monsterKey(foe({type: 0, elfColor: 2, kingdomMini: true}))).toBeNull();
    expect(monsterKey(foe({kingdomBoss: true, boss: true}))).toBeNull();
  });
});

describe('monsterScale', () => {
  it('normal < elite < boss', () => {
    expect(monsterScale(foe({}))).toBe(0.118); // 普通史萊姆縮小一倍（2026-12-13）
    expect(monsterScale(foe({type:2}))).toBe(0.235); // 其他普通小怪約主角0.78倍
    expect(monsterScale(foe({elite: true}))).toBe(0.165); // 精英史萊姆同步縮小一倍
    expect(monsterScale(foe({elite: true,type:2}))).toBe(0.33); // 其他精英1.1倍
    expect(monsterScale(foe({boss: true}))).toBe(0.35); // 小王1.5倍
    expect(monsterScale(foe({boss: true, bigBoss: true}))).toBe(0.47); // 大王2倍
  });
});

describe('elf sprite', () => {
  it('isElf / elfScale / elfTint tiers', () => {
    expect(isElf(foe({elf: true}))).toBe(true);
    expect(isElf(foe({elfColor: 0, kingdomMini: true}))).toBe(true);
    expect(isElf(foe({kingdomBoss: true, boss: true}))).toBe(true);
    expect(isElf(foe({type: 0}))).toBe(false);
    expect(elfScale(foe({elf: true}))).toBe(0.30); // ≈主角高
    expect(elfScale(foe({elfColor: 1, kingdomMini: true}))).toBe(0.375);
    expect(elfScale(foe({kingdomBoss: true, boss: true}))).toBe(0.50);
    expect(elfTint(foe({elf: true}))).toBe(0xffffff);
    expect(elfTint(foe({kingdomBoss: true, boss: true}))).toBe(0xffffff);
    const tints = [0, 1, 2, 3, 4, 5].map(i => elfTint(foe({elfColor: i, kingdomMini: true})));
    expect(new Set(tints).size).toBe(6); // 六色可區分
    expect(tints).not.toContain(0xffffff);
  });
});

describe('monster manifest', () => {
  it('validates and has 8 ids x 8 directions + elf sprite (import step already stat-checked every PNG)', () => {
    const r = validate(manifest);
    expect(r.clips).toBe(48);
    const m = manifest.monsters ?? {};
    expect(Object.keys(m)).toHaveLength(133) // 65 靜態 + 56 動畫幀 + 四關大王正面圖（boss-mist/ruins/ember/abyss）;
    for (const d of ['mist','ruins','ember','abyss']) expect(m[`boss-${d}/s`]).toBe(`assets/monsters/boss-${d}/s.png`);
    expect(m['elf/s']).toBe('assets/monsters/elf-thief.png');
    for (const id of [...MONSTER_IDS, 'boss']) {
      for (const d of MONSTER_DIRS) {
        expect(m[`${id}/${d}`]).toBe(`assets/monsters/${id}/${d}.png`);
      }
    }
    expect([...directions].sort()).toEqual([...MONSTER_DIRS].sort());
  });
});
