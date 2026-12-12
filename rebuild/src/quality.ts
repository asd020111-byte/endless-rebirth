// 統一品質分級（2026-12-12 使用者設計，參考 RO Survivors 邏輯不複製素材）：
// 一般 < 優良 < 稀有 < 史詩 < 傳說。技能分支與裝備掉落共用同一套
// 出現機率（遞減）與強度倍率（遞增有感但不崩平衡，模擬校準見報告）。
export const QUALITY_IDS=['normal','fine','rare','epic','legendary'] as const;
export type QualityId=typeof QUALITY_IDS[number];
export const QUALITY_NAMES:Record<QualityId,string>={normal:'一般',fine:'優良',rare:'稀有',epic:'史詩',legendary:'傳說'};
export const QUALITY_COLORS:Record<QualityId,string>={normal:'#d8d5c9',fine:'#7fd08a',rare:'#5aa9e6',epic:'#b07fe8',legendary:'#f0b84a'};
export const QUALITY_HEX:Record<QualityId,number>={normal:0xd8d5c9,fine:0x7fd08a,rare:0x5aa9e6,epic:0xb07fe8,legendary:0xf0b84a};
// 出現機率：一般 55%、優良 27%、稀有 12%、史詩 4.5%、傳說 1.5%
export const QUALITY_CHANCE:Record<QualityId,number>={normal:.55,fine:.27,rare:.12,epic:.045,legendary:.015};
// 強度倍率：一般基準 1，傳說 3.6 倍（分支強化量/裝備詞綴共用）
export const QUALITY_MUL:Record<QualityId,number>={normal:1,fine:1.35,rare:1.8,epic:2.5,legendary:3.6};
export function rollQuality(rng:()=>number=Math.random,minTier=0):QualityId{
 const pool=QUALITY_IDS.slice(Math.max(0,Math.min(4,minTier)));
 const total=pool.reduce((a,q)=>a+QUALITY_CHANCE[q],0);
 let roll=rng()*total;
 for(const q of pool){roll-=QUALITY_CHANCE[q];if(roll<=0)return q;}
 return pool[pool.length-1];
}
export const qualityTier=(q:string)=>Math.max(0,QUALITY_IDS.indexOf(q as QualityId));

// 尋寶率（2026-12-12）：來源=穿戴裝備品質+卡片收藏+幸運+天賦點數。
// 遞減收益：d=尋寶率/100，權重加成係數 d/(1+d)（永遠 <1，不翻倍），
// 品質越高加成倍率越大（一般0/優良0.5/稀有1/史詩1.8/傳說3）。
import type {Profile} from './domain';
export function treasureRate(p:Profile):number{
 let v=0;const qv:Record<string,number>={normal:0,fine:2,rare:5,epic:10,legendary:18};
 for(const id of Object.values(p.inventory?.equipped??{})){const it=p.inventory?.items.find(x=>x.id===id);if(it)v+=qv[it.quality]??0;}
 v+=Math.min(20,Object.values(p.cards??{}).reduce((a,b)=>a+b,0)*.2);
 v+=(p.stats?.luk??1)*.5;
 v+=(p.talentWeb?.nodes.length??0)*.3;
 return Math.round(v*10)/10;
}
const TREASURE_K:Record<QualityId,number>={normal:0,fine:.5,rare:1,epic:1.8,legendary:3};
export function qualityProbabilities(rate:number,minTier=0):Record<QualityId,number>{
 const d=Math.max(0,rate)/100,f=d/(1+d),out={} as Record<QualityId,number>;let total=0;
 for(const q of QUALITY_IDS){out[q]=qualityTier(q)<minTier?0:QUALITY_CHANCE[q]*(1+TREASURE_K[q]*f);total+=out[q];}
 for(const q of QUALITY_IDS)out[q]/=total;
 return out;
}
export function rollQualityTreasure(rate:number,rng:()=>number=Math.random,minTier=0):QualityId{
 const probs=qualityProbabilities(rate,minTier);let roll=rng();
 for(const q of QUALITY_IDS){roll-=probs[q];if(roll<=0)return q;}
 return 'legendary';
}
// EXP 等級差遞減：角色高於怪物每級遞減，保底 10%；怪物等級>=角色給完整經驗。
export function expDecayFactor(charLevel:number,monsterLevel:number):number{
 const diff=charLevel-monsterLevel;
 if(diff<=0)return 1;
 return Math.max(.1,1/(1+.22*diff));
}
