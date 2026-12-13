import {describe,it,expect} from 'vitest';
import {profile,enter,settle} from './domain';
import {step,freshBattle,type Battle} from './combat';

// 十五分鐘副本長跑驗收（種子加速模擬，與自然遊玩分開標示）：
// 強力角色掛機跑滿 900 秒遊戲時間，驗證小王 3/6/9/12 分、大王 15 分、
// 寶箱掉落、精靈觸發（種子強制 planned）、大王擊殺後結算回城。
describe('long run acceptance (seeded simulation)',()=>{
 it('full 15-minute run: mini bosses, big boss, chests, elf, settlement',()=>{
  let p=enter({...profile(),character:{level:30,xp:0},stats:{str:60,agi:20,vit:60,int:20,dex:20,luk:20}},'long-run-1');
  p={...p,run:{...p.run!,dungeon:'forest',difficulty:'normal',affix:null,hp:5000,maxHp:5000}};
  let b:Battle={...freshBattle(),dungeonId:'forest',region:0,difficulty:'normal',affix:null,
   elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}};
  const miniAt:number[]=[],events=new Set<string>();
  let bigAt=-1,chestSeen=false,cardSeen=false,steps=0;
  const t0=Date.now();
  while(b.time<960&&p.run?.phase==='active'&&steps<40000){
   const n=step(p,b,0.05,{x:0,y:0},true);
   p=n.profile;b=n.battle;steps++;
   for(const e of n.events??[]){
    events.add(e);
    if(e==='miniBoss')miniAt.push(Math.round(b.time));
    if(e==='bigBoss')bigAt=Math.round(b.time);
    if(e==='cardDrop')cardSeen=true;
   }
   if(b.chests.length>0||(b.loot?.opened??0)>0)chestSeen=true;
   if(b.settleAt!==undefined&&p.run?.phase!=='active')break;
  }
  const wallMs=Date.now()-t0;
  console.log(JSON.stringify({steps,wallMs,gameTime:Math.round(b.time),kills:b.kills,miniAt,bigAt,
   chestOpened:b.loot?.opened??0,elfState:b.elf?.state,events:[...events],
   runPhase:p.run?.phase,outcome:p.run?.outcome,carryCards:p.run?.carryCards}));
  expect(miniAt).toEqual([180,360,540,720]);
  expect(bigAt).toBeLessThanOrEqual(900);expect(bigAt).toBeGreaterThan(840);
  expect(chestSeen).toBe(true);
  expect(events.has('elfSpawn')).toBe(false); // 主跑關閉精靈，精靈另以種子段驗證（見下）
  expect(b.kills).toBeGreaterThan(100);
  // 大王擊殺 → 5 秒結算 → finished clear → settle 回城
  expect(p.run?.phase).toBe('finished');
  expect(p.run?.outcome).toBe('clear');
  const after=settle(p);
  expect(after.run).toBeNull();
  expect(after.records?.clears?.['forest:normal']).toBe(1);
  expect(cardSeen||Object.keys(after.cards??{}).length>0).toBe(true);
 },120000);
 it('elf trigger (seeded): spawns after 5 min, portal/escape resolves',()=>{
  let p=enter({...profile(),character:{level:30,xp:0},stats:{str:60,agi:20,vit:60,int:20,dex:20,luk:20}},'long-run-elf');
  p={...p,run:{...p.run!,dungeon:'forest',difficulty:'normal',affix:null,hp:5000,maxHp:5000}};
  let b:Battle={...freshBattle(),dungeonId:'forest',region:0,time:299,miniBosses:1,
   elf:{planned:true,spawnAt:300,state:'waiting',countdown:30}};
  const events=new Set<string>();let steps=0;
  while(steps<6000&&!events.has('kingdomEnter')&&b.elf?.state!=='escaped'){
   const n=step(p,b,0.05,{x:0,y:0},true);p=n.profile;b=n.battle;steps++;
   for(const e of n.events??[])events.add(e);
  }
  console.log(JSON.stringify({elfEvents:[...events],elfState:b.elf?.state,kingdom:!!b.kingdom,steps}));
  expect(events.has('elfSpawn')).toBe(true);
  expect(events.has('elfKilled')||events.has('elfEscape')).toBe(true);
 },60000);
});
