import type {Profile} from './domain';import {equipTierMul,equipTierLabel,type Item} from './equipment';import {BALANCE} from './balance';
export const sets=[['翠木長劍','林語兜帽','疾風皮靴','森王之心'],['遺跡胸甲','符文手套','古代法杖','遺跡守衛之盾'],['星界吊墜','虛空面具','暗星手套','星界雷霆']];
export function legacyAffixes(i:Item){const a=i.legacyData?.affixes;return (Array.isArray(a)?a:[{key:i.legacyData?.key,val:i.legacyData?.val}]).filter(x=>x&&typeof x.key==='string'&&typeof x.val==='number'&&Number.isFinite(x.val)&&x.val>=0) as {key:string;val:number}[];}
export function forgeStat(p:Profile,k:string){let v=0;const counts=[0,0,0],bonus:Record<string,number>[]=[{move:12,heal:1},{guard:8,haste:10},{crit:8,chain:1}];for(const id of Object.values(p.inventory?.equipped??{})){const i=p.inventory?.items.find(x=>x.id===id);if(!i)continue;const j=sets.findIndex(s=>s.includes(String(i.legacyData?.name)));if(j>=0)counts[j]++;for(const a of legacyAffixes(i))if(a.key===k)v+=a.val*(1+.05*i.refine);if(i.legacyData?.unique==='星火之心'&&k==='burn')v+=15;if(i.legacyData?.unique==='雷霆之誓'&&k==='chain')v+=3;if(i.legacyData?.unique==='永生之盾'&&k==='heal')v+=3;const uq:Record<string,[string,number]>={'翠語之心':['heal',3],'翠語羽翼':['move',14],'霧光之心':['guard',8],'霧光面紗':['crit',8],'遺跡精靈核':['guard',10],'遺跡羽翼':['move',16],'餘燼精靈核':['burn',18],'餘燼羽翼':['haste',12],'星界精靈核':['chain',4],'星界羽翼':['crit',12]};const u=uq[String(i.legacyData?.unique)];if(u&&k===u[0])v+=u[1];}for(let j=0;j<3;j++)if(counts[j]>=2)v+=bonus[j][k]??0;return k==='chain'?Math.floor(v):v;}
export function refineLegacy(p:Profile,id:string):Profile{const i=p.inventory,a=i?.items.find(x=>x.id===id);if(p.run||!i||!a||a.refine>=10)throw Error('不可精煉');const n=a.refine+1;if((i.powder??0)<n||p.gold<BALANCE.forge.refineGoldPerLevel*n)throw Error('粉末或金幣不足');return {...p,gold:p.gold-BALANCE.forge.refineGoldPerLevel*n,inventory:{...i,powder:(i.powder??0)-n,items:i.items.map(x=>x.id===id?{...x,refine:n}:x)}};}

const keys=['power','crit','haste','burn','chain','guard','heal','thorn','move'];
import {QUALITY_MUL,QUALITY_IDS} from './quality';
import {rollSkillAffix,skillAffixText} from './skill-affix';
import {weaponKindForJob,weaponStyle} from './weapon';
const value=(k:string,t:number,equipTier=1)=>Math.max(1,Math.round((k==='heal'||k==='chain'?1:3)*QUALITY_MUL[QUALITY_IDS[Math.min(4,t)]]*equipTierMul(equipTier)));
export function rerollAffix(p:Profile,id:string,j:number,roll:number):Profile{const i=p.inventory,a=i?.items.find(x=>x.id===id);if(p.run||!i||!a||!Number.isInteger(j)||j<1||!Number.isFinite(roll)||roll<0||roll>=1||p.gold<BALANCE.forge.rerollGold||(i.powder??0)<BALANCE.forge.rerollPowder)throw Error('不可洗鍊');const affixes=legacyAffixes(a),pool=keys.filter(k=>!affixes.some(x=>x.key===k));if(!affixes[j]||!pool.length)throw Error('不可洗鍊固定詞綴');const k=pool[Math.floor(roll*pool.length)],tier=Math.max(0,Math.min(3,Number(a.legacyData?.tier??0)));affixes[j]={key:k,val:value(k,tier,a.equipTier??1)};return {...p,gold:p.gold-BALANCE.forge.rerollGold,inventory:{...i,powder:(i.powder??0)-BALANCE.forge.rerollPowder,items:i.items.map(x=>x.id===id?{...x,legacyData:{...x.legacyData,affixes}}:x)}};}
export const regionalSlots=[['weapon','helmet','boots','necklace'],['armor','gloves','weapon','armor'],['necklace','helmet','gloves','weapon']] as const;
const primary=[['power','heal','move','heal'],['guard','haste','burn','thorn'],['chain','crit','power','chain']];
export function regionalReward(id:string,region:number,index=3,tier=3,job='novice',rng:()=>number=Math.random,equipTier=1):Item{
 if(!Number.isInteger(region)||region<0||region>2||!Number.isInteger(index)||index<0||index>3||!Number.isInteger(tier)||tier<0||tier>4)throw Error('Invalid region');
 const slot=regionalSlots[region][index],k=primary[region][index],pool=keys.filter(x=>x!==k),affixes=[{key:k,val:value(k,tier,equipTier)}];
 // 詞條數依品質：一般1/優良2/稀有3/史詩4；傳說4詞綴+第5詞條職業限定技能強化。
 for(let i=0;i<Math.min(3,tier);i++){const x=pool.splice(Math.floor(rng()*pool.length),1)[0];affixes.push({key:x,val:value(x,tier,equipTier)});}
 const item:Item={id,slot,quality:QUALITY_IDS[tier],affixes:{},upgrade:0,refine:0,enchant:{},asset:'equipment/'+slot+'/'+QUALITY_IDS[tier],legacyData:{name:sets[region][index],tier,affixes},equipTier:Math.max(1,Math.min(5,equipTier))};
 if(tier===4)item.skillAffix=rollSkillAffix(job,rng);
 if(slot==='weapon'){item.weaponKind=weaponKindForJob(job);item.asset='equipment/weapon/'+item.weaponKind+'/'+QUALITY_IDS[tier];}
 return item;
}

// 結算畫面預覽通關獎勵（結算時才發放）：名稱／部位／品質與 regionalReward 預設參數一致。
export function regionalRewardPreview(region:number,index=3,tier=3,equipTier=1){if(!Number.isInteger(region)||region<0||region>2||!Number.isInteger(index)||index<0||index>3||!Number.isInteger(tier)||tier<0||tier>4)throw Error('Invalid region');return {name:'T'+Math.max(1,Math.min(5,equipTier))+' '+sets[region][index],slot:regionalSlots[region][index],quality:QUALITY_IDS[tier],equipTier};}

// 裝備實際效果說明（2026-12-12 物品檢查）：與 effective()/forgeStat 實際生效一致，
// 含六維詞綴、附魔、強化/精煉加成、區域裝備 legacy 詞綴（精煉每級 +5%）、套裝與獨特效果。
export const AFFIX_NAMES:Record<string,string>={power:'攻擊力',crit:'暴擊率%',haste:'攻速%',burn:'燃燒',chain:'連鎖目標',guard:'減傷%',heal:'命中回復',thorn:'反傷',move:'移動速度',hp:'生命',str:'力量',agi:'敏捷',vit:'體質',int:'智力',dex:'靈巧',luk:'幸運'};
export function itemEffectText(item:Item):string{
 const parts:string[]=[equipTierLabel(item)];
 for(const [k,v] of Object.entries({...item.affixes,...item.enchant}))if(v)parts.push((AFFIX_NAMES[k]??k)+' +'+v);
 if(item.upgrade+item.refine>0)parts.push((item.slot==='weapon'?'力量':'體質')+' +'+(item.upgrade+item.refine)+'（強化/精煉）');
 for(const a of legacyAffixes(item))parts.push((AFFIX_NAMES[a.key]??a.key)+' +'+(a.val*(1+.05*item.refine)).toFixed(1).replace(/\.0$/,''));
 const name=String(item.legacyData?.name??'');
 if(name)parts.push('「'+name+'」');
 const setIdx=sets.findIndex(x=>x.includes(name));
 if(setIdx>=0)parts.push('套裝2件：'+['移動速度 +12、命中回復 +1','減傷 +8%、攻速 +10%','暴擊率 +8%、連鎖目標 +1'][setIdx]);
 if(item.legacyData?.unique)parts.push('獨特：'+String(item.legacyData.unique));
 if(item.slot==='weapon'){const w=weaponStyle(item.weaponKind);parts.push(w.icon+' '+w.name+'（'+w.desc+'）');}
 if(item.skillAffix)parts.push(skillAffixText(item.skillAffix));
 return parts.length?parts.join('／'):'無附加效果';
}
