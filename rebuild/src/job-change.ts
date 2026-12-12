// 一轉轉職流程（2026-12-12 使用者確認照規劃）：
// 達成 Lv10+擊殺森王 → 公會 NPC 驚嘆號/主城提示 → 公會接待員六職業介紹
// → 二次確認（初心者技能保留）→ 轉職演出光效+稱號 → 引導選 4 職業技能
// +贈職業武器 T1+天賦樹職業起點解鎖（本職起點免費，見 talent-web）。
// 二轉僅預留說明，不假功能。已轉職舊存檔不受影響。
import type {Profile,Stats} from './domain';
import {jobs,skills,changeJob,jobChangeStatus,type Job} from './skills';
import {weaponStyle,weaponKindForJob} from './weapon';
import {grant,equip,BACKPACK_CAPACITY,type Item} from './equipment';
import {freshAchievements} from './achievements';

export interface JobInfo{job:Job;name:string;role:string;weapon:string;weaponDesc:string;skillNames:string[];preview:string}
const ROLES:Record<string,string>={
 sword:'近戰主力：大弧揮砍清怪，攻守均衡',
 mage:'遠程法術：投射與範圍爆發，脆皮高傷',
 ranger:'遠程射手：射程最遠、暴擊與機動',
 guardian:'坦克守護：盾擊震退、減傷站場',
 summoner:'召喚連鎖：魔導書連鎖彈與再生',
 shadow:'刺客爆發：雙段連擊、背刺高暴擊',
};
export const JOB_LIST=(Object.keys(jobs).filter(j=>j!=='novice') as Job[]);
export function jobInfo(job:Job):JobInfo{
 const w=weaponStyle(weaponKindForJob(job),job);
 const skillNames=skills.filter(s=>s.job===job).map(s=>s.name+(s.kind==='passive'?'（被動）':''));
 return {job,name:jobs[job],role:ROLES[job]??'',weapon:w.icon+' '+w.name,weaponDesc:w.desc,
  skillNames,preview:`${jobs[job]}：${ROLES[job]??''}。武器${w.name}——${w.desc}。專屬技能：${skillNames.join('、')||'（與通用技能共用）'}。`};
}
export const jobTitle=(job:Job)=>jobs[job]+'・一轉';
export function jobWeaponItem(job:Job):Item{
 const kind=weaponKindForJob(job);const w=weaponStyle(kind,job);
 const primary:Partial<Stats>=job==='mage'||job==='summoner'?{int:4,dex:2}:job==='ranger'?{dex:4,agi:2}
  :job==='shadow'?{agi:4,luk:2}:job==='guardian'?{vit:4,str:2}:{str:4,vit:2};
 return {id:'job-weapon-'+job,slot:'weapon',quality:'fine',affixes:primary,upgrade:0,refine:0,enchant:{},
  asset:'equipment/weapon/'+kind+'/fine',weaponKind:kind,equipTier:1,
  legacyData:{name:'公會'+w.name,tier:1,affixes:[]}};
}
/** 是否可轉職（驚嘆號/提示顯示條件）。 */
export const canJobChange=(p:Profile)=>jobChangeStatus(p).can;
/**
 * 執行轉職：換職業＋贈 T1 職業武器（武器欄空則直接裝備）＋稱號。
 * 背包滿且武器未贈過時先擋下提示整理，避免贈品遺失；初心者技能保留
 * （loadoutOf 已允許 novice 技能轉職後使用），技能配置不清除。
 */
export function performJobChange(p:Profile,job:Job):Profile{
 if(!canJobChange(p))throw Error('轉職條件未滿足：需永久 Lv10 且擊殺過森王');
 const item=jobWeaponItem(job);
 const hasWeapon=(p.inventory?.items??[]).some(i=>i.id===item.id);
 if(!hasWeapon&&(p.inventory?.items.length??0)>=BACKPACK_CAPACITY)
  throw Error('背包已滿，請先整理背包再轉職（公會贈送的職業武器需要空間）');
 let next=changeJob(p,job);
 if(!hasWeapon){next=grant(next,item);
  if(!next.inventory?.equipped.weapon)next=equip(next,item.id);}
 const a=next.achievements??freshAchievements();
 const title=jobTitle(job);
 next={...next,achievements:{...a,titles:a.titles.includes(title)?a.titles:[...a.titles,title],activeTitle:title}};
 return next;
}
export const SECOND_JOB_NOTE='二轉（進階職業）規劃中：目前尚未開放，達成條件與開放時間將於後續版本公告。';
