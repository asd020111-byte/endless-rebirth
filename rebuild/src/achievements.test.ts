import {describe,expect,it} from 'vitest';
import {finish,profile,settle} from './domain';
import {enterRun} from './town';
import {freshBattle} from './combat';
import {ACHIEVEMENTS,achievements,backfillAchievements,checkAchievements,codexProgress,dailyGoalsFor,diffUnlocked,progressStats,recordRun,setActiveTitle,trackChest,trackKill,updateLogin,validAchievements} from './achievements';

const day=(d:string)=>new Date(d+'T12:00:00').getTime();

describe('每日目標輪替與隔日重置',()=>{
 it('同日輪替固定、每天 3 個不重複',()=>{
  const a=dailyGoalsFor('2026-12-11'),b=dailyGoalsFor('2026-12-11'),c=dailyGoalsFor('2026-12-12');
  expect(a.map(g=>g.id)).toEqual(b.map(g=>g.id));
  expect(a).toHaveLength(3);
  expect(new Set(a.map(g=>g.id)).size).toBe(3);
  expect(c).toHaveLength(3);
  expect(a.map(g=>g.id)).not.toEqual(c.map(g=>g.id));
 });
 it('隔日重置清空進度與已領（可注入時間）',()=>{
  const a0={...achievements(profile()),daily:{date:'2026-12-11',progress:{kills:40},claimed:{}}};
  const next=backfillAchievements({...profile(),achievements:a0},day('2026-12-12'));
  const a=achievements(next);
  expect(a.daily.date).toBe('2026-12-12');
  expect(a.daily.progress).toEqual({});
  expect(a.daily.claimed).toEqual({});
 });
 it('每日目標達標自動發金幣且不重複發放',()=>{
  let p=profile();const d1=day('2026-12-11');
  const goals=dailyGoalsFor('2026-12-11');
  const gold0=p.gold;
  for(let i=0;i<50;i++)p=trackKill(p,0,false,false,d1);
  const a=achievements(p);
  expect(a.kills).toBe(50);
  if(goals.some(g=>g.id==='kills')){expect(a.daily.claimed.kills).toBe(true);expect(p.gold).toBeGreaterThan(gold0);}
  else expect(a.daily.progress.kills).toBe(50);
 });
 it('trackChest 累計開箱並推進每日 chest 進度',()=>{
  let p=profile();const d1=day('2026-12-11');
  p=trackChest(p,d1);
  expect(achievements(p).chests).toBe(1);
  expect(achievements(p).daily.progress.chest).toBe(1);
 });
});

describe('連續登入',()=>{
 it('首日 1 天、連續隔日 2 天、斷開重算 1 天',()=>{
  let a={...achievements(profile()),loginStreak:0,lastLoginDate:''};
  a=updateLogin(a,day('2026-12-11'));expect(a.loginStreak).toBe(1);
  a=updateLogin(a,day('2026-12-11'));expect(a.loginStreak).toBe(1);
  a=updateLogin(a,day('2026-12-12'));expect(a.loginStreak).toBe(2);
  a=updateLogin(a,day('2026-12-14'));expect(a.loginStreak).toBe(1);
 });
 it('連續登入 3 天解鎖里程碑成就',()=>{
  let a={...achievements(profile()),loginStreak:0,lastLoginDate:''};
  a=updateLogin(a,day('2026-12-11'));a=updateLogin(a,day('2026-12-12'));a=updateLogin(a,day('2026-12-13'));
  const c=checkAchievements({...profile(),achievements:a},day('2026-12-13'));
  expect(c.unlocked.map(d=>d.id)).toContain('login-3');
 });
});

describe('擊殺追蹤與成就解鎖',()=>{
 it('首殺解鎖成就並發金幣',()=>{
  const p=trackKill(profile(),0,false,false);
  const a=achievements(p);
  expect(a.kills).toBe(1);
  expect(a.monsterKills['0']).toBe(1);
  expect(a.unlocked['first-blood']).toBeDefined();
  expect(p.gold).toBe(5);
 });
 it('精英與 BOSS 擊殺即時計數並解鎖成就',()=>{
  let p=profile();
  for(let i=0;i<10;i++)p=trackKill(p,3,true,false);
  expect(achievements(p).eliteKills).toBe(10);
  expect(achievements(p).unlocked['elite-10']).toBeDefined();
  for(let i=0;i<5;i++)p=trackKill(p,6,false,true);
  expect(achievements(p).bossKills).toBe(5);
  expect(achievements(p).unlocked['boss-5']).toBeDefined();
 });
 it('評估冪等：重複評估不重複發金幣',()=>{
  const p0=trackKill(profile(),0,false,false);
  const c1=checkAchievements(p0);
  const c2=checkAchievements(c1.profile);
  expect(c1.profile.gold).toBe(c2.profile.gold);
  expect(c2.unlocked).toEqual([]);
 });
 it('累積 100 殺解鎖百人斬前哨',()=>{
  let p=profile();
  for(let i=0;i<100;i++)p=trackKill(p,0,false,false);
  expect(achievements(p).unlocked['kill-100']).toBeDefined();
 });
});

describe('結算折入與戰鬥歷史',()=>{
 it('通關結算折入最高副本等級、最佳紀錄與戰鬥歷史',()=>{
  let p=enterRun(profile(),'run-1','forest','normal',null);
  p={...p,run:{...p.run!,progress:{level:10,xp:0}}};
  p=finish(p,'clear');
  const settled=settle(p);
  const b=freshBattle();b.kills=42;b.time=150;b.report={player:15000};
  const run={id:'run-1',phase:'finished' as const,progress:{level:10,xp:0},gold:0,hp:100,maxHp:100,skillXp:0,characterXp:0,outcome:'clear' as const,dungeon:'forest',difficulty:'normal' as const};
  const rec=recordRun(settled,run,b);
  const a=achievements(rec.profile);
  expect(a.maxRunLevel).toBe(10);
  expect(a.bestKills).toBe(42);
  expect(a.bestTime).toBe(150);
  expect(a.bestDps).toBe(100);
  expect(a.history).toHaveLength(1);
  expect(a.history[0].outcome).toBe('clear');
  expect(a.unlocked['runlevel-10']).toBeDefined();
  expect(a.unlocked['clear-1']).toBeDefined();
 });
 it('戰鬥歷史只保留最近 10 局',()=>{
  let p=profile();
  const b=freshBattle();b.kills=1;b.time=10;
  const run={id:'r',phase:'finished' as const,progress:{level:1,xp:0},gold:0,hp:100,maxHp:100,skillXp:0,characterXp:0,outcome:'clear' as const,dungeon:'forest',difficulty:'normal' as const};
  for(let i=0;i<12;i++)p=recordRun(p,run,b).profile;
  expect(achievements(p).history).toHaveLength(10);
 });
});

describe('舊存檔回填',()=>{
 it('既有通關／精英／BOSS 統計回填為成就，不抹除歷史',()=>{
  const p={...profile(),records:{clears:{'forest:normal':3,'marsh:hard':1},eliteKills:12,bossKills:6}};
  const back=backfillAchievements(p);
  const a=achievements(back);
  expect(a.unlocked['clear-1']).toBeDefined();
  expect(a.unlocked['elite-10']).toBeDefined();
  expect(a.unlocked['boss-5']).toBeDefined();
  expect(a.eliteKills).toBe(12);
  expect(a.bossKills).toBe(6);
  expect(back.gold).toBeGreaterThan(0);
 });
 it('無既有統計的舊存檔不憑空解鎖',()=>{
  const back=backfillAchievements(profile());
  expect(Object.keys(achievements(back).unlocked)).toEqual([]);
 });
 it('累計擊殺總數舊存檔未記錄，只能從 0 開始累計',()=>{
  const p={...profile(),records:{clears:{'forest:normal':10}}};
  const back=backfillAchievements(p);
  expect(achievements(back).kills).toBe(0);
  expect(achievements(back).unlocked['clear-1']).toBeDefined();
 });
});

describe('稱號切換',()=>{
 it('解鎖稱號後可切換，未解鎖不可切換',()=>{
  let p=profile();
  for(let i=0;i<10;i++)p=trackKill(p,3,true,false);
  const a=achievements(p);
  expect(a.titles).toContain('精英獵手');
  const switched=setActiveTitle(p,'精英獵手');
  expect(achievements(switched).activeTitle).toBe('精英獵手');
  expect(()=>setActiveTitle(p,'不存在的稱號')).toThrow();
 });
 it('稱號不加戰力：切換後屬性不變',()=>{
  let p=profile();
  for(let i=0;i<10;i++)p=trackKill(p,3,true,false);
  const switched=setActiveTitle(p,'精英獵手');
  expect(switched.stats).toEqual(p.stats);
 });
});

describe('圖鑑進度',()=>{
 it('怪物圖鑑依擊殺數收錄、套裝與寵物依擁有狀況計算',()=>{
  const p=trackKill(profile(),0,false,false);
  const c=codexProgress(p);
  expect(c.monsters.find(m=>m.type===0)?.kills).toBe(1);
  expect(c.monsters.filter(m=>m.kills>0)).toHaveLength(1);
  expect(c.sets.length).toBeGreaterThan(0);
  expect(c.pets.length).toBe(8);
  // 新角色預設擁有 1 隻初始寵物（growth 預設 book 有 pet 0）
  expect(c.pets.filter(x=>x.owned)).toHaveLength(1);
 });
});

describe('存檔驗證',()=>{
 it('合法成就狀態通過驗證，非法狀態被拒絕',()=>{
  expect(validAchievements(achievements(profile()))).toBe(true);
  expect(validAchievements({kills:-1})).toBe(false);
  expect(validAchievements({unlocked:{'no-such-achievement':1}})).toBe(false);
  expect(validAchievements({daily:{date:'2026-13-40',progress:{},claimed:{}}})).toBe(false);
  expect(validAchievements({titles:['不存在的稱號']})).toBe(false);
 });
 it('成就定義共 33 個、稱號共 13 個、分類齊全',()=>{
  expect(ACHIEVEMENTS).toHaveLength(33);
  const titles=new Set(ACHIEVEMENTS.map(a=>a.title).filter(Boolean));
  expect(titles.size).toBe(13);
  expect(new Set(ACHIEVEMENTS.map(a=>a.category)).size).toBe(5);
 });
 it('diffUnlocked 能比對出新解鎖',()=>{
  const before=profile();
  const after=trackKill(profile(),0,false,false);
  const d=diffUnlocked(before,after);
  expect(d.achievements.map(a=>a.id)).toContain('first-blood');
 });
 it('progressStats 彙整正確',()=>{
  const p=trackKill(profile(),0,false,false);
  const s=progressStats(p);
  expect(s.kills).toBe(1);
  expect(s.clears).toBe(0);
  expect(s.maxRunLevel).toBe(0);
 });
});
