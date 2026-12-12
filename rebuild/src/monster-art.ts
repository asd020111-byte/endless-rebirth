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
  // 四階大小（2026-12-12 使用者定版）：普通≈主角高、精英1.1倍（靠名牌/光環/血條區分）、
  // 小王1.5倍、大王2倍。主角世界內容高=136*0.4*0.66≈36px（render-art 比例標準）；
  // 小怪圖內容高108-129px（均~118），普通0.30≈35px≈主角高。舊版誤以主角62px計，
  // 普通怪變1.7倍主角高壓滿畫面（2026-12-12 截圖不合格）。
  if (e.bigBoss || e.kingdomBoss) return 0.47; // BOSS圖內容高153px，0.47≈72px=2倍主角
  if (e.boss) return 0.35; // 153*0.35≈54px=1.5倍主角
  if (e.elite) return 0.33; // ≈39px=1.1倍主角
  return 0.30;
}
export function monsterTier(e: Enemy): 'normal'|'elite'|'mini'|'big' {
  if (e.bigBoss || e.kingdomBoss) return 'big';
  if (e.boss) return 'mini';
  if (e.elite) return 'elite';
  return 'normal';
}

export class MonsterRenderer {
  private sprites: Phaser.GameObjects.Image[] = [];
  private last = new Map<number, {x: number; y: number; dir: Direction; pend?: Direction; pendN?: number}>();
  private renderPos = new Map<number,{x:number;y:number}>();
  private ghosts: Phaser.GameObjects.Image[] = [];
  private ghostState = new Map<number,{t:number}>();
  private lastPath = new Map<number,string>();
  private upright = 0;
  setUpright(a:number){this.upright=a;}
  constructor(
    private scene: Phaser.Scene,
    private art: ArtRenderer,
  ) {}

  /** 畫一隻怪物的正式美術；無對應貼圖時回傳 false，呼叫端改畫程式剪影。 */
  drawOne(e: Enemy, index: number, time: number, flash: boolean, dt=1/60): boolean {
    const id = monsterKey(e);
    if (!id) return false;
    const prev = this.last.get(index);
    const dx = prev ? e.x - prev.x : 0;
    const dy = prev ? e.y - prev.y : 0;
    // 方向遲滯：新方向需連續 3 幀成立才換圖，避免斜向邊界逐幀跳格。
    let dir: Direction = prev?.dir ?? 's';
    if (prev && Math.hypot(dx, dy) > 0.05) {
      const want = direction(dx, dy, prev.dir);
      if (want === prev.dir) { prev.pend = undefined; prev.pendN = 0; }
      else if (want === prev.pend) { prev.pendN = (prev.pendN ?? 0) + 1; if (prev.pendN >= 3) { dir = want; prev.pend = undefined; prev.pendN = 0; } }
      else { prev.pend = want; prev.pendN = 1; }
    }
    this.last.set(index, {x: e.x, y: e.y, dir, pend: prev?.pend, pendN: prev?.pendN});
    const path = this.art.monsterPath(`${id}/${dir}`);
    if (!path || !this.scene.textures.exists(path)) return false;
    const s = this.sprites[index] ?? (this.sprites[index] = this.scene.add.image(0, 0, path));
    // 方向換圖交叉淡化殘影，消除跳格感。
    if (this.lastPath.get(index) && this.lastPath.get(index) !== path) {
      const gh = this.ghosts[index] ?? (this.ghosts[index] = this.scene.add.image(0, 0, path));
      gh.setTexture(this.lastPath.get(index)!).setOrigin(0.5, 156/160)
        .setScale(s.scaleX, s.scaleY).setPosition(s.x, s.y).setRotation(s.rotation)
        .setDepth(s.depth - 0.001).setAlpha(0.45).setVisible(true);
      this.ghostState.set(index, {t: 0});
    }
    this.lastPath.set(index, path);
    const gs = this.ghostState.get(index);
    if (gs && this.ghosts[index]?.visible) {
      gs.t = Math.min(1, gs.t + dt * 7);
      this.ghosts[index].setAlpha(0.45 * (1 - gs.t) * (1 - gs.t));
      if (gs.t >= 1) this.ghosts[index].setVisible(false);
    }
    // 渲染位置平滑趨近實體位置，移動連貫不抖動。
    const rp = this.renderPos.get(index) ?? {x: e.x, y: e.y};
    const k = Math.hypot(e.x - rp.x, e.y - rp.y) > 60 ? 1 : 1 - Math.exp(-dt * 16); // 幀率獨立平滑
    rp.x += (e.x - rp.x) * k; rp.y += (e.y - rp.y) * k;
    this.renderPos.set(index, rp);
    // 滑順：起伏相位依移動、擠壓拉伸、速度傾斜，受擊前撲感由 flash 縮放補。
    const speed = Math.hypot(dx, dy);
    const phase = time * (speed > 0.1 ? 9 : 4) + e.x * 0.1 + index;
    const fly=(e.type??0)===1; // 蝙蝠固定飛行高度，影子在正下方地面（main 繪製）
    const bob = fly ? -16+Math.sin(phase)*1.6 : -Math.abs(Math.sin(phase)) * (speed > 0.1 ? 0.9 : 0.4); // 地面怪小起伏不浮空
    const squash = 1 + Math.sin(phase * 2) * (25/1000) + (flash ? -0.06 : 0);
    const breathe = 1 + Math.sin(time * 4 + e.y * 0.05) * 0.02;
    s.setTexture(path)
      .setOrigin(0.5, 156/160)
      .setScale(monsterScale(e) * breathe, monsterScale(e) * breathe * squash)
      .setRotation(this.upright+Math.max(-0.08, Math.min(0.08, dx * 0.01)))
      .setPosition(rp.x, rp.y + bob)
      .setDepth(rp.y * 0.01 + (fly?0.001:0))
      .setVisible(true);
    if (flash) s.setTintFill(0xffffff);
    else s.clearTint();
    return true;
  }

  /** 每幀結尾呼叫：隱藏本幀未用到的 sprite，並丟棄已消失敵人的方向紀錄。 */
  endFrame(count: number): void {
    for (let i = count; i < this.sprites.length; i++) this.sprites[i].setVisible(false);
    for (let i = count; i < this.ghosts.length; i++) this.ghosts[i]?.setVisible(false);
    for (const k of [...this.last.keys()]) if (k >= count) this.last.delete(k);
  }
}
