import {effective} from './equipment';
import {talentStat,keystoneEffects} from './growth';
import {talentFx} from './talent-web';
import {forgeStat} from './forge';
import {awakeningStat} from './awakening';
import {supportStat} from './support';
import {attackPower,buffRank,type BuffState} from './skills';
import {maxHp} from './domain';
import type {Profile} from './domain';
// 階段 A：六維實效。AGI／DEX／LUK／INT 過去在戰鬥公式中完全無讀取，
// 現在每點都有感；公式集中於此，戰鬥報告可見。
// AGI：攻速 +2%／點（折算進攻擊冷卻）、移速 +1.5／點
// DEX：暴擊率 +1.5%／點
// LUK：暴擊傷害 +5%／點、掉落金幣 +1／每 5 點、傳奇掉落率 +0.1%／點
// INT：技能傷害 +3%／點、技能冷卻 -2%／點（上限 -50%）
// STR／VIT 維持原公式（攻擊、HP）。升級門檻不動：副本 level×5、永久 level×10。
export interface DerivedStats{attackSpeed:number;moveSpeed:number;critRate:number;critDamage:number;skillDamage:number;cooldownReduction:number;dropGold:number;legendBonus:number;reactionBonus:number;guardBonus:number;}
export function derivedStats(p:Profile,b?:BuffState):DerivedStats{
 const e=effective(p);
 const haste=supportStat(p,'haste')+talentStat(p,'haste')+awakeningStat(p,'haste')+forgeStat(p,'haste');
 const crit=supportStat(p,'crit')+talentStat(p,'crit')+awakeningStat(p,'crit')+forgeStat(p,'crit');
 const k=keystoneEffects(p);const fx=talentFx(p);
 // 階段 B 副本被動：瞄準（暴傷 +0.2／級）、疾風步（移速 +10／級）、暴擊精通（暴擊率 +5%／級）。
 const run={swift:buffRank(p,b,'swift')+1.2*buffRank(p,b,'windrunner')+buffRank(p,b,'shadowstep'),crit:buffRank(p,b,'crit')+1.2*buffRank(p,b,'assassination'),aim:buffRank(p,b,'aim')}; // 被動增益持續期間才生效
 return {
  attackSpeed:1+(haste+e.agi*2)/100,
  moveSpeed:(150+(fx.move??0)*1.5)+forgeStat(p,'move')+awakeningStat(p,'move')+e.agi*1.5+(run.swift??0)*10,
  critRate:Math.min(1,(crit+e.dex*1.5+(run.crit??0)*5)/100),
  critDamage:2+e.luk*0.05+k.war*0.5+(fx.critDmg??0)/100+(run.aim??0)*0.2,
  skillDamage:1+e.int*0.03+k.time*0.1+(fx.skillDmg??0)/100,
  cooldownReduction:Math.min(.6,e.int*0.02+k.time*0.08+(fx.cd??0)/100),
  dropGold:Math.floor(e.luk/5),
  legendBonus:e.luk*0.001,
  reactionBonus:1+k.elem*0.25+(fx.element??0)/100,
  guardBonus:k.guard*0.1+(fx.guard??0)/100,
 };
}
export function derivedText(p:Profile):string{const d=derivedStats(p);return '攻擊 '+Math.round(attackPower(p))+'｜HP '+maxHp(p)+'｜攻速 ×'+d.attackSpeed.toFixed(2)+'｜移速 '+Math.round(d.moveSpeed)+'｜暴擊 '+(d.critRate*100).toFixed(1)+'%｜暴傷 ×'+d.critDamage.toFixed(2)+'｜技能傷害 ×'+d.skillDamage.toFixed(2)+'｜技能冷卻 -'+Math.round(d.cooldownReduction*100)+'%｜掉落金幣 +'+d.dropGold;}
