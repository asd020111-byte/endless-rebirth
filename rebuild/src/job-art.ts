// 職業外觀美術狀態（2026-12-13 女角職業線盤點，誠實標示不假裝）：
// - 女角六職業服裝預覽圖已完成（轉職面板顯示，assets/jobs/female/<job>.png）。
// - 世界紙娃娃：女/男初心者 idle/walk/attack 八方向正式圖已完成；
//   六職業專屬服裝的八方向紙娃娃（idle/walk/attack 分層）製作中，
//   目前世界外觀仍為初心者服裝，職業差異由武器樣式與技能特效表現。
// - 男角六職業預覽圖製作中（不拿女角圖冒充）。
import type {Job} from './skills';
export const JOB_ART_STATUS={
 femalePreview:'ready',
 malePreview:'製作中',
 worldPaperDoll:'製作中',
 femaleAttack8Dir:'ready（初心者服裝）',
} as const;
export function jobPreviewArt(job:Job,body:'male'|'female'|undefined):string|null{
 if(body!=='female'||job==='novice')return null;
 return 'assets/jobs/female/'+job+'.png';
}
export function jobArtStatusText(body:'male'|'female'|undefined):string{
 return body==='female'
  ?'女角職業服裝預覽如圖；世界八方向紙娃娃職業服裝製作中，目前以初心者服裝＋職業武器/技能特效表現。'
  :'男角職業服裝預覽製作中；世界八方向紙娃娃職業服裝製作中，目前以初心者服裝＋職業武器/技能特效表現。';
}
