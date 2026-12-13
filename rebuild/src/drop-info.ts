// 掉落說明（2026-12-12 使用者要求）：每關掉落一覽＋每隻怪物掉落說明。
// 所有數值直接讀實際掉落表（BALANCE／quality／forge sets／supplies mats／cards），
// 與 combat.ts 擊殺掉落邏輯一致，不另寫死假數值：
// - 裝備：普通 BALANCE.boss.dropRate、精英 eliteDropRate、小王/大王必掉；
//   品項=regionalReward(region, boss?3:min(type,3))，品質保底階 普通0/精英1/小王2/大王3，
//   品質機率=QUALITY_CHANCE（尋寶率另加成）。
// - 卡片：balance.cards 各階機率，種類與被擊殺怪物一致。
// - 材料：每殺必得 mats[region][min(type,2)]×1，王星界印記×3（harvest）。
// - 寶箱：每殺 BALANCE.chest.dropChance，地上上限 maxOnGround，開箱費階梯。
import {BALANCE} from './balance';
import {monsterTypes,monsterLevelRangeText,bossNameFor,stageMonsters,waveTargetFor,type StageMonster} from './content';
import {sets,regionalSlots} from './forge';
import {mats} from './supplies';
import {QUALITY_IDS,QUALITY_NAMES,QUALITY_CHANCE} from './quality';
import {cardName,cardEffectText,bossCardId} from './cards';
import {SLOT_NAMES} from './rarity';

const pct=(v:number)=>{const n=v*100;return (Number.isInteger(n)?String(n):n.toFixed(1))+'%';};
export const qualityChanceText=QUALITY_IDS.map(q=>QUALITY_NAMES[q]+' '+pct(QUALITY_CHANCE[q])).join('／');
export const EQUIP_DROP_TEXT=`裝備掉率（固定，掉寶率不影響掉率、只提高品質機率）：普通怪 ${pct(BALANCE.boss.dropRate)}／精英 ${pct(BALANCE.boss.eliteDropRate)}／小王・大王必掉；品質保底 普通怪一般起、精英優良起、小王稀有起、大王史詩起（傳說靠機率+尋寶率）；詞條數 一般1/優良2/稀有3/史詩4/傳說5，傳說第5詞條為當前職業技能強化；武器依當前職業（初心者短劍/劍士長劍/法師法杖/遊俠弓/守護者盾錘/召喚師魔導書/暗影者匕首）`;
export const CARD_DROP_TEXT=`卡片掉率：小怪 ${pct(BALANCE.cards.normalChance)}／小王 ${pct(BALANCE.cards.miniChance)}／王卡 ${pct(BALANCE.cards.bigChance)}（掉寶率加成相對上限 +10%，最高小怪 1.1%／小王 0.55%／王卡 0.11%）`;
export const HEAL_DROP_TEXT=`補血道具：小怪 ${pct(BALANCE.healDrop.chance)} 掉落，拾取回復 ${pct(BALANCE.healDrop.healFrac)} 最大血量（滿血不拾取；其餘回復靠回復技能／吸血／再生／天賦）`;
export const MAGNET_DROP_TEXT=`磁鐵：副本擊殺 ${pct(BALANCE.magnetDrop.chance)} 掉落（地上最多 ${BALANCE.magnetDrop.maxOnGround} 個），拾取吸附全場經驗／金幣／卡片／補血／寶箱到腳下`;
export const CHEST_DROP_TEXT=`寶箱：每殺 ${pct(BALANCE.chest.dropChance)} 掉落（地上最多 ${BALANCE.chest.maxOnGround} 個，開箱費 ${BALANCE.chest.baseCost}G 起每開一個 +${BALANCE.chest.costStep}G 副本金幣）`;

/** 某怪物種類在某區域的專屬裝備（與 combat regionalReward index 規則一致）。 */
export function monsterEquipDrop(type:number,region:number,boss=false):{name:string;slot:string}{
 const index=boss?3:Math.min(type,3);
 return {name:sets[region][index],slot:SLOT_NAMES[regionalSlots[region][index]]??regionalSlots[region][index]};
}
/** 某怪物種類在某區域的必得材料。 */
export function monsterMaterialDrop(type:number,region:number,boss=false):string{
 return boss?'星界印記×3':(mats[region]?.[Math.min(type,2)]??'')+'×1';
}
/** 單隻怪物掉落說明（圖鑑/副本詳情共用）。variant 為該關專屬怪物時顯示專屬名/特性與對應掉落。 */
export function monsterDropText(type:number,region:number,variant?:StageMonster,dungeonId?:string):string{
 const m=monsterTypes[type];if(!m)return '';
 const eq=variant?{name:sets[region][variant.equipIndex],slot:SLOT_NAMES[regionalSlots[region][variant.equipIndex]]}:monsterEquipDrop(type,region);
 const cardId=variant&&dungeonId?'m'+type+'-'+dungeonId+'-normal':'m'+type+'-normal';
 const mat=variant?(mats[region]?.[variant.matIndex]??'')+'×1':monsterMaterialDrop(type,region);
 return `${variant?variant.name+'（'+variant.trait+'，出現率約 '+variant.weight+'%）':m.name}：裝備傾向「${eq.name}」（${eq.slot}，普通 ${pct(BALANCE.boss.dropRate)}／精英 ${pct(BALANCE.boss.eliteDropRate)}）｜卡片「${cardName(cardId)}」小怪 ${pct(BALANCE.cards.normalChance)}（精英同屬小怪類 ${pct(BALANCE.cards.eliteChance)}，${cardEffectText(cardId)}）｜材料 ${mat} 必得｜補血道具 ${pct(BALANCE.healDrop.chance)}（回復 ${pct(BALANCE.healDrop.healFrac)} 最大血量）`;
}
/** 王（小王/大王）掉落說明。 */
export function bossDropText(region:number,dungeonId?:string):string{
 const eq=monsterEquipDrop(0,region,true);
 return `小王／大王（${bossNameFor(dungeonId)}）：裝備「${eq.name}」（${eq.slot}）必掉（小王稀有起／大王史詩起）｜卡片 小王 ${pct(BALANCE.cards.miniChance)}／王卡「${cardName(bossCardId(dungeonId))}」${pct(BALANCE.cards.bigChance)}｜材料 ${monsterMaterialDrop(0,region,true)} 必得`;
}
/** 每關掉落一覽（副本詳情顯示；dungeon 需含 id/region/monsters）。 */
export function dungeonDropLines(d:{id:string;region:number;monsters:readonly number[];tier?:number}):string[]{
 return [
  monsterLevelRangeText(d.id)+'，隨時間遞增',
  '裝備階級：T'+(d.tier??1)+'（第一關 T1、第二關 T2、遺跡 T3、火山 T4、深淵 T5，基礎強度依 T 階遞增）',
  '掉落一覽：'+EQUIP_DROP_TEXT,
  '品質機率（基礎）：'+qualityChanceText+'（尋寶率提高高品質機率）',
  CARD_DROP_TEXT+'；'+CHEST_DROP_TEXT+'；'+HEAL_DROP_TEXT+'；'+MAGNET_DROP_TEXT,
  '本關專屬小怪 5 種，波次擊殺要求 '+waveTargetFor(d.id)+'／波（共 7 波，達標可下一波、打完提前打王）',
  ...stageMonsters(d.id).map(v=>monsterDropText(v.type,d.region,v,d.id)),
  bossDropText(d.region,d.id),
  `通關獎勵：永久金幣 ${BALANCE.clear.gold}G（依難度倍率）＋「${sets[d.region][3]}」（${SLOT_NAMES[regionalSlots[d.region][3]]}・史詩）`,
 ];
}
