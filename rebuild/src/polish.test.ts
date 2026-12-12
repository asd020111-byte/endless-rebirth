import {describe,it,expect} from 'vitest';
import {hash2,groundDecorations,drawGround,drawChibi,drawMonster,drawChest,drawDrop,updateFx,drawFx,qualityColor,faceOf,matchEntities,type G,type Fx} from './polish';
import type {Enemy} from './combat';

class MockG {
  calls: {m: string; args: unknown[]}[] = [];
  fillStyle(...a: unknown[]) { this.calls.push({m: 'fillStyle', args: a}); return this; }
  fillCircle(...a: unknown[]) { this.calls.push({m: 'fillCircle', args: a}); return this; }
  fillEllipse(...a: unknown[]) { this.calls.push({m: 'fillEllipse', args: a}); return this; }
  fillRect(...a: unknown[]) { this.calls.push({m: 'fillRect', args: a}); return this; }
  fillRoundedRect(...a: unknown[]) { this.calls.push({m: 'fillRoundedRect', args: a}); return this; }
  fillTriangle(...a: unknown[]) { this.calls.push({m: 'fillTriangle', args: a}); return this; }
  lineStyle(...a: unknown[]) { this.calls.push({m: 'lineStyle', args: a}); return this; }
  strokeCircle(...a: unknown[]) { this.calls.push({m: 'strokeCircle', args: a}); return this; }
  strokeEllipse(...a: unknown[]) { this.calls.push({m: 'strokeEllipse', args: a}); return this; }
  lineBetween(...a: unknown[]) { this.calls.push({m: 'lineBetween', args: a}); return this; }
  beginPath() { this.calls.push({m: 'beginPath', args: []}); return this; }
  arc(...a: unknown[]) { this.calls.push({m: 'arc', args: a}); return this; }
  strokePath() { this.calls.push({m: 'strokePath', args: []}); return this; }
  strokeRect(...a: unknown[]) { this.calls.push({m: 'strokeRect', args: a}); return this; }
  colors() { return this.calls.filter((c) => c.m === 'fillStyle').map((c) => c.args[0]); }
  count(m: string) { return this.calls.filter((c) => c.m === m).length; }
}
const g = () => new MockG() as unknown as MockG & G;
const foe = (over: Partial<Enemy> = {}): Enemy => ({x: 100, y: 100, hp: 20, ...over});

describe('hash2', () => {
  it('is deterministic and in [0,1)', () => {
    expect(hash2(3, 7)).toBe(hash2(3, 7));
    expect(hash2(3, 7)).toBeGreaterThanOrEqual(0);
    expect(hash2(3, 7)).toBeLessThan(1);
    expect(hash2(3, 8)).not.toBe(hash2(3, 7));
  });
});

describe('groundDecorations', () => {
  it('is deterministic, in bounds and varied', () => {
    const a = groundDecorations();
    const b = groundDecorations();
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(50);
    for (const d of a) {
      expect(d.x).toBeGreaterThanOrEqual(0);
      expect(d.x).toBeLessThanOrEqual(800);
      expect(d.y).toBeGreaterThanOrEqual(0);
      expect(d.y).toBeLessThanOrEqual(600);
    }
    const kinds = new Set(a.map((d) => d.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(4);
  });
  it('drawGround paints base, decorations and frame', () => {
    const m = g();
    drawGround(m);
    expect(m.count('fillRect')).toBeGreaterThan(0);
    expect(m.count('strokeRect')).toBe(1);
  });
});

describe('faceOf', () => {
  it('maps eight directions to four faces', () => {
    expect(faceOf('s')).toBe('front');
    expect(faceOf('n')).toBe('back');
    expect(faceOf('w')).toBe('left');
    expect(faceOf('sw')).toBe('left');
    expect(faceOf('e')).toBe('right');
    expect(faceOf('ne')).toBe('right');
  });
});

describe('qualityColor', () => {
  it('tints blades by weapon quality', () => {
    expect(qualityColor('equipment/weapon/legendary')).toBe(0xffb347);
    expect(qualityColor('equipment/weapon/rare')).toBe(0x5aa9e6);
    expect(qualityColor(undefined)).toBe(0xdfe6ee);
    expect(qualityColor('equipment/weapon/normal')).toBe(0xdfe6ee);
  });
});

describe('drawChibi', () => {
  const opts = {face: 'front' as const, action: 'idle' as const, phase: 0, attackT: 1, flash: false, body: 'male' as const};
  it('draws a head, tunic and weapon', () => {
    const m = g();
    drawChibi(m, 100, 100, opts);
    expect(m.count('fillCircle')).toBeGreaterThan(3);
    expect(m.count('fillRoundedRect')).toBeGreaterThanOrEqual(3);
    expect(m.count('lineBetween')).toBe(1);
  });
  it('flash swaps the palette to white', () => {
    const m = g();
    drawChibi(m, 100, 100, {...opts, flash: true});
    expect(m.colors()).toContain(0xffffff);
    expect(m.colors()).not.toContain(0x3f8f7a);
  });
  it('death draws a fallen body, not a standing one', () => {
    const m = g();
    drawChibi(m, 100, 100, {...opts, action: 'death'});
    expect(m.count('fillEllipse')).toBeGreaterThanOrEqual(2);
  });
  it('female has back hair', () => {
    const male = g();
    drawChibi(male, 100, 100, opts);
    const female = g();
    drawChibi(female, 100, 100, {...opts, body: 'female'});
    expect(female.count('fillRoundedRect')).toBeGreaterThan(male.count('fillRoundedRect'));
  });
});

describe('drawMonster', () => {
  it('slime and bat use different palettes', () => {
    const slime = g();
    drawMonster(slime, foe({type: 0}), 0, false);
    const bat = g();
    drawMonster(bat, foe({type: 1}), 0, false);
    expect(slime.colors()).toContain(0x7ec850);
    expect(bat.colors()).toContain(0x6b5a8e);
    expect(bat.count('fillTriangle')).toBeGreaterThan(0);
  });
  it('skeleton draws eye sockets and ribs', () => {
    const m = g();
    drawMonster(m, foe({type: 2}), 0, false);
    expect(m.count('lineBetween')).toBeGreaterThanOrEqual(3);
  });
  it('boss gets a crown and an aura ring', () => {
    const m = g();
    drawMonster(m, foe({boss: true}), 0, false);
    expect(m.count('fillTriangle')).toBeGreaterThanOrEqual(3);
    expect(m.count('strokeEllipse')).toBeGreaterThanOrEqual(1); // 光環改貼地橢圓（座標根治）
  });
  it('mark draws a gold target ring', () => {
    const m = g();
    drawMonster(m, foe({mark: 5}), 0, false);
    expect(m.calls.some((c) => c.m === 'lineStyle' && c.args[1] === 0xf4d06f)).toBe(true);
  });
  it('flash draws white', () => {
    const m = g();
    drawMonster(m, foe({type: 0}), 0, true);
    expect(m.colors()).toContain(0xffffff);
  });
  it('new monster types have distinct silhouettes', () => {
    const archer = g();
    drawMonster(archer, foe({type: 3}), 0, false);
    expect(archer.colors()).toContain(0x7a5fb0);
    const charger = g();
    drawMonster(charger, foe({type: 4}), 0, false);
    expect(charger.colors()).toContain(0xe07b39);
    const summoner = g();
    drawMonster(summoner, foe({type: 5}), 0, false);
    expect(summoner.colors()).toContain(0x3d3555);
    const splitter = g();
    drawMonster(splitter, foe({type: 6}), 0, false);
    expect(splitter.colors()).toContain(0xe06ba8);
  });
  it('elites get a gold ring', () => {
    const m = g();
    drawMonster(m, foe({type: 0, elite: true}), 0, false);
    expect(m.calls.some((c) => c.m === 'lineStyle' && c.args[1] === 0xffd700)).toBe(true);
  });
  it('phase 2 boss gets an extra orange aura', () => {
    const m = g();
    drawMonster(m, foe({boss: true, phase: 2}), 0, false);
    expect(m.calls.some((c) => c.m === 'lineStyle' && c.args[1] === 0xff8a3d)).toBe(true);
  });
});

describe('drawChest and drawDrop', () => {
  it('draws shapes', () => {
    const a = g();
    drawChest(a, 50, 50, 0);
    expect(a.count('fillRoundedRect')).toBeGreaterThanOrEqual(2);
    const b = g();
    drawDrop(b, 50, 50, 0);
    expect(b.count('fillEllipse')).toBeGreaterThanOrEqual(3); // 落地影子＋貼地幣面
  });
});

describe('fx', () => {
  it('updateFx advances and drops expired effects', () => {
    const list: Fx[] = [
      {kind: 'slash', x: 0, y: 0, t: 0, ttl: 0.2},
      {kind: 'ring', x: 0, y: 0, t: 0, ttl: 1},
    ];
    const next = updateFx(list, 0.3);
    expect(next).toHaveLength(1);
    expect(next[0].kind).toBe('ring');
    expect(next[0].t).toBeCloseTo(0.3);
  });
  it('drawFx draws every kind without throwing', () => {
    for (const kind of ['slash', 'ring', 'poof', 'burst', 'sparkle'] as const) {
      const m = g();
      drawFx(m, {kind, x: 10, y: 10, t: 0.05, ttl: 0.5, angle: 0.5});
      expect(m.calls.length).toBeGreaterThan(0);
    }
  });
});

describe('matchEntities', () => {
  it('pairs moved entities, reports died and spawned', () => {
    const prev = [{x: 100, y: 100, hp: 30}, {x: 200, y: 200, hp: 20}];
    const cur = [{x: 103, y: 98, hp: 22}, {x: 400, y: 400, hp: 15}];
    const m = matchEntities(prev, cur);
    expect(m.pairs.length).toBe(1);
    expect(m.pairs[0][0].hp).toBe(30);
    expect(m.pairs[0][1].hp).toBe(22);
    expect(m.died.length).toBe(1);
    expect(m.died[0].x).toBe(200);
    expect(m.spawned.length).toBe(1);
    expect(m.spawned[0].x).toBe(400);
  });
  it('does not match far-apart entities', () => {
    const m = matchEntities([{x: 0, y: 0, hp: 10}], [{x: 500, y: 500, hp: 10}]);
    expect(m.pairs.length).toBe(0);
    expect(m.died.length).toBe(1);
    expect(m.spawned.length).toBe(1);
  });
  it('handles empty lists', () => {
    expect(matchEntities([], []).pairs.length).toBe(0);
    expect(matchEntities([], [{x: 1, y: 1, hp: 1}]).spawned.length).toBe(1);
  });
});
