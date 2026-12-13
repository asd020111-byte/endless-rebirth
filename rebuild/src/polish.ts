import type Phaser from 'phaser';
import type {Enemy} from './combat';
import type {Action,Direction} from './art';
import {ELF_COLORS} from './timed';

/**
 * Quick visual polish: procedural Q-chibi characters, per-type monster
 * silhouettes, textured dungeon ground, town-map dressing and combat
 * effects. Everything here is drawn with Phaser Graphics / 2D canvas —
 * no generated art assets, no change to game logic, values or saves.
 * The ArtRenderer (real paper-doll art) still takes precedence whenever
 * the manifest has clips; these drawings are only the fallback look.
 */

export type G = Phaser.GameObjects.Graphics;
export type Face = 'front' | 'back' | 'left' | 'right';

export function faceOf(d: Direction): Face {
  if (d === 's') return 'front';
  if (d === 'n') return 'back';
  if (d === 'w' || d === 'sw' || d === 'nw') return 'left';
  return 'right';
}

/** Deterministic 0..1 hash for stable procedural decoration. */
export function hash2(x: number, y: number): number {
  let n = (Math.floor(x) * 374761393 + Math.floor(y) * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export type Decor = {kind: 'grass' | 'stone' | 'flower' | 'dirt' | 'mushroom'; x: number; y: number; s: number; c: number};

export interface Tracked { x: number; y: number; hp: number; }

/**
 * Match entities across frames by nearest position. Object identity is NOT
 * stable: combat step() clones the whole battle every frame, so Map lookups
 * by object reference never match and every enemy looks "dead" every frame
 * (which once flooded the fx list). Returns matched pairs, died, spawned.
 */
export function matchEntities(prev: Tracked[], cur: Tracked[], maxDist = 40): { pairs: [Tracked, Tracked][]; died: Tracked[]; spawned: Tracked[] } {
  // 空間格配對（2026-12-13 卡死根治）：舊版 O(n²) 全配對，250 隻怪每幀
  // 62,500 次 hypot（桌機量測 4.1ms/幀，手機數倍）。格邊=maxDist，
  // 只查 3×3 鄰格，語意不變（maxDist 內最近者）。
  const used = new Set<number>();
  const pairs: [Tracked, Tracked][] = [];
  const spawned: Tracked[] = [];
  const cell = Math.max(1, maxDist);
  const grid = new Map<string, number[]>();
  for (let i = 0; i < prev.length; i++) {
    const k = Math.floor(prev[i].x / cell) + ',' + Math.floor(prev[i].y / cell);
    const arr = grid.get(k); if (arr) arr.push(i); else grid.set(k, [i]);
  }
  for (const c of cur) {
    let best = -1, bd2 = maxDist * maxDist;
    const cx = Math.floor(c.x / cell), cy = Math.floor(c.y / cell);
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
      const arr = grid.get(gx + ',' + gy); if (!arr) continue;
      for (const i of arr) {
        if (used.has(i)) continue;
        const dx = prev[i].x - c.x, dy = prev[i].y - c.y, d2 = dx * dx + dy * dy;
        if (d2 < bd2) { bd2 = d2; best = i; }
      }
    }
    if (best >= 0) { used.add(best); pairs.push([prev[best], c]); } else spawned.push(c);
  }
  const died = prev.filter((_, i) => !used.has(i));
  return { pairs, died, spawned };
}

/** Deterministic ground decorations for an 800x600 arena. */
export function groundDecorations(w = 800, h = 600): Decor[] {
  const out: Decor[] = [];
  const cell = 60;
  for (let cx = 0; cx < w / cell; cx++) {
    for (let cy = 0; cy < h / cell; cy++) {
      const r = hash2(cx, cy);
      const x = Math.min(w - 4, cx * cell + 6 + hash2(cx + 50, cy) * (cell - 12));
      const y = Math.min(h - 4, cy * cell + 6 + hash2(cx, cy + 50) * (cell - 12));
      if (r < 0.42) out.push({kind: 'grass', x, y, s: 4 + r * 22, c: r < 0.21 ? 0x4d8a5f : 0x6aa878});
      else if (r < 0.55) out.push({kind: 'stone', x, y, s: 3 + r * 10, c: 0x8a8f96});
      else if (r < 0.64) out.push({kind: 'flower', x, y, s: 2 + r * 4, c: [0xe58bb1, 0xf2d06b, 0xb48be5][Math.floor(r * 100) % 3]});
      else if (r < 0.74) out.push({kind: 'dirt', x, y, s: 8 + r * 26, c: 0x6b543a});
      else if (r < 0.78) out.push({kind: 'mushroom', x, y, s: 3 + r * 4, c: 0xe58a6b});
    }
  }
  return out;
}

/** Draw one ground decoration. */
export function drawDecor(g: G, d: Decor): void {
  if (d.kind === 'grass') {
    g.lineStyle(1.5, d.c, 0.9);
    g.lineBetween(d.x - 3, d.y, d.x - 4, d.y - d.s);
    g.lineBetween(d.x, d.y, d.x, d.y - d.s - 2);
    g.lineBetween(d.x + 3, d.y, d.x + 4, d.y - d.s);
  } else if (d.kind === 'stone') {
    g.fillStyle(d.c, 0.85);
    g.fillEllipse(d.x, d.y, d.s * 2, d.s * 1.3);
    g.fillStyle(0xaab0b8, 0.5);
    g.fillEllipse(d.x - d.s * 0.3, d.y - d.s * 0.3, d.s, d.s * 0.6);
  } else if (d.kind === 'flower') {
    g.fillStyle(d.c, 1);
    g.fillCircle(d.x, d.y, d.s);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(d.x, d.y, d.s * 0.35);
  } else if (d.kind === 'dirt') {
    g.fillStyle(d.c, 0.35);
    g.fillEllipse(d.x, d.y, d.s * 2, d.s * 1.2);
  } else {
    g.fillStyle(0xe8e0cc, 1);
    g.fillRect(d.x - 1, d.y, 2, d.s);
    g.fillStyle(d.c, 1);
    g.fillEllipse(d.x, d.y - 1, d.s * 2, d.s * 1.2);
  }
}

/**
 * Paint the dungeon floor for one static snapshot (base + decorations +
 * edge vignette) onto a Graphics. Note: a full-screen generated texture
 * of this is too slow under software rendering, so the live game uses
 * drawGroundView instead, which only paints what the camera sees.
 */
export function drawGround(g: G, w = 800, h = 600): void {
  g.fillStyle(0x22392c, 1);
  g.fillRect(0, 0, w, h);
  for (const d of groundDecorations(w, h)) drawDecor(g, d);
  // Edge vignette: darker frame so the arena reads as a bounded clearing.
  g.fillStyle(0x0a140e, 0.35);
  g.fillRect(0, 0, w, 10);
  g.fillRect(0, h - 10, w, 10);
  g.fillRect(0, 0, 10, h);
  g.fillRect(w - 10, 0, 10, h);
  g.lineStyle(3, 0x0f1f16, 0.9);
  g.strokeRect(4, 4, w - 8, h - 8);
}

/**
 * Paint only the ground inside the camera view. NOTE: both richer options
 * were measured far too slow under software rendering (SwiftShader) on this
 * VM: per-frame decorations ~50ms/frame, a pre-rendered full-screen ground
 * texture ~80ms/frame. The live ground is therefore just a cheap dark
 * frame over the flat arena colour; the decoration helpers (drawGround /
 * drawDecor / groundDecorations) stay tested for a future GPU-friendly pass.
 * On real GPU hardware both would be trivial, but we ship what we measured.
 */
// R2：每副本主題色（手繪地面圖載入前／缺圖時的程序 fallback；
// 正式地面為 public/assets/dungeons/<id>.jpg）。fallback 要有草地／土路
// 質感，不能是滿版大橢圓（實玩回饋：看起來像卡住的測試圖）。
export const DUNGEON_THEMES: Record<string,{base:number;patch:number;path:number;accent:number}> = {
  forest:{base:0x3d6b3a,patch:0x4d7f45,path:0x9a7d55,accent:0x6aa878},
  mist:{base:0x44584c,patch:0x556b58,path:0x8a8f7a,accent:0x9db8a4},
  ruins:{base:0x6b6250,patch:0x7d7260,path:0xa99a7d,accent:0x7a9a5f},
  ember:{base:0x3a3230,patch:0x4a3a34,path:0x6b5548,accent:0xe07b39},
  abyss:{base:0x2c2a4a,patch:0x3a3660,path:0x55508a,accent:0x9d7bff},
};
export function dungeonTheme(id?:string){return DUNGEON_THEMES[id??'forest']??DUNGEON_THEMES.forest;}
export function drawGroundView(g: G, x: number, y: number, w: number, h: number, dungeonId?: string): void {
  const t=dungeonTheme(dungeonId);
  g.fillStyle(t.base,1);g.fillRect(0,0,800,600);
  // 中央十字土路（與手繪地面構圖一致，載入前後不跳版）。
  g.fillStyle(t.path,.5);g.fillRect(0,268,800,64);g.fillRect(368,0,64,600);
  g.fillStyle(t.path,.35);g.fillEllipse(400,300,220,150);
  // 草叢／碎石／小花：決定性 hash 的小筆觸，數量受限避免每幀過重。
  const cell=40;
  const x0=Math.max(0,Math.floor(x/cell)*cell),y0=Math.max(0,Math.floor(y/cell)*cell);
  for(let cx=x0;cx<Math.min(800,x+w+cell);cx+=cell)for(let cy=y0;cy<Math.min(600,y+h+cell);cy+=cell){
    const r=hash2(cx,cy);
    g.fillStyle(t.patch,.35);g.fillEllipse(cx+cell/2+(r-.5)*16,cy+cell/2+(hash2(cy,cx)-.5)*16,cell*.9,cell*.4);
    for(let i=0;i<4;i++){
      const px=cx+6+hash2(cx+i*7,cy)*28,py=cy+8+hash2(cx,cy+i*7)*26;
      g.lineStyle(2,t.accent,.75);g.lineBetween(px,py,px-2,py-6);g.lineBetween(px+3,py,px+4,py-7);
    }
    if(r<.25){g.fillStyle(0xffffff,.85);g.fillCircle(cx+10+r*40,cy+12+hash2(cy,cx)*20,2);g.fillStyle(0xf2d06b,.9);g.fillCircle(cx+10+r*40,cy+12+hash2(cy,cx)*20,1);}
    if(r>.82){g.fillStyle(0x000000,.18);g.fillEllipse(cx+20,cy+28,18,7);g.fillStyle(t.accent,.5);g.fillCircle(cx+20,cy+22,8);}
  }
  // 邊界不可見：不畫矩形暗角（會形成明顯色差框），碰撞邊界保持隱形。
}

export type ChibiOpts = {
  face: Face;
  action: Action;
  /** Walk-cycle phase in radians. */
  phase: number;
  /** Attack swing progress 0..1 (1 = no swing). */
  attackT: number;
  flash: boolean;
  body: 'male' | 'female';
  /** Equipped weapon asset path, e.g. 'equipment/weapon/rare'. */
  weapon?: string;
  scale?: number;
  tunic?: number;
  hair?: number;
};

/** Blade tint by equipped weapon quality. */
export function qualityColor(asset?: string): number {
  if (!asset) return 0xdfe6ee;
  if (asset.endsWith('/legendary')) return 0xffb347;
  if (asset.endsWith('/epic')) return 0xb388ff;
  if (asset.endsWith('/rare')) return 0x5aa9e6;
  if (asset.endsWith('/fine')) return 0x7ec850;
  return 0xdfe6ee;
}

const SKIN = 0xffd9b3;
const DARK = 0x2b2b2b;

/** Draw a Q-chibi character, feet at (x, y), ~36px tall at scale 1. */
export function drawChibi(g: G, x: number, y: number, o: ChibiOpts): void {
  const s = o.scale ?? 1;
  const flash = o.flash;
  const tunic = flash ? 0xffffff : (o.tunic ?? 0x3f8f7a);
  const hairC = flash ? 0xffffff : (o.hair ?? 0x5b3a29);
  const skin = flash ? 0xffffff : SKIN;
  const boot = flash ? 0xffffff : 0x4a3423;
  const belt = flash ? 0xffffff : 0x6b4f2a;
  const blade = flash ? 0xffffff : qualityColor(o.weapon);
  const walking = o.action === 'walk' || o.action === 'run';
  const bob = walking ? Math.abs(Math.sin(o.phase)) * 2 * s : 0;
  const y0 = y - bob;
  const faceX = o.face === 'left' ? -2 * s : o.face === 'right' ? 2 * s : 0;
  if (o.action === 'death') {
    g.fillStyle(0x000000, 0.3);
    g.fillEllipse(x, y + 2 * s, 24 * s, 6 * s);
    g.fillStyle(tunic, 1);
    g.fillEllipse(x, y - 3 * s, 26 * s, 9 * s);
    g.fillStyle(skin, 1);
    g.fillCircle(x + 15 * s, y - 3 * s, 7 * s);
    g.fillStyle(hairC, 1);
    g.fillCircle(x + 16 * s, y - 5 * s, 7.5 * s);
    g.fillStyle(boot, 1);
    g.fillRoundedRect(x - 13 * s, y - 6 * s, 5 * s, 6 * s, 2);
    return;
  }
  // Shadow.
  g.fillStyle(0x000000, 0.3);
  g.fillEllipse(x, y + 2 * s, 20 * s, 6 * s);
  // Legs / boots.
  const step = walking ? Math.sin(o.phase) * 2.5 * s : 0;
  g.fillStyle(boot, 1);
  g.fillRoundedRect(x - 7 * s, y0 - 6 * s + step, 5 * s, 6 * s, 2);
  g.fillRoundedRect(x + 2 * s, y0 - 6 * s - step, 5 * s, 6 * s, 2);
  // Back hair (female).
  if (o.body === 'female') {
    g.fillStyle(hairC, 1);
    g.fillRoundedRect(x - 9 * s, y0 - 36 * s, 18 * s, 18 * s, 6);
  }
  // Tunic + belt + trim.
  g.fillStyle(tunic, 1);
  g.fillRoundedRect(x - 9 * s, y0 - 24 * s, 18 * s, 20 * s, 6);
  g.fillStyle(belt, 1);
  g.fillRect(x - 9 * s, y0 - 12 * s, 18 * s, 3 * s);
  g.fillStyle(flash ? 0xffffff : 0xe8cb65, 1);
  g.fillRect(x - 9 * s, y0 - 6 * s, 18 * s, 1.5 * s);
  // Arms.
  g.fillStyle(skin, 1);
  g.fillCircle(x - 10 * s, y0 - 17 * s, 3 * s);
  g.fillCircle(x + 10 * s, y0 - 17 * s, 3 * s);
  // Weapon (right hand). Swings during attack.
  const hx = x + 11 * s;
  const hy = y0 - 18 * s;
  const swing = o.action === 'attack' ? -1.1 + o.attackT * 2.2 : o.action === 'cast' ? -0.4 : 0.5;
  const bx = hx + Math.cos(swing - Math.PI / 2) * 17 * s;
  const by = hy + Math.sin(swing - Math.PI / 2) * 17 * s;
  g.lineStyle(3 * s, blade, 1);
  g.lineBetween(hx, hy, bx, by);
  g.fillStyle(flash ? 0xffffff : 0xe8cb65, 1);
  g.fillCircle(hx, hy, 2.5 * s);
  if (o.action === 'cast') {
    g.fillStyle(0x7fe3ff, 0.85);
    g.fillCircle(hx + 6 * s, hy - 6 * s, 4 * s);
    g.lineStyle(1.5, 0x7fe3ff, 0.6);
    g.strokeCircle(hx + 6 * s, hy - 6 * s, 7 * s);
  }
  // Head + hair.
  g.fillStyle(hairC, 1);
  g.fillCircle(x + faceX, y0 - 33 * s, 8.5 * s);
  g.fillStyle(skin, 1);
  g.fillCircle(x + faceX, y0 - 30.5 * s, 7.5 * s);
  if (o.face !== 'back') {
    g.fillStyle(flash ? 0xffffff : DARK, 1);
    g.fillCircle(x + faceX - 3 * s, y0 - 31 * s, 1.3 * s);
    g.fillCircle(x + faceX + 3 * s, y0 - 31 * s, 1.3 * s);
  }
}

// Billboard：旋轉相機只轉地面，2D 圖形保持螢幕正向（繞自身中心反旋轉）。
export function billboard(g:G,x:number,y:number,upright:number,fn:(x:number,y:number)=>void):void{
  if(!upright){fn(x,y);return;}
  g.save();g.translateCanvas(x,y);g.rotateCanvas(upright);fn(0,0);g.restore();
}
/** 怪物影子（非小精靈怪）：程式剪影與正式美術共用。 */
export function drawMonsterShadow(g: G, e: Enemy, pos?: {x:number;y:number}, upright=0): void {
  if (e.elf || e.elfColor !== undefined || e.kingdomBoss) return;
  const s = e.boss ? 1.7 : e.elite ? 1.15 : 0.8; // 普通小怪影子同步縮小
  // 接觸影子貼地面（蝙蝠飛行時影子在正下方地面），夠大夠深才不顯浮空。
  billboard(g,pos?.x??e.x,(pos?.y??e.y)+2,upright,(x,y)=>{
    g.fillStyle(0x000000, 0.34); g.fillEllipse(x, y, 24 * s, 7 * s);
    g.fillStyle(0x000000, 0.22); g.fillEllipse(x, y, 15 * s, 4.5 * s);
  });
}

/** 怪物覆蓋層（非小精靈怪）：菁英金圈、BOSS 光環與皇冠、燃燒／中毒／潮濕／緩速／標記。正式美術畫在覆蓋層專用 Graphics 上，程式剪影沿用同一函式。 */
export function drawMonsterOverlays(g: G, e: Enemy, time: number, pos?: {x:number;y:number}, upright=0): void {
  billboard(g,pos?.x??e.x,pos?.y??e.y,upright,(bx,by)=>drawMonsterOverlaysInner(g,e,time,{x:bx,y:by}));
}
function drawMonsterOverlaysInner(g: G, e: Enemy, time: number, pos?: {x:number;y:number}): void {
  if (e.elf || e.elfColor !== undefined || e.kingdomBoss) return;
  const s = e.boss ? 1.7 : e.elite ? 1.15 : 0.8; // 普通小怪影子同步縮小
  const x = pos?.x??e.x;
  const y = pos?.y??e.y;
  if (e.elite) {
    g.lineStyle(2, 0xffd700, 0.9);
    g.strokeEllipse(x, y + 2, 28 * s, 10 * s);
  }
  if (e.boss && (e.phase ?? 0) === 2) {
    const pulse2 = 0.3 + 0.15 * Math.sin(time * 6);
    g.lineStyle(2, 0xff8a3d, pulse2);
    g.strokeEllipse(x, y + 2, 52 * s, 18 * s);
  }
  if (e.boss) {
    const pulse = 0.3 + 0.15 * Math.sin(time * 4);
    g.lineStyle(2, 0xff5a4a, pulse);
    g.strokeEllipse(x, y + 2, 44 * s, 15 * s);
    // 皇冠壓在頭頂：大王圖高約72px、小王約54px（舊版 y-20 皇冠落在腰部）。
    const crownY=y-(e.bigBoss?68:50);
    g.fillStyle(0xf4d06f, 1);
    g.fillTriangle(x - 9 * s, crownY, x - 5 * s, crownY - 9 * s, x - 1 * s, crownY);
    g.fillTriangle(x - 1 * s, crownY, x + 3 * s, crownY - 10 * s, x + 7 * s, crownY);
    g.fillTriangle(x + 7 * s, crownY, x + 11 * s, crownY - 8 * s, x + 13 * s, crownY);
  }
  // Status overlays.
  if ((e.burn ?? 0) > 0) {
    g.fillStyle(0xff8a3d, 0.9);
    for (let i = 0; i < 3; i++) g.fillCircle(x - 6 * s + i * 6 * s, y - 14 * s - Math.abs(Math.sin(time * 7 + i)) * 3, 1.8 * s);
  }
  if ((e.poison ?? 0) > 0) {
    g.lineStyle(1.5, 0x7ee06b, 0.8);
    g.strokeCircle(x, y, 13 * s);
  }
  if ((e.wet ?? 0) > 0) {
    g.lineStyle(1.5, 0x5aa9e6, 0.6);
    g.strokeCircle(x, y, 16 * s);
  }
  if ((e.slow ?? 0) > 0) {
    g.lineStyle(1.5, 0xaaccee, 0.7);
    g.strokeCircle(x, y + 2 * s, 12 * s);
  }
  if ((e.mark ?? 0) > 0) {
    g.lineStyle(2, 0xf4d06f, 0.9);
    g.strokeCircle(x, y, 15 * s);
    g.lineBetween(x - 19 * s, y, x - 15 * s, y);
    g.lineBetween(x + 15 * s, y, x + 19 * s, y);
    g.lineBetween(x, y - 19 * s, x, y - 15 * s);
    g.lineBetween(x, y + 15 * s, x, y + 19 * s);
  }
}

/** Draw one monster by type: 0 slime, 1 bat, 2 skeleton. Boss gets crown + aura. */
export function drawMonster(g: G, e: Enemy, time: number, flash: boolean, upright=0): void {
  if(upright){billboard(g,e.x,e.y,upright,(bx,by)=>drawMonsterInner(g,{...e,x:bx,y:by},time,flash));return;}
  drawMonsterInner(g,e,time,flash);
}
function drawMonsterInner(g: G, e: Enemy, time: number, flash: boolean): void {
  // 小精靈／精靈國度怪：背大袋子的小精靈（彩色依 elfColor），其餘覆蓋層（精英圈／BOSS 皇冠）照常。
  if (e.elf || e.elfColor !== undefined || e.kingdomBoss) {
    const s = (e.boss ? 1.7 : e.kingdomMini ? 1.25 : 1);
    const color = e.elf ? 0x8affc9 : ELF_COLORS[(e.elfColor ?? 0) % ELF_COLORS.length];
    drawElfFigure(g, e.x, e.y, s, color, time, flash, e.elf === true);
    // 精靈國度大 BOSS 同樣有 2 階段光環與皇冠（原覆蓋層在 else 分支內，elf 分支需自帶）。
    if (e.boss && (e.phase ?? 0) === 2) {
      const pulse2 = 0.3 + 0.15 * Math.sin(time * 6);
      g.lineStyle(2, 0xff8a3d, pulse2);
      g.strokeCircle(e.x, e.y, 34 * s);
    }
    if (e.boss) {
      const pulse = 0.3 + 0.15 * Math.sin(time * 4);
      g.lineStyle(2, 0xff5a4a, pulse);
      g.strokeCircle(e.x, e.y, 28 * s);
      g.fillStyle(0xf4d06f, 1);
      g.fillTriangle(e.x - 9 * s, e.y - 12 * s, e.x - 5 * s, e.y - 21 * s, e.x - 1 * s, e.y - 12 * s);
      g.fillTriangle(e.x - 1 * s, e.y - 12 * s, e.x + 3 * s, e.y - 22 * s, e.x + 7 * s, e.y - 12 * s);
      g.fillTriangle(e.x + 7 * s, e.y - 12 * s, e.x + 11 * s, e.y - 20 * s, e.x + 13 * s, e.y - 12 * s);
    }
  } else {
  const s = e.boss ? 1.7 : e.elite ? 1.15 : 0.8; // 普通小怪影子同步縮小
  const x = e.x;
  const y = e.y;
  const type = e.type ?? 0;
  drawMonsterShadow(g, e);
  if (type === 0) {
    const wob = 1 + Math.sin(time * 6 + x * 0.1) * 0.07;
    g.fillStyle(flash ? 0xffffff : 0x7ec850, 1);
    g.fillEllipse(x, y, 22 * s * wob, 15 * s / wob);
    g.fillStyle(flash ? 0xffffff : 0xa5e08a, 0.9);
    g.fillEllipse(x - 4 * s, y - 4 * s, 8 * s, 5 * s);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x - 4 * s, y - 2 * s, 2.5 * s);
    g.fillCircle(x + 4 * s, y - 2 * s, 2.5 * s);
    g.fillStyle(flash ? 0xffffff : DARK, 1);
    g.fillCircle(x - 4 * s, y - 2 * s, 1.2 * s);
    g.fillCircle(x + 4 * s, y - 2 * s, 1.2 * s);
  } else if (type === 1) {
    const flap = Math.sin(time * 10 + x * 0.2) * 5 * s;
    g.fillStyle(flash ? 0xffffff : 0x4a3d66, 1);
    g.fillTriangle(x - 2 * s, y, x - 18 * s, y - 6 * s - flap, x - 2 * s, y + 6 * s);
    g.fillTriangle(x + 2 * s, y, x + 18 * s, y - 6 * s - flap, x + 2 * s, y + 6 * s);
    g.fillStyle(flash ? 0xffffff : 0x6b5a8e, 1);
    g.fillEllipse(x, y, 12 * s, 14 * s);
    g.fillTriangle(x - 5 * s, y - 7 * s, x - 3 * s, y - 12 * s, x - 1 * s, y - 7 * s);
    g.fillTriangle(x + 1 * s, y - 7 * s, x + 3 * s, y - 12 * s, x + 5 * s, y - 7 * s);
    g.fillStyle(flash ? 0xffffff : 0xff6b6b, 1);
    g.fillCircle(x - 3 * s, y - 2 * s, 1.6 * s);
    g.fillCircle(x + 3 * s, y - 2 * s, 1.6 * s);
  } else if (type === 2) {
    g.fillStyle(flash ? 0xffffff : 0xe8e0cc, 1);
    g.fillCircle(x, y - 6 * s, 8 * s);
    g.fillStyle(flash ? 0xffffff : DARK, 1);
    g.fillCircle(x - 3 * s, y - 7 * s, 2 * s);
    g.fillCircle(x + 3 * s, y - 7 * s, 2 * s);
    g.fillRect(x - 1 * s, y - 3 * s, 2 * s, 2 * s);
    g.lineStyle(1.5, flash ? 0xffffff : 0xe8e0cc, 1);
    g.lineBetween(x - 6 * s, y + 2 * s, x + 6 * s, y + 2 * s);
    g.lineBetween(x - 6 * s, y + 6 * s, x + 6 * s, y + 6 * s);
    g.lineBetween(x, y + 1 * s, x, y + 10 * s);
  } else if (type === 3) {
    // 遠程射手：紫色兜帽＋弓。
    g.fillStyle(flash ? 0xffffff : 0x7a5fb0, 1);
    g.fillTriangle(x, y - 16 * s, x - 9 * s, y + 2 * s, x + 9 * s, y + 2 * s);
    g.fillStyle(flash ? 0xffffff : 0xf2d8b8, 1);
    g.fillCircle(x, y - 4 * s, 5 * s);
    g.fillStyle(flash ? 0xffffff : DARK, 1);
    g.fillCircle(x - 2 * s, y - 5 * s, 1.2 * s);
    g.fillCircle(x + 2 * s, y - 5 * s, 1.2 * s);
    g.lineStyle(1.5, flash ? 0xffffff : 0xc9a24a, 1);
    g.lineBetween(x + 10 * s, y - 14 * s, x + 10 * s, y + 6 * s);
    g.lineBetween(x + 10 * s, y - 14 * s, x + 16 * s, y - 4 * s);
    g.lineBetween(x + 10 * s, y + 6 * s, x + 16 * s, y - 4 * s);
  } else if (type === 4) {
    // 衝刺者：橙色尖刺甲蟲。
    g.fillStyle(flash ? 0xffffff : 0xe07b39, 1);
    g.fillEllipse(x, y, 20 * s, 13 * s);
    g.fillTriangle(x - 8 * s, y - 5 * s, x - 12 * s, y - 12 * s, x - 4 * s, y - 6 * s);
    g.fillTriangle(x, y - 6 * s, x - 2 * s, y - 14 * s, x + 2 * s, y - 6 * s);
    g.fillTriangle(x + 8 * s, y - 5 * s, x + 12 * s, y - 12 * s, x + 4 * s, y - 6 * s);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x - 5 * s, y - 2 * s, 2 * s);
    g.fillCircle(x + 5 * s, y - 2 * s, 2 * s);
    g.fillStyle(flash ? 0xffffff : DARK, 1);
    g.fillCircle(x - 5 * s, y - 2 * s, 1 * s);
    g.fillCircle(x + 5 * s, y - 2 * s, 1 * s);
  } else if (type === 5) {
    // 召喚者：深色長袍＋發光法球。
    g.fillStyle(flash ? 0xffffff : 0x3d3555, 1);
    g.fillTriangle(x, y - 16 * s, x - 10 * s, y + 10 * s, x + 10 * s, y + 10 * s);
    g.fillStyle(flash ? 0xffffff : 0x2a2340, 1);
    g.fillCircle(x, y - 8 * s, 5 * s);
    g.fillStyle(flash ? 0xffffff : 0x9d7bff, 0.7 + 0.3 * Math.sin(time * 5));
    g.fillCircle(x + 11 * s, y - 6 * s, 3.5 * s);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x - 2 * s, y - 9 * s, 1.2 * s);
    g.fillCircle(x + 2 * s, y - 9 * s, 1.2 * s);
  } else if (type === 6) {
    // 分裂體：粉色雙核果凍。
    const wob = 1 + Math.sin(time * 5 + x * 0.1) * 0.08;
    g.fillStyle(flash ? 0xffffff : 0xe06ba8, 1);
    g.fillEllipse(x, y, 22 * s * wob, 15 * s / wob);
    g.fillStyle(flash ? 0xffffff : 0x8a2f5e, 1);
    g.fillCircle(x - 5 * s, y - 2 * s, 3 * s);
    g.fillCircle(x + 5 * s, y - 2 * s, 3 * s);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x - 5 * s, y - 4 * s, 1.4 * s);
    g.fillCircle(x + 5 * s, y - 4 * s, 1.4 * s);
  } else {
    // 未知類型沿用骷髏剪影。
    g.fillStyle(flash ? 0xffffff : 0xe8e0cc, 1);
    g.fillCircle(x, y - 6 * s, 8 * s);
    g.fillStyle(flash ? 0xffffff : DARK, 1);
    g.fillCircle(x - 3 * s, y - 7 * s, 2 * s);
    g.fillCircle(x + 3 * s, y - 7 * s, 2 * s);
  }
  drawMonsterOverlays(g, e, time);
  }
}

/** 背大袋子的小精靈（彩蛋本體與精靈國度怪共用）：尖耳＋大袋子，行走時輕微搖晃。 */
export function drawElfFigure(g: G, x: number, y: number, s: number, color: number, time: number, flash: boolean, withBag: boolean): void {
  const c = flash ? 0xffffff : color;
  const bob = Math.sin(time * 6 + x * 0.1) * 1.5 * s;
  // Shadow.
  g.fillStyle(0x000000, 0.3);
  g.fillEllipse(x, y + 9 * s, 18 * s, 5 * s);
  // Big bag on the back (left side).
  if (withBag) {
    g.fillStyle(flash ? 0xffffff : 0x8a6b3f, 1);
    g.fillEllipse(x - 11 * s, y - 2 * s + bob * 0.5, 13 * s, 15 * s);
    g.lineStyle(1.5, flash ? 0xffffff : 0x5d3d22, 1);
    g.lineBetween(x - 11 * s, y - 9 * s, x - 11 * s, y + 5 * s);
    g.fillStyle(flash ? 0xffffff : 0xe8cb65, 1);
    g.fillCircle(x - 11 * s, y - 9 * s, 2 * s);
  }
  // Body + head.
  g.fillStyle(c, 1);
  g.fillEllipse(x, y, 16 * s, 13 * s);
  g.fillStyle(flash ? 0xffffff : 0xffd9b3, 1);
  g.fillCircle(x, y - 10 * s, 7 * s);
  // Pointy ears.
  g.fillStyle(c, 1);
  g.fillTriangle(x - 7 * s, y - 12 * s, x - 14 * s, y - 18 * s, x - 5 * s, y - 15 * s);
  g.fillTriangle(x + 7 * s, y - 12 * s, x + 14 * s, y - 18 * s, x + 5 * s, y - 15 * s);
  // Eyes.
  g.fillStyle(flash ? 0xffffff : 0x2b2b2b, 1);
  g.fillCircle(x - 2.5 * s, y - 11 * s, 1.2 * s);
  g.fillCircle(x + 2.5 * s, y - 11 * s, 1.2 * s);
  // Feet.
  g.fillStyle(flash ? 0xffffff : 0x4a3423, 1);
  g.fillEllipse(x - 4 * s, y + 7 * s, 5 * s, 3 * s);
  g.fillEllipse(x + 4 * s, y + 7 * s, 5 * s, 3 * s);
}

/** 正式圖精靈的接觸影子：貼在腳底地面點（懸浮 bob 只動 sprite，影子不跟著浮）。 */
export function drawElfShadow(g: G, e: Enemy, pos: {x:number;y:number}, upright=0): void {
  const w = (e.kingdomBoss || e.boss) ? 44 : e.kingdomMini ? 32 : 26;
  billboard(g, pos.x, pos.y + 2, upright, (x, y) => {
    g.fillStyle(0x000000, 0.34); g.fillEllipse(x, y, w, w * 0.3);
    g.fillStyle(0x000000, 0.22); g.fillEllipse(x, y, w * 0.62, w * 0.19);
  });
}

/** 正式圖精靈覆蓋層：王國大 BOSS 的 2 階段光環＋皇冠（依放大後身高定位，皇冠在頭頂）。 */
export function drawElfOverlays(g: G, e: Enemy, time: number, pos: {x:number;y:number}, upright=0): void {
  if (!e.boss) return;
  billboard(g, pos.x, pos.y, upright, (x, y) => {
    if ((e.phase ?? 0) === 2) {
      const pulse2 = 0.3 + 0.15 * Math.sin(time * 6);
      g.lineStyle(2, 0xff8a3d, pulse2);
      g.strokeEllipse(x, y + 2, 88, 26);
    }
    const pulse = 0.3 + 0.15 * Math.sin(time * 4);
    g.lineStyle(2, 0xff5a4a, pulse);
    g.strokeEllipse(x, y + 2, 76, 22);
    // 皇冠：sprite 內容高約 61px，冠底壓在頭頂 y-56。
    g.fillStyle(0xf4d06f, 1);
    g.fillTriangle(x - 13, y - 56, x - 7, y - 68, x - 1, y - 56);
    g.fillTriangle(x - 1, y - 56, x + 5, y - 69, x + 11, y - 56);
    g.fillTriangle(x + 9, y - 56, x + 15, y - 67, x + 19, y - 56);
  });
}

/** 精靈國度傳送門：旋轉的紫色漩渦＋金色邊框。 */
export function drawPortal(g: G, x: number, y: number, time: number, upright=0): void {
  billboard(g,x,y,upright,(bx,by)=>drawPortalInner(g,bx,by,time));
}
function drawPortalInner(g: G, x: number, y: number, time: number): void {
  const pulse = 0.5 + 0.2 * Math.sin(time * 4);
  g.lineStyle(3, 0xc9a2ff, pulse);
  g.strokeEllipse(x, y, 44, 56);
  g.lineStyle(2, 0x8a5fd0, 0.8);
  g.beginPath();
  g.arc(x, y, 18, time * 2, time * 2 + Math.PI * 1.5);
  g.strokePath();
  g.fillStyle(0xe8cb65, 0.9);
  g.fillCircle(x, y - 26, 2.5);
  g.fillCircle(x, y + 26, 2.5);
}

/** 正式寶箱：木箱身＋弧形箱蓋＋金屬包邊＋鎖扣，箱底壓在地面 y+8、接觸影貼腳。 */
export function drawChest(g: G, x: number, y: number, time: number, upright=0): void {
  billboard(g,x,y,upright,(bx,by)=>drawChestInner(g,bx,by,time));
}
function drawChestInner(g: G, x: number, y: number, time: number): void {
  // 寶箱縮至約人物腳掌大小（2026-12-12 使用者：還是太大），略大於掉落物，貼地 X/Y 定住。
  const halo = 0.4 + 0.07 * Math.sin(time * 2);
  g.fillStyle(0x000000, 0.36); g.fillEllipse(x, y + 5, 18, 5); // 接觸影
  g.lineStyle(1.5, 0xf4d06f, halo); g.strokeEllipse(x, y + 4, 22, 7);
  g.fillStyle(0xf4d06f, 0.08); g.fillTriangle(x - 6, y + 4, x + 6, y + 4, x, y - 22);
  g.fillStyle(0x8a5f36, 1); g.fillRoundedRect(x - 8, y - 3, 16, 8, 2); // 箱身
  g.fillStyle(0x744c28, 1); g.fillRect(x - 8, y, 16, 1.2); g.fillRect(x - 8, y + 2.5, 16, 1.2);
  g.fillStyle(0x9a6c3e, 1); g.fillEllipse(x, y - 3, 16, 7); // 弧形箱蓋
  g.fillStyle(0xb07f4a, 0.9); g.fillEllipse(x - 2, y - 5, 8, 3);
  g.fillStyle(0xc9a24a, 1); g.fillRect(x - 8, y - 4, 2, 9); g.fillRect(x + 6, y - 4, 2, 9);
  g.fillRect(x - 1.5, y - 7, 3, 12);
  g.fillStyle(0xe8cb65, 1); g.fillRoundedRect(x - 2.5, y - 2, 5, 5, 1); // 鎖扣
  g.fillStyle(0x2b1d12, 1); g.fillCircle(x, y, 1.3);
  g.fillStyle(0xffffff, 0.85); g.fillCircle(x - 5, y - 6, 0.9);
}

/** Gold coin drop with shine. */
export function drawDrop(g: G, x: number, y: number, time: number, upright=0): void {
  billboard(g,x,y,upright,(bx,by)=>drawDropInner(g,bx,by,time));
}
function drawDropInner(g: G, x: number, y: number, time: number): void {
  // 金幣/經驗落地：地面接觸影子＋貼地橢圓幣面，磁吸時整體移動不飄。
  const shimmer = 0.85 + 0.15 * Math.sin(time * 5 + x);
  g.fillStyle(0x000000, 0.38); g.fillEllipse(x, y + 2, 11, 4);
  g.fillStyle(0xc9a24a, shimmer); g.fillEllipse(x, y, 9, 6);
  g.fillStyle(0xe8cb65, shimmer); g.fillEllipse(x, y - 1, 7.5, 5);
  g.fillStyle(0xffffff, 0.9); g.fillCircle(x - 2, y - 2.5, 1.2);
}

export type Fx = {
  kind: 'slash' | 'ring' | 'poof' | 'burst' | 'sparkle' | 'impact' | 'skill' | 'warn';
  skill?: string;
  x: number;
  y: number;
  t: number;
  ttl: number;
  angle?: number;
  color?: number;
  power?: number; // 打擊分級 1普攻 2暴擊/技能 3大王
};

/** Advance transient effects; expired ones are dropped. */
export function updateFx(fx: Fx[], dt: number): Fx[] {
  return fx.map((f) => ({...f, t: f.t + dt})).filter((f) => f.t < f.ttl);
}

/** Draw one transient effect; alpha fades with its remaining life. */
export function drawFx(g: G, f: Fx, upright=0): void {
  if(upright){billboard(g,f.x,f.y,upright,(bx,by)=>drawFxInner(g,{...f,x:bx,y:by}));return;}
  drawFxInner(g,f);
}
function prog0(f: Fx): number { return Math.min(1, f.t / f.ttl) * 4; }
function drawFxInner(g: G, f: Fx): void {
  const k = 1 - f.t / f.ttl;
  if (f.kind === 'slash') {
    // R2 打擊感：揮砍弧光隨進度掃過（方向正確），外白內金、帶殘影。
    const a = f.angle ?? 0;
    const prog = 1 - k;
    const sweep = a - 1.25 + prog * 2.5;
    const R = 44 * (f.power ?? 1);
    // 扇形光幕底層＋五層弧光拖尾，揮砍軌跡讀得出來
    g.fillStyle(f.color ?? 0xffe08a, 0.16 * k);
    g.fillTriangle(f.x, f.y,
      f.x + Math.cos(sweep - 0.85) * R, f.y + Math.sin(sweep - 0.85) * R,
      f.x + Math.cos(sweep + 0.1) * R, f.y + Math.sin(sweep + 0.1) * R);
    for (let i = 0; i < 8; i++) {
      const aa = sweep - i * 0.13;
      g.lineStyle(9 - i * 1.05, i === 0 ? 0xffffff : (f.color ?? 0xffe08a), (0.95 - i * 0.11) * k);
      g.beginPath();
      g.arc(f.x, f.y, R - i * 3.2, aa - 0.65, aa + 0.15);
      g.strokePath();
    }
    // 拖尾粒子火花沿弧飛散
    for (let i = 0; i < 12; i++) {
      const aa = sweep - (i % 6) * 0.16, rr = R - (i % 3) * 9 + prog * 14;
      g.fillStyle(i % 3 ? (f.color ?? 0xffe08a) : 0xffffff, 0.9 * k);
      g.fillCircle(f.x + Math.cos(aa) * rr, f.y + Math.sin(aa) * rr, 2.2 * k + .6);
    }
    g.fillStyle(0xffffff, 0.9 * k);
    g.fillCircle(f.x + Math.cos(sweep) * R, f.y + Math.sin(sweep) * R, 4);
  } else if (f.kind === 'impact') {
    const c = f.color ?? 0xffe08a;
    const pw = f.power ?? 1;
    g.fillStyle(0xffffff, 0.85 * k);
    g.fillCircle(f.x, f.y, (5 - prog0(f)) * pw + 1);
    g.lineStyle(3, c, 0.95 * k);
    g.strokeCircle(f.x, f.y, (5 + (f.t / f.ttl) * 18) * pw);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      const r0 = (6 + (f.t / f.ttl) * 16) * pw;
      g.lineStyle(2.5, i % 2 ? c : 0xffffff, 0.9 * k);
      g.lineBetween(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0, f.x + Math.cos(a) * (r0 + 8 * pw), f.y + Math.sin(a) * (r0 + 8 * pw));
    }
  } else if (f.kind === 'ring') {
    g.lineStyle(2.5, f.color ?? 0x7fe3ff, 0.8 * k);
    g.strokeCircle(f.x, f.y, 8 + (f.t / f.ttl) * 30);
  } else if (f.kind === 'poof') {
    // 死亡消散：煙塵擴散＋魂火上升淡出。
    const prog = f.t / f.ttl;
    g.fillStyle(0xcfd6de, 0.55 * k);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      g.fillCircle(f.x + Math.cos(a) * prog * 15, f.y - 6 + Math.sin(a) * prog * 9, 5 * k + 1);
    }
    // 擊殺爆裂碎片向外飛散
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const rr = prog * (26 + (i % 3) * 9);
      g.fillStyle(i % 2 ? 0xffe08a : 0xffffff, 0.9 * k);
      g.fillCircle(f.x + Math.cos(a) * rr, f.y - 8 + Math.sin(a) * rr * 0.7 + prog * prog * 12, 2.4 * k + .5);
    }
    g.fillStyle(0xbfe8ff, 0.9 * k);
    for (let i = 0; i < 4; i++)
      g.fillEllipse(f.x + (i - 1.5) * 7 + Math.sin(prog * 6 + i) * 3, f.y - 10 - prog * 34, 4.5 * k + 1, 8 * k + 2);
  } else if (f.kind === 'burst') {
    const c = f.color ?? 0xf4d06f;
    g.lineStyle(2.5, c, 0.9 * k);
    g.strokeCircle(f.x, f.y, 6 + (f.t / f.ttl) * 34);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r0 = 10 + (f.t / f.ttl) * 22;
      g.lineStyle(2, c, 0.8 * k);
      g.lineBetween(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0, f.x + Math.cos(a) * (r0 + 8), f.y + Math.sin(a) * (r0 + 8));
    }
  } else if (f.kind === 'warn') {
    // BOSS 地面預警：紅圈收縮，圈滿即出招，玩家看得懂要躲。
    const prog = f.t / f.ttl;
    g.fillStyle(0xff4444, 0.14 + 0.2 * prog);
    g.fillCircle(f.x, f.y, 90);
    g.lineStyle(3.5, 0xff5544, 0.65 + 0.35 * Math.sin(prog * 18));
    g.strokeCircle(f.x, f.y, 90);
    g.lineStyle(2.5, 0xffcc66, 0.95);
    g.strokeCircle(f.x, f.y, 90 * prog);
    for (let i = 0; i < 12; i++) { // 邊緣刻度向內收，讀得出出招時機
      const a = (i / 12) * Math.PI * 2 + prog * 1.5;
      g.lineStyle(3, 0xff7766, 0.9);
      g.lineBetween(f.x + Math.cos(a) * 90, f.y + Math.sin(a) * 90,
        f.x + Math.cos(a) * (90 - 6 - prog * 10), f.y + Math.sin(a) * (90 - 6 - prog * 10));
    }
  } else if (f.kind === 'skill') {
    // 20 技能專屬特效（程式粒子，GPT 特效圖之後替換）：形狀/顏色逐技能不同。
    const prog = f.t / f.ttl;
    const P: Record<string, {c:number;c2:number;shape:string}> = {
      strike:{c:0xff5544,c2:0xffcc66,shape:'slash'}, cleave:{c:0x7fd08a,c2:0xffffff,shape:'arc'},
      fireball:{c:0xff7722,c2:0xffcc33,shape:'flame'}, frost:{c:0x7fd4ff,c2:0xffffff,shape:'snow'},
      multishot:{c:0xd8c9a3,c2:0xffffff,shape:'arrows'}, quake:{c:0xb07a3f,c2:0x6b4a2a,shape:'crack'},
      spark:{c:0xb07fe8,c2:0xffffff,shape:'bolt'}, backstab:{c:0x5a3a7a,c2:0xb07fe8,shape:'slash'},
      venom:{c:0x66cc44,c2:0xaaff88,shape:'bubbles'}, burst:{c:0x5aa9e6,c2:0xffffff,shape:'ring'},
      power:{c:0xf0b84a,c2:0xffffff,shape:'rise'}, haste:{c:0x7fe3ff,c2:0xffffff,shape:'lines'},
      guard:{c:0xf0d88a,c2:0xffffff,shape:'shield'}, swift:{c:0x8affc9,c2:0xffffff,shape:'lines'},
      crit:{c:0xff4444,c2:0xffcc66,shape:'star'}, vitality:{c:0xff8ab1,c2:0x7fd08a,shape:'rise'},
      aim:{c:0xff5544,c2:0xffffff,shape:'target'}, ward:{c:0xfff2a8,c2:0xffffff,shape:'shield'},
      brave:{c:0xff8844,c2:0xffe08a,shape:'slash'}, whirl:{c:0x9ad8e8,c2:0xffffff,shape:'arc'},
      stone:{c:0xb8a888,c2:0xe8dcc0,shape:'arrows'}, mend:{c:0x66dd88,c2:0xccffdd,shape:'rise'},
      training:{c:0xf0a84a,c2:0xffffff,shape:'rise'}, tough:{c:0xc8b088,c2:0xffffff,shape:'shield'},
      bladewave:{c:0x7fd4ff,c2:0xffffff,shape:'arc'}, cyclone:{c:0x9ad8e8,c2:0xffffff,shape:'arc'},
      thunder:{c:0xffe14a,c2:0xffffff,shape:'bolt'}, missile:{c:0xb07fe8,c2:0xffd8ff,shape:'flame'},
      pierce:{c:0xd8c9a3,c2:0xffffff,shape:'arrows'}, arrowrain2:{c:0xa8c686,c2:0xffffff,shape:'arrows'},
      trap:{c:0xff7722,c2:0xffcc33,shape:'flame'}, shieldbash:{c:0xf0d88a,c2:0xffffff,shape:'shield'},
      holysmash:{c:0xfff2a8,c2:0xffffff,shape:'ring'}, bulwark:{c:0x66dd88,c2:0xccffdd,shape:'rise'},
      soulbolt:{c:0x9ad8ff,c2:0xffffff,shape:'flame'}, spiritnova:{c:0xffb8d8,c2:0xffffff,shape:'ring'},
      bloom:{c:0xff9ac6,c2:0xccffdd,shape:'rise'}, shadowstrike:{c:0x3a2a5a,c2:0xb07fe8,shape:'slash'},
      fan:{c:0x8a8aa8,c2:0xffffff,shape:'arrows'}, swordmaster:{c:0xffcc66,c2:0xffffff,shape:'rise'},
      ironwill:{c:0xcc3355,c2:0xff8ab1,shape:'shield'}, focus:{c:0x7fd4ff,c2:0xffffff,shape:'rise'},
      manashield:{c:0x5aa9e6,c2:0xffffff,shape:'shield'}, windrunner:{c:0x8affc9,c2:0xffffff,shape:'lines'},
      thorns:{c:0x66aa44,c2:0xaaff88,shape:'shield'}, spiritbond:{c:0xffb8d8,c2:0xffffff,shape:'rise'},
      assassination:{c:0xff4444,c2:0xffffff,shape:'target'}, shadowstep:{c:0x5a3a7a,c2:0xffffff,shape:'lines'},
      regen:{c:0x66cc88,c2:0xaaffcc,shape:'rise'}, leech:{c:0xcc3355,c2:0xff8ab1,shape:'bubbles'},
    };
    const cfg = P[f.skill ?? 'burst'] ?? P.burst;
    const R = 20 + prog * 68;
    // 特效加強一級（2026-12-12）：多層光暈＋垂直光柱＋雙衝擊波＋螺旋粒子＋地面殘留，
    // 20 技能形狀/顏色 distinct 不變；半透明不遮擋怪物掉落座標，物件池上限在 main 控制。
    g.fillStyle(cfg.c, 0.13 * k); g.fillCircle(f.x, f.y - 8, 38 + prog * 44);
    g.fillStyle(cfg.c, 0.18 * k); g.fillCircle(f.x, f.y - 8, 26 + prog * 32);
    g.fillStyle(0xffffff, 0.26 * k); g.fillCircle(f.x, f.y - 8, 13 + prog * 16);
    // 垂直光柱（觸發瞬間最亮，隨進度收束）
    const pillarW = (1 - prog) * 30 + 7;
    g.fillStyle(cfg.c2, 0.20 * k);
    g.fillTriangle(f.x - pillarW, f.y + 10, f.x + pillarW, f.y + 10, f.x, f.y - 96 - prog * 26);
    g.fillStyle(0xffffff, 0.16 * k);
    g.fillTriangle(f.x - pillarW * .45, f.y + 10, f.x + pillarW * .45, f.y + 10, f.x, f.y - 110 - prog * 30);
    // 地面殘留：技能色橢圓緩慢淡出（prog 後段仍可見）
    g.fillStyle(cfg.c, 0.20 * k * k); g.fillEllipse(f.x, f.y + 11, R * 1.9, R * .55);
    g.fillStyle(cfg.c2, 0.12 * k * k); g.fillEllipse(f.x, f.y + 11, R * 1.25, R * .36);
    // 雙衝擊波橢圓（外快內慢）
    g.lineStyle(3.6, cfg.c, 0.85 * k); g.strokeEllipse(f.x, f.y + 10, R * 2.25, R * .66);
    g.lineStyle(2.2, cfg.c2, 0.7 * k); g.strokeEllipse(f.x, f.y + 10, R * 1.6, R * .47);
    g.lineStyle(1.4, 0xffffff, 0.5 * k); g.strokeEllipse(f.x, f.y + 10, R * 1.05, R * .3);
    // 螺旋上升粒子＋拖尾小點
    for (let i = 0; i < 24; i++) { const a = i * 2.399 + prog * 3.4; const rr = R * (0.5 + (i % 5) * .15);
      const px = f.x + Math.cos(a) * rr, py = f.y - 6 + Math.sin(a) * rr * .55 - prog * 30;
      g.fillStyle(i % 2 ? cfg.c : cfg.c2, 0.9 * k);
      g.fillCircle(px, py, 2.8 * k + .8);
      g.fillStyle(0xffffff, 0.55 * k);
      g.fillCircle(px - Math.cos(a) * 5, py + 4, 1.5 * k + .4); }
    // 放射火花（衝擊感）
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + prog * .8;
      const r0 = R * .72, r1 = R * (1.02 + (i % 3) * .12);
      g.lineStyle(2.4, i % 2 ? cfg.c : cfg.c2, 0.8 * k);
      g.lineBetween(f.x + Math.cos(a) * r0, f.y - 6 + Math.sin(a) * r0 * .6,
        f.x + Math.cos(a) * r1, f.y - 6 + Math.sin(a) * r1 * .6); }
    if (cfg.shape === 'slash' || cfg.shape === 'arc') {
      for (let i = 0; i < 3; i++) { g.lineStyle(8 - i * 2, i ? cfg.c : cfg.c2, k * (1 - i * .25));
        g.beginPath(); g.arc(f.x, f.y, R - i * 7, -2.4 + prog * 2.2, -1.2 + prog * 2.2); g.strokePath(); }
    } else if (cfg.shape === 'flame') {
      // 火球爆炸：白熱核心＋火焰舌＋餘燼上升＋地面焦痕殘留
      g.fillStyle(0xffffff, .9 * k); g.fillCircle(f.x, f.y - 8, 13 * k + 3);
      g.fillStyle(cfg.c2, .85 * k); g.fillCircle(f.x, f.y - 8, 20 * k + 5);
      for (let i = 0; i < 12; i++) { const a = i * 2.4; const rr = prog * (30 + (i % 4) * 11);
        g.fillStyle(i % 2 ? cfg.c : cfg.c2, k * .9);
        g.fillEllipse(f.x + Math.cos(a) * rr, f.y - 8 - prog * 30 + Math.sin(a) * rr * .5, 9 - prog * 4, 13 - prog * 6); }
      for (let i = 0; i < 10; i++) { g.fillStyle(0xffcc66, k);
        g.fillCircle(f.x + Math.sin(i * 3.7) * 30, f.y - prog * 58 - (i % 3) * 9, 1.8); }
      g.fillStyle(0x3a2415, .35 * k); g.fillEllipse(f.x, f.y + 11, R * 1.5, R * .4);
    } else if (cfg.shape === 'bubbles') {
      // 毒霧擴散：地面霧團＋泡泡上升＋殘留毒圈
      g.fillStyle(cfg.c, .22 * k); g.fillEllipse(f.x, f.y + 8, R * 2.2, R * .7);
      for (let i = 0; i < 14; i++) { const a = i * 2.4; const rr = prog * (26 + (i % 4) * 10);
        g.fillStyle(i % 2 ? cfg.c : cfg.c2, k * .8);
        g.fillCircle(f.x + Math.cos(a) * rr, f.y - prog * 34 + Math.sin(a) * rr * .45, 6.5 - prog * 3);
        g.fillStyle(0xffffff, k * .5); g.fillCircle(f.x + Math.cos(a) * rr - 2, f.y - prog * 34 + Math.sin(a) * rr * .45 - 2, 1.6); }
    } else if (cfg.shape === 'snow') {
      // 冰霜碎裂：冰晶尖刺＋碎片飛散＋地面凍圈
      g.fillStyle(cfg.c, .18 * k); g.fillEllipse(f.x, f.y + 10, R * 2, R * .58);
      for (let i = 0; i < 9; i++) { const a = i * Math.PI * 2 / 9 + prog * .6;
        const tx = f.x + Math.cos(a) * R, ty = f.y - 4 + Math.sin(a) * R * .7;
        g.fillStyle(i % 2 ? cfg.c : cfg.c2, k * .95);
        g.fillTriangle(f.x + Math.cos(a + 1.57) * 6, f.y - 4 + Math.sin(a + 1.57) * 4, f.x + Math.cos(a - 1.57) * 6, f.y - 4 + Math.sin(a - 1.57) * 4, tx, ty);
        g.fillCircle(tx, ty, 2.6); }
      for (let i = 0; i < 10; i++) { const a = i * 2.8; g.fillStyle(0xffffff, k);
        g.fillCircle(f.x + Math.cos(a) * prog * 58, f.y - 14 + Math.sin(a) * prog * 30 + prog * prog * 22, 1.9); }
    } else if (cfg.shape === 'star') {
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + prog;
        g.lineStyle(3.5, cfg.c, k); g.lineBetween(f.x, f.y - 6, f.x + Math.cos(a) * R, f.y - 6 + Math.sin(a) * R);
        g.fillStyle(cfg.c2, k); g.fillCircle(f.x + Math.cos(a) * R, f.y - 6 + Math.sin(a) * R, 3.4); }
    } else if (cfg.shape === 'arrows' || cfg.shape === 'lines') {
      for (let i = -2; i <= 2; i++) { g.lineStyle(3, cfg.c, k);
        g.lineBetween(f.x - 34 + prog * 50, f.y + i * 13, f.x - 8 + prog * 50, f.y + i * 13); }
    } else if (cfg.shape === 'crack') {
      g.lineStyle(3, cfg.c2, k);
      for (let i = 0; i < 7; i++) { const a = i * .9; g.lineBetween(f.x, f.y + 8, f.x + Math.cos(a) * R, f.y + 8 + Math.sin(a) * R * .35); }
      g.fillStyle(cfg.c, k * .7); g.fillEllipse(f.x, f.y + 8, R * 1.7, R * .5);
      for (let i = 0; i < 9; i++) { const a = i * 2.5; const rr = prog * 52;
        g.fillStyle(i % 2 ? cfg.c : cfg.c2, k);
        g.fillRect(f.x + Math.cos(a) * rr - 3, f.y + 4 + Math.sin(a) * rr * .35 - prog * (1 - prog) * 90, 6, 5); }
    } else if (cfg.shape === 'bolt') {
      g.lineStyle(3.5, cfg.c, k); let px = f.x - 26, py = f.y - 34;
      for (let i = 1; i <= 5; i++) { const nx = f.x - 26 + i * 11, ny = f.y - 34 + i * 13 + (i % 2 ? 9 : -9);
        g.lineBetween(px, py, nx, ny); px = nx; py = ny; }
      for (let br = 0; br < 3; br++) { g.lineStyle(2.2, cfg.c, k * .85); let qx = f.x, qy = f.y - 10; const ba = br * 2.1 + .6;
        for (let i = 1; i <= 4; i++) { const nx = f.x + Math.cos(ba) * i * 15 + (i % 2 ? 7 : -7), ny = f.y - 10 + Math.sin(ba) * i * 11 + (i % 2 ? -6 : 6);
          g.lineBetween(qx, qy, nx, ny); qx = nx; qy = ny; } }
      g.fillStyle(0xffffff, .8 * k); g.fillCircle(f.x, f.y - 10, 6 * k + 2);
      g.lineStyle(2, cfg.c2, k); g.strokeCircle(f.x, f.y, R * .7);
    } else if (cfg.shape === 'shield') {
      g.lineStyle(3.5, cfg.c, k * .9); g.strokeEllipse(f.x, f.y - 8, 52, 72);
      g.lineStyle(2, cfg.c2, k * .7); g.strokeEllipse(f.x, f.y - 8, 42, 60);
    } else if (cfg.shape === 'target') {
      g.lineStyle(2.5, cfg.c, k); g.strokeCircle(f.x, f.y, R * .8); g.strokeCircle(f.x, f.y, R * .45);
      g.lineBetween(f.x - R, f.y, f.x + R, f.y); g.lineBetween(f.x, f.y - R, f.x, f.y + R);
    } else if (cfg.shape === 'rise') {
      for (let i = 0; i < 8; i++) { g.fillStyle(i % 2 ? cfg.c : cfg.c2, k);
        g.fillCircle(f.x + Math.sin(i * 2.7) * 22, f.y + 14 - prog * 52 - (i % 3) * 8, 3.2); }
    } else {
      g.lineStyle(4, cfg.c, k); g.strokeCircle(f.x, f.y, R);
      g.lineStyle(2, cfg.c2, k); g.strokeCircle(f.x, f.y, R * .65);
    }
  } else {
    const c = f.color ?? 0xfff2a8;
    g.lineStyle(1.5, c, 0.9 * k);
    const r = 3 + (f.t / f.ttl) * 5;
    g.lineBetween(f.x - r, f.y, f.x + r, f.y);
    g.lineBetween(f.x, f.y - r, f.x, f.y + r);
    g.fillStyle(c, 0.9 * k);
    g.fillCircle(f.x, f.y, 1.8);
  }
}
