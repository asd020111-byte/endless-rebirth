import Phaser from 'phaser';
import {direction, type Direction} from './art';
import type {ArtRenderer} from './render-art';
import type {Enemy} from './combat';
import {ELF_COLORS} from './timed';
import {bossArtFor} from './content';

// 怪物正式美術（2026-12-11）：7 種小怪＋森王 BOSS，8 方向靜態圖，
// manifest.monsters 的 key 為 `<id>/<direction>`，圖為 160x160、腳底錨點 (80,156)。
// 小精靈／精靈國度怪（elf / elfColor / kingdomBoss）2026-12-12 起改用正式圖
// elf-thief.png（manifest key `elf/s`，單張正面、逃跑方向水平翻轉）；
// 貼圖未載入時回傳 null，由 polish.drawMonster 的程式繪製 fallback。
export const MONSTER_IDS = ['slime', 'bat', 'skeleton', 'archer', 'charger', 'summoner', 'splitter'] as const;
export type MonsterId = (typeof MONSTER_IDS)[number];
export const MONSTER_DIRS = ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'] as const;

export function monsterKey(e: Enemy, dungeonId?: string): string | null {
  if (e.elf || e.elfColor !== undefined || e.kingdomBoss) return null;
  // 大王專屬美術依副本（森王維持既有八方向圖）；小王仍用森王圖（各關小王專屬圖製作中）。
  if (e.boss && e.bigBoss) return bossArtFor(dungeonId);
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
  if (e.bigBoss || e.kingdomBoss) return 0.47; // BOSS圖內容高153px，0.47≈72px=2倍主角（星界守衛含長槍高，另由 bossArtScale 放大）
  if (e.boss) return 0.35; // 153*0.35≈54px=1.5倍主角
  if (e.elite) return (e.type??0)===0?0.165:0.33; // 精英史萊姆同步縮小一倍，其餘精英≈39px
  return (e.type??0)===0?0.118:0.235; // 普通史萊姆縮小一倍（2026-12-13 使用者截圖） // 小怪再縮小（2026-12-12）：約主角0.78倍，精英/小王/大王不動
}
// 星界守衛圖含長槍，身體約佔圖高 69%，放大倍率補償使身體與其他大王同高。
export function bossArtScale(id: string | null, e: Enemy): number {
  return id === 'boss-abyss' && e.bigBoss ? 0.62 : monsterScale(e);
}
export function isElf(e: Enemy): boolean {
  return !!(e.elf || e.elfColor !== undefined || e.kingdomBoss);
}
// 精靈圖內容高 122px（160 畫布、腳底錨點 156）：偷寶精靈 0.30≈37px≈主角高、
// 王國小怪 1.25 倍、王國大 BOSS 放大至約 61px（皇冠/光環由 polish 疊加）。
export function elfScale(e: Enemy): number {
  if (e.kingdomBoss || e.boss) return 0.50;
  if (e.kingdomMini) return 0.375;
  return 0.30;
}
// 王國彩色精靈以 elfColor tint 區分（與白色混 45% 避免乘色過暗）；
// 偷寶精靈本體與王國大 BOSS 不染色。
export function elfTint(e: Enemy): number {
  if (e.elf || e.kingdomBoss || e.elfColor === undefined) return 0xffffff;
  const c = ELF_COLORS[e.elfColor % ELF_COLORS.length];
  const mix = (shift: number) => Math.round(((c >> shift) & 0xff) * 0.55 + 0xff * 0.45);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}
export function monsterTier(e: Enemy): 'normal'|'elite'|'mini'|'big' {
  if (e.bigBoss || e.kingdomBoss) return 'big';
  if (e.boss) return 'mini';
  if (e.elite) return 'elite';
  return 'normal';
}

type Track={x:number;y:number;rp:{x:number;y:number};dir:Direction;pend?:Direction;pendN?:number;key:string;tier:string;dist:number;seen:number};
export class MonsterRenderer {
  private sprites: Phaser.GameObjects.Image[] = [];
  private elfSprites: Phaser.GameObjects.Image[] = [];
  private elfFlip: {x: number; flip: boolean}[] = [];
  private tracks: Track[] = [];
  private assigned = new Map<number,Track>();
  private frameNo = 0;
  private upright = 0;
  private dungeonId: string | undefined;
  setUpright(a:number){this.upright=a;}
  constructor(
    private scene: Phaser.Scene,
    private art: ArtRenderer,
  ) {}

  /**
   * 每幀先把敵人配對到上一幀的追蹤軌跡（同種類+最近位置）。
   * 舊版以陣列 index 追蹤：怪物死亡/生成使 index 位移，sprite 直接跳到
   * 另一隻怪身上瞬移亂飛。配對後渲染位置只沿自己軌跡平滑移動。
   */
  beginFrame(enemies: Enemy[], dungeonId?: string, player?: {x:number;y:number}): void {
    this.dungeonId = dungeonId;
    this.frameNo++;
    this.assigned.clear();
    const used=new Set<Track>();
    let order=enemies.map((e,i)=>({e,i,key:monsterKey(e,this.dungeonId),tier:monsterTier(e)})).filter(o=>o.key);
    // 暴動效能：配對只做最近 130 隻普通怪＋精英以上（渲染上限內），
    // 空間格查鄰格（2026-12-13 卡死根治：舊版全配對 O(n²)＋逐對重算
    // monsterKey，250 隻怪每幀數萬次運算，手機卡死）。
    if(player&&order.length>150){const normals=order.filter(o=>o.tier==='normal').map(o=>({...o,d:(o.e.x-player.x)**2+(o.e.y-player.y)**2})).sort((a,b)=>a.d-b.d).slice(0,130);order=[...normals,...order.filter(o=>o.tier!=='normal')];}
    const grid=new Map<string,Track[]>();
    for(const t of this.tracks){const k=Math.floor(t.x/90)+','+Math.floor(t.y/90);const a=grid.get(k);if(a)a.push(t);else grid.set(k,[t]);}
    // 先配距離最近者，避免擁擠時交叉配錯。
    const pairs:{i:number;t:Track;d:number}[]=[];
    for(const {e,i,key,tier} of order){
      const cx=Math.floor(e.x/90),cy=Math.floor(e.y/90);
      for(let gx=cx-1;gx<=cx+1;gx++)for(let gy=cy-1;gy<=cy+1;gy++)
      for(const t of grid.get(gx+','+gy)??[]){
        if(t.key!==key||t.tier!==tier)continue;
        const d=(e.x-t.x)**2+(e.y-t.y)**2;if(d<8100)pairs.push({i,t,d});
      }
    }
    pairs.sort((a,b)=>a.d-b.d);
    for(const {i,t} of pairs){if(used.has(t)||this.assigned.has(i))continue;used.add(t);this.assigned.set(i,t);}
    for(const {e,i,key,tier} of order)if(!this.assigned.has(i)){
      const t:Track={x:e.x,y:e.y,rp:{x:e.x,y:e.y},dir:'s',key:key!,tier,dist:0,seen:this.frameNo};
      this.tracks.push(t);this.assigned.set(i,t);
    }
    for(const [i,t] of this.assigned){t.seen=this.frameNo;const e=enemies[i];t.dist+=Math.hypot(e.x-t.x,e.y-t.y);t.x=e.x;t.y=e.y;}
    this.tracks=this.tracks.filter(t=>this.frameNo-t.seen<=2);
  }

  /** 畫一隻怪物的正式美術；回傳渲染位置（影子/覆蓋層同點），無貼圖回傳 null。 */
  drawOne(e: Enemy, index: number, time: number, flash: boolean, dt=1/60): {x:number;y:number}|null {
    const id = monsterKey(e, this.dungeonId);
    if (!id) return null;
    const t=this.assigned.get(index)??{x:e.x,y:e.y,rp:{x:e.x,y:e.y},dir:'s' as Direction,key:id,tier:monsterTier(e),dist:0,seen:this.frameNo};
    const dx=e.x-t.rp.x, dy=e.y-t.rp.y;
    // 方向遲滯：新方向連續 4 幀成立才換圖，避免斜向邊界跳格。
    if (Math.hypot(dx,dy)>1.2) {
      const want=direction(dx,dy,t.dir);
      if(want===t.dir){t.pend=undefined;t.pendN=0;}
      else if(want===t.pend){t.pendN=(t.pendN??0)+1;if(t.pendN>=4){t.dir=want;t.pend=undefined;t.pendN=0;}}
      else{t.pend=want;t.pendN=1;}
    }
    // 怪物走動動畫（2026-12-12）：骷髏/蝙蝠/野豬有正式動畫幀，依累積移動距離推進，
    // 停下不亂動、速度快慢節奏同步。骷髏幀為右側走路（西向翻轉），野豬正面奔跑
    // （南向三方向用動畫幀、其餘用八方向靜態），蝙蝠正面振翅（西向翻轉）。
    const WALK:Record<string,number>={slime:8,skeleton:9,bat:7,charger:8,archer:8,summoner:8,splitter:8,boss:8};
    const moving=Math.hypot(dx,dy)>0.4;
    let path:string|null=null;let flip=false;
    if(WALK[id]&&moving&&(id!=='charger'||['s','se','sw'].includes(t.dir))){
      const vHash=((this.dungeonId?.length??0)*7+(e.variant??0)*3+(e.type??0));const stride=(id==='slime'?6:id==='bat'?7:id==='boss'?14:9)*(0.8+(vHash%5)*0.12); // 每種步頻不同 // 森王步幅大，幀推進較慢不滑步
      const frame=Math.floor(t.dist/stride)%WALK[id];
      path=this.art.monsterPath(`${id}/walk/${frame}`);
      flip=(['skeleton','bat','archer','summoner','splitter','boss'].includes(id)&&['w','nw','sw'].includes(t.dir))||(id==='charger'&&t.dir==='sw');
    }
    // 專屬小怪圖（25種）：stage/<關>-<變體>/s 優先，缺圖 fallback 基礎怪並標製作中（不假冒）。
    const stageDir=!e.boss&&e.variant!==undefined&&this.dungeonId?this.art.monsterPath(`stage/${this.dungeonId}-${e.variant}/${t.dir}`):null;
    const stagePath=stageDir??(!e.boss&&e.variant!==undefined&&this.dungeonId?this.art.monsterPath(`stage/${this.dungeonId}-${e.variant}/s`):null);
    if(stagePath){path=stagePath;flip=!stageDir&&['w','nw','sw'].includes(t.dir);}
    path??=this.art.monsterPath(`${id}/${t.dir}`)??this.art.monsterPath(`${id}/s`);
    // 單張正面大王圖（boss-mist/ruins/ember/abyss）：朝西移動水平翻轉。
    if(id.startsWith('boss-')&&['w','nw','sw'].includes(t.dir))flip=true;
    if(!path||!this.scene.textures.exists(path))return null;
    const s=this.sprites[index]??(this.sprites[index]=this.scene.add.image(0,0,path));
    // 渲染位置以固定上限速度趨近邏輯位置：擊退滑行連續、永不瞬移。
    t.rp.x=e.x;t.rp.y=e.y; // 渲染位置=世界座標，禁止平滑偏移（相對地面漂移）
    const fly=(e.type??0)===1&&!e.boss;
    // 地面怪腳底貼地不加起伏/擠壓/呼吸（靜態圖脈動=浮空感）；蝙蝠固定高度小幅上下。
    const bob=fly?-16+Math.sin(t.dist/9)*1.2:0; // 振翅依移動距離推進，速度快慢節奏同步、停下不亂拍
    // 其餘怪物步伐節奏：依距離小幅上下擠壓＋傾斜，腳底錨點不浮空；攻擊前撲在接近玩家時觸發。
    const vHash2=((this.dungeonId?.length??0)*11+(e.variant??0)*5+(e.type??0)*2);const gait=moving?Math.sin(t.dist/(5+(vHash2%5)))*(0.6+(vHash2%4)*0.25):0; // 每種走路節奏/幅度不同
    // 攻擊前撲：攻擊冷卻將至（cd<0.18）時朝移動方向前撲 4px（純視覺，影子/座標不動）。
    const lunge=(e.cd??9)<0.18&&moving?2+(vHash2%4):0; // 攻擊前撲幅度每種不同
    const ld=Math.hypot(dx,dy)||1;const lx=dx/ld*lunge,ly=dy/ld*lunge;
    const squash=(1+gait*0.045)*(flash?0.88:1); // 受擊擠壓：閃白同時壓扁，腳底錨點不動
    s.setTexture(path).setOrigin(0.5,156/160)
      .setFlipX(flip)
      .setScale(bossArtScale(id,e)/Math.sqrt(squash),bossArtScale(id,e)*squash)
      .setRotation(this.upright+gait*(0.02+(vHash2%4)*0.02))
      .setPosition(t.rp.x+lx,t.rp.y+bob+ly)
      .setDepth(t.rp.y*0.01+(fly?0.001:0))
      .setVisible(true);
    if(flash)s.setTintFill(0xffffff);else s.clearTint();
    this.elfSprites[index]?.setVisible(false);
    return {x:t.rp.x,y:t.rp.y};
  }

  /** 畫小精靈／精靈國度怪正式圖；回傳腳底渲染位置（影子同點），無貼圖回傳 null 走程式繪製。 */
  drawElf(e: Enemy, index: number, time: number, flash: boolean): {x:number;y:number}|null {
    if (!isElf(e)) return null;
    const path = this.art.monsterPath('elf/s');
    if (!path || !this.scene.textures.exists(path)) return null;
    const s = this.elfSprites[index] ?? (this.elfSprites[index] = this.scene.add.image(0, 0, path));
    // 逃跑/移動方向水平翻轉（累積位移 >6px 才切換，避免抖動）。
    const f = this.elfFlip[index] ?? (this.elfFlip[index] = {x: e.x, flip: false});
    if (Math.abs(e.x - f.x) > 6) { f.flip = e.x < f.x; f.x = e.x; }
    // 翅膀小幅懸浮（±1.2px），影子留在地面點，不顯浮空。
    const bob = Math.sin(time * 5 + index * 1.7) * 1.2;
    const sc = elfScale(e);
    s.setTexture(path).setOrigin(0.5, 156/160)
      .setScale(sc, sc)
      .setFlipX(f.flip)
      .setRotation(this.upright)
      .setPosition(e.x, e.y + bob)
      .setDepth(e.y * 0.01 + 0.001)
      .setVisible(true);
    if (flash) s.setTintFill(0xffffff);
    else { const t = elfTint(e); if (t === 0xffffff) s.clearTint(); else s.setTint(t); }
    this.sprites[index]?.setVisible(false);
    return {x: e.x, y: e.y};
  }

  hideIndex(i:number):void{this.sprites[i]?.setVisible(false);this.elfSprites[i]?.setVisible(false);}
  endFrame(count:number):void{
    for(let i=count;i<this.sprites.length;i++)this.sprites[i].setVisible(false);
    for(let i=count;i<this.elfSprites.length;i++)this.elfSprites[i].setVisible(false);
  }
}
