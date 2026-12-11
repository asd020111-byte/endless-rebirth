import Phaser from 'phaser';
import {direction, type Direction} from './art';
import type {ArtRenderer} from './render-art';
import type {Enemy} from './combat';

// 怪物正式美術（2026-12-11）：7 種小怪＋森王 BOSS，8 方向靜態圖，
// manifest.monsters 的 key 為 `<id>/<direction>`，圖為 160x160、腳底錨點 (80,156)。
// 小精靈／精靈國度怪（elf / elfColor / kingdomBoss）不走此管線，維持程式繪製。
export const MONSTER_IDS = ['slime', 'bat', 'skeleton', 'archer', 'charger', 'summoner', 'splitter'] as const;
export type MonsterId = (typeof MONSTER_IDS)[number];
export const MONSTER_DIRS = ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'] as const;

export function monsterKey(e: Enemy): string | null {
  if (e.elf || e.elfColor !== undefined || e.kingdomBoss) return null;
  if (e.boss) return 'boss';
  const type = e.type ?? 0;
  return MONSTER_IDS[type] ?? null;
}

// 顯示倍率：怪物圖 160x160、圖內身高約 110-150px；玩家正式圖高約 54px（世界座標），
// 小怪約 40-45px 高、精英約 50px、BOSS 約 95px，避免蝙蝠比角色大一倍的畸形比例。
export function monsterScale(e: Enemy): number {
  if (e.boss) return 0.62;
  if (e.elite) return 0.42;
  return 0.36;
}

export class MonsterRenderer {
  private sprites: Phaser.GameObjects.Image[] = [];
  private last = new Map<number, {x: number; y: number; dir: Direction}>();
  constructor(
    private scene: Phaser.Scene,
    private art: ArtRenderer,
  ) {}

  /** 畫一隻怪物的正式美術；無對應貼圖時回傳 false，呼叫端改畫程式剪影。 */
  drawOne(e: Enemy, index: number, time: number, flash: boolean): boolean {
    const id = monsterKey(e);
    if (!id) return false;
    const prev = this.last.get(index);
    const dx = prev ? e.x - prev.x : 0;
    const dy = prev ? e.y - prev.y : 0;
    const dir = prev ? direction(dx, dy, prev.dir) : 's';
    this.last.set(index, {x: e.x, y: e.y, dir});
    const path = this.art.monsterPath(`${id}/${dir}`);
    if (!path || !this.scene.textures.exists(path)) return false;
    const s = this.sprites[index] ?? (this.sprites[index] = this.scene.add.image(0, 0, path));
    const bob = Math.sin(time * 5 + e.x * 0.1) * 2;
    // R2：腳底 Y 排序（不再固定 0.5），呼吸微縮放；受擊閃爍由 tint 處理。
    const breathe = 1 + Math.sin(time * 4 + e.y * 0.05) * 0.02;
    s.setTexture(path)
      .setOrigin(0.5, 1)
      .setScale(monsterScale(e) * breathe)
      .setPosition(e.x, e.y + 9 + bob)
      .setDepth(e.y * 0.01)
      .setVisible(true);
    if (flash) s.setTintFill(0xffffff);
    else s.clearTint();
    return true;
  }

  /** 每幀結尾呼叫：隱藏本幀未用到的 sprite，並丟棄已消失敵人的方向紀錄。 */
  endFrame(count: number): void {
    for (let i = count; i < this.sprites.length; i++) this.sprites[i].setVisible(false);
    for (const k of [...this.last.keys()]) if (k >= count) this.last.delete(k);
  }
}
