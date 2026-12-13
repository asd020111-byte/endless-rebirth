import {describe,it,expect} from 'vitest';
import {profile,enter,settle,type Profile} from './domain';
import {step,freshBattle,type Battle} from './combat';
import {equip} from './equipment';
import {dungeons} from './town';
import {BALANCE} from './balance';

// 平衡驗收（2026-12-12 新手引導與平衡驗收）：種子模擬量化，非自然遊玩。
// 校準前實測：新玩家裸裝掛機第一關通關 HP90/105、副本 Lv.35、裝備約10件/局
// （背包60格第7局爆滿）、卡片約15張/局；後期深淵副本 Lv.68-82 過快。
// v8 校準：怪物經驗等級成長 6%→3%、副本經驗 Lv.12 後遞減、
// 裝備掉率 0.4%→0.25%（精英2.5%→1.5%）、卡片 0.8%→0.5%（精英7%→5%）。
function rng(seed:number){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function runOnce(p0:Profile,dungeonId:string,difficulty:'normal'|'hard'|'abyss',id:string){
 const d=dungeons.find(x=>x.id===dungeonId)!;
 let p=enter(p0,id);
 p={...p,run:{...p.run!,dungeon:dungeonId,difficulty,affix:null}};
 let b:Battle={...freshBattle(),dungeonId,region:d.region,difficulty,affix:null,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}};
 let steps=0;
 while(p.run?.phase==='active'&&b.time<1400&&steps<40000){
  const n=step(p,b,0.1,{x:0,y:0},true);p=n.profile;b=n.battle;steps++;
 }
 const outcome=p.run?.outcome??'timeout';
 const hpLeft=p.run?Math.round(p.run.hp):0,runLevel=p.run?.progress.level??1;
 const itemsBefore=p0.inventory?.items.length??0;
 const cardsBefore=Object.values(p0.cards??{}).reduce((a,n)=>a+n,0);
 const after=p.run?.phase==='finished'?settle(p):p;
 return {p:after,outcome,time:Math.round(b.time),kills:b.kills,hpLeft,runLevel,
  items:(after.inventory?.items.length??0)-itemsBefore,
  cards:Object.values(after.cards??{}).reduce((a,n)=>a+n,0)-cardsBefore,
  gold:after.gold-p0.gold,level:after.character.level,bestCombo:b.bestCombo??0};
}
function equipBest(p:Profile):Profile{
 let cur=p;const equipped=new Set(Object.values(cur.inventory?.equipped??{}));
 for(const item of cur.inventory?.items??[]){
  if(equipped.has(item.id))continue;
  try{cur=equip(cur,item.id);}catch{/* 槽位已滿 */}
 }
 return cur;
}
describe('balance acceptance v8 (seeded simulation)',()=>{
 it('drop expectations per run are in band',()=>{
  // 每局約1150擊殺、精英約7%、王5隻保底
  const equipPerRun=1150*0.93*BALANCE.boss.dropRate+1150*0.07*BALANCE.boss.eliteDropRate+5;
  const cardsPerRun=1150*0.93*BALANCE.cards.normalChance+1150*0.07*BALANCE.cards.eliteChance+4*BALANCE.cards.miniChance+1*BALANCE.cards.bigChance; // 小怪1%/小王0.5%/王卡0.1%：每局期望約11.5張（多為小怪卡）
  expect(equipPerRun).toBeLessThan(9);
  expect(cardsPerRun).toBeGreaterThan(11);expect(cardsPerRun).toBeLessThan(12);
 });
 it('new player: first forest run clearable naked, dungeon level calibrated',()=>{
  Math.random=rng(20261212);
  const p:Profile={...profile(),skillLoadout:['brave','whirl','stone','mend']};
  const r=runOnce(p,'forest','normal','accept-forest-1');
  console.log('first run',JSON.stringify(r,(k,v)=>k==='p'?undefined:v));
  expect(r.outcome).toBe('clear'); // 森王擊殺可行（轉職條件可達）
  expect(r.hpLeft).toBeGreaterThan(0);
  expect(r.runLevel).toBeLessThanOrEqual(48); // 暴動+300/2分擊殺增加副本經驗
  expect(r.level).toBe(3); // 45點經驗：Lv1->3（10+20=30，餘15）
 },240000);
 it('ten forest runs reach Lv10 with equipment progression',()=>{
  Math.random=rng(20261212);
  let p:Profile={...profile(),skillLoadout:['brave','whirl','stone','mend']};
  let clears=0,items=0,cards=0;
  for(let i=1;i<=10;i++){
   const r=runOnce(p,'forest','normal','accept-forest10-'+i);
   if(r.outcome==='clear')clears++;
   items+=r.items;cards+=r.cards;
   p=equipBest(r.p);
  }
  console.log('10 runs',JSON.stringify({clears,items,cards,level:p.character.level,gold:p.gold,king:p.records?.forestKingKills}));
  expect(clears).toBeGreaterThanOrEqual(9);
  expect(p.character.level).toBe(10);
  expect(p.records?.forestKingKills).toBeGreaterThanOrEqual(9);
 },600000);
 it('late abyss: dungeon level no longer explodes, mowing retained',()=>{
  Math.random=rng(777);
  const p:Profile={...profile(),character:{level:40,xp:0},stats:{str:25,agi:10,vit:25,int:10,dex:10,luk:10}};
  const r=runOnce(p,'abyss','abyss','accept-abyss');
  console.log('abyss',JSON.stringify(r,(k,v)=>k==='p'?undefined:v));
  expect(r.runLevel).toBeLessThanOrEqual(55); // 校準前同類模擬 68-82
  expect(r.kills).toBeGreaterThan(1000); // 割草密度保留
 },120000);
});
