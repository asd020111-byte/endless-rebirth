// 職業外觀美術狀態（2026-12-13 女角職業線盤點，誠實標示不假裝）：
// - 女角六職業服裝預覽圖已完成（轉職面板顯示，assets/jobs/female/<job>.png）。
// - 世界紙娃娃：女/男初心者 idle/walk/attack 八方向正式圖已完成；
//   六職業專屬服裝的八方向紙娃娃（idle/walk/attack 分層）製作中，
//   目前世界外觀為初心者服裝＋職業服裝色調區別（JOB_WORLD_TINT 淡色染色），
//   職業差異另由武器樣式（長劍/法杖/弓/盾錘/魔導書/匕首）與技能特效表現。
// - 女角職業世界圖（media-generation-female-jobs-world-*）比例約 2.5 頭身、
//   與 BODY-F01 素體（3.5-4 頭身）不一致，判定不合格、不整合進世界，
//   僅轉職面板預覽使用既有女角職業服裝圖。
// - 男角六職業預覽圖已完成（assets/jobs/male/<job>.png），依性別顯示。
import type {Job} from './skills';
export const JOB_ART_STATUS={
 femalePreview:'ready',
 malePreview:'ready',
 worldPaperDoll:'製作中',
 femaleAttack8Dir:'ready（初心者服裝）',
} as const;
export function jobPreviewArt(job:Job,body:'male'|'female'|undefined):string|null{
 if(job==='novice')return null;
 return 'assets/jobs/'+(body==='female'?'female':'male')+'/'+job+'.png'; // 男女職業圖不同，依角色性別顯示
}
// 世界內職業服裝色調（紙娃娃完成前的誠實過渡區別，淡色不遮素體/髮型）：
// 劍士暖紅、法師紫、遊俠綠、守護者金、召喚師青、暗影者灰紫；初心者原色。
export const JOB_WORLD_TINT:Record<Job,number>={
 novice:0xffffff,sword:0xffd9c9,mage:0xdccfff,ranger:0xcdf0c8,
 guardian:0xffe3a8,summoner:0xc4ecf5,shadow:0xb9b3cc,
};
export const jobWorldTint=(job:Job|undefined):number=>JOB_WORLD_TINT[job??'novice']??0xffffff;
export function jobArtStatusText(body:'male'|'female'|undefined):string{
 return body==='female'
  ?'女角職業服裝預覽如圖；世界八方向紙娃娃職業服裝製作中，目前以初心者服裝＋職業色調＋職業武器/技能特效區別。'
   :'男角職業服裝預覽如圖；世界八方向紙娃娃職業服裝製作中，目前以初心者服裝＋職業色調＋職業武器/技能特效區別。';
}
