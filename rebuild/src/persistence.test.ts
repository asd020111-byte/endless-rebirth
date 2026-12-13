import {describe,it,expect,vi} from 'vitest';
import {load,persist,recoveryPreview,check,deleteAccountSave,hasDeletedMarker,purgeSaveBackups,setActiveSaveKey} from './persistence';
import {REBUILD_KEY} from './save';
import {enter,finish,settle,profile} from './domain';
import {freshBattle,step,type Battle} from './combat';
import {enterRun} from './town';
describe('save safety',()=>{it('backs up valid snapshots and rejects stale settlement',()=>{const m=new Map<string,string>();const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};const initial=load(s);persist(s,initial);const finished={...initial,profile:finish(enter(initial.profile,'a'),'clear')};persist(s,finished);const next={...finished,profile:settle(finished.profile)};persist(s,next);expect(recoveryPreview(s)?.profile.run?.id).toBe('a');expect(()=>persist(s,finished)).toThrow();expect(load(s).profile.gold).toBe(60);});it('rejects invalid gold',()=>{const s={getItem:()=>null,setItem:()=>{throw Error('unexpected write');}};const v=load(s);expect(()=>persist(s,{...v,profile:{...v.profile,gold:-1}})).toThrow('Invalid V1 snapshot');});
it('migrates old accessory slots to necklace and defaults the name',()=>{const m=new Map<string,string>();const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};const v=load(s);const old={...v,profile:{...v.profile,name:undefined,appearance:undefined,inventory:{items:[{id:'a1',slot:'accessory',quality:'rare',affixes:{},upgrade:0,refine:0,enchant:{},asset:'equipment/accessory/rare'}],equipped:{accessory:'a1'},materials:0}}};m.set('endless-rebirth-v1',JSON.stringify(old));const loaded=load(s);expect(loaded.profile.name).toBe('冒險者');expect(loaded.profile.appearance).toEqual({hair:0,hairColor:0,face:0,skin:0});expect(loaded.profile.inventory?.items[0].slot).toBe('necklace');expect(loaded.profile.inventory?.equipped.necklace).toBe('a1');expect(()=>check(loaded)).not.toThrow();});
it('validates roster and wardrobe fields',()=>{const m=new Map<string,string>();const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};const v=load(s);expect(()=>check({...v,profile:{...v.profile,roster:[{id:'char-2',profile:{...v.profile,name:'阿光'}}]}})).not.toThrow();expect(()=>check({...v,profile:{...v.profile,roster:[{id:'char-2',profile:{...v.profile,roster:[{id:'char-3',profile:v.profile}]}}]}})).toThrow();expect(()=>check({...v,profile:{...v.profile,wardrobe:{outfits:[{id:'outfit-1',name:'造型',body:'male',appearance:{hair:0,hairColor:0,face:0,skin:0}}],active:'outfit-1'}}})).not.toThrow();expect(()=>check({...v,profile:{...v.profile,wardrobe:{outfits:[],active:'outfit-9'}}})).toThrow();});});
describe('stage B save validation',()=>{it('accepts run records and rejects invalid content fields',()=>{const m=new Map<string,string>();const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};const v=load(s);expect(()=>check({...v,profile:{...v.profile,records:{clears:{'forest:hard':1},eliteKills:3,bossKills:1}}})).not.toThrow();expect(()=>check({...v,profile:{...v.profile,records:{clears:{'forest:hard':-1}}}})).toThrow();expect(()=>check({...v,profile:{...v.profile,records:{eliteKills:-1}}})).toThrow();expect(()=>check({...v,battle:{...v.battle,region:1,difficulty:'hard',affix:'rich',eliteKills:2,bossDrops:[{name:'森王之心',quality:'legendary'}]}})).not.toThrow();expect(()=>check({...v,battle:{...v.battle,difficulty:'extreme' as never}})).toThrow();expect(()=>check({...v,battle:{...v.battle,enemies:[{x:1,y:1,hp:10,type:9}]}})).toThrow();expect(()=>check({...v,battle:{...v.battle,enemies:[{x:1,y:1,hp:10,type:4,elite:true,maxHp:72,phase:0}]}})).not.toThrow();});});
describe('stage B autosave regression',()=>{it('persists a full battle without rejecting enemy cooldowns',()=>{
 // 固定隨機種子：戰鬥掉落/暴擊隨機曾讓角色 60 秒內死亡造成 flake，擋部署。
 let seed=123456789;vi.spyOn(Math,'random').mockImplementation(()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;});
 const m=new Map<string,string>();const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};
 let p=enterRun(profile(),'run-1','forest','normal',null);let b:Battle={...freshBattle(),region:0,difficulty:'normal',affix:null};
 for(let i=0;i<3750&&p.run?.phase==='active';i++){const n=step(p,b,0.016,{x:0,y:0},true);p=n.profile;b=n.battle;if(i%60===0)expect(()=>persist(s,{schema:1,profile:p,battle:b})).not.toThrow();}
 // 限時副本制：60 秒農怪期後副本仍在進行中（通關條件改為 15 分鐘打死大 BOSS）。
 expect(p.run?.phase).toBe('active');expect(b.kills).toBeGreaterThan(0);
 // 再以大 BOSS 擊殺走完通關流程，結算後的存檔同樣可寫入。
 b={...b,enemies:[{x:400,y:100,hp:0,maxHp:525,boss:true,bigBoss:true,phase:2,cd:0}]};
 for(let i=0;i<400&&p.run?.phase==='active';i++){const n=step(p,b,0.05,{x:0,y:0},true);p=n.profile;b=n.battle;}
 expect(p.run?.phase).toBe('finished');expect(p.run?.outcome).toBe('clear');
 expect(()=>persist(s,{schema:1,profile:p,battle:b})).not.toThrow();vi.restoreAllMocks();
},120000);});
describe('old paused chest save migration',()=>{
 it('loads loot with missing fields and persists after pick',()=>{
  const m=new Map<string,string>();const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};
  const v=load(s);
  const old={...v,profile:{...v.profile,run:{id:'old-paused-run',phase:'paused',progress:{level:54,xp:0},gold:40,hp:150,maxHp:150,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:53,skills:{},carryCards:{}}},battle:{...v.battle,time:28,loot:{offers:['damage','heal']}}};
  m.set('endless-rebirth-v1',JSON.stringify(old));
  const loaded=load(s);
  expect(loaded.battle.loot).toMatchObject({opened:0,rerolls:2,offers:['damage','heal'],banished:[],owned:{}});
  expect(()=>persist(s,loaded)).not.toThrow();
 });
});

describe('delete last character (2026-12-13 resurrection fix)',()=>{
 const store=()=>{const m=new Map<string,string>();return{m,s:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}}}};
 it('legacy er01 does not resurrect after deletion; backups purged; new save clears marker',()=>{
  setActiveSaveKey(REBUILD_KEY);
  const {m,s}=store();
  m.set('er01',JSON.stringify({gold:999,gear:5,level:44,xp:0}));
  const migrated=load(s);expect(migrated.profile.character.level).toBe(44); // 預設帳號承接 legacy
  persist(s,migrated);persist(s,{...migrated,profile:{...migrated.profile,gold:1000}});
  expect(m.has(REBUILD_KEY+'-backup')).toBe(true);
  m.set(REBUILD_KEY+'-before-import','x');m.set(REBUILD_KEY+'-before-restore','x');
  deleteAccountSave(s);
  expect(m.has(REBUILD_KEY)).toBe(false);
  expect(m.has(REBUILD_KEY+'-backup')).toBe(false);
  expect(m.has(REBUILD_KEY+'-before-import')).toBe(false);
  expect(m.has(REBUILD_KEY+'-before-restore')).toBe(false);
  expect(hasDeletedMarker(s)).toBe(true);
  expect(m.has('er01')).toBe(true); // 舊版遊戲存檔保留，不跨刪
  const after=load(s);expect(after.profile.character.level).toBe(1); // 不再復活 Lv44
  persist(s,after);expect(hasDeletedMarker(s)).toBe(false); // 新角色存檔清標記
 });
 it('non-default account never inherits legacy er01',()=>{
  const {m,s}=store();
  m.set('er01',JSON.stringify({gold:999,gear:5,level:44,xp:0}));
  setActiveSaveKey(REBUILD_KEY+':acc-test');
  try{expect(load(s).profile.character.level).toBe(1);}finally{setActiveSaveKey(REBUILD_KEY);}
 });
 it('purgeSaveBackups removes only backup copies',()=>{
  setActiveSaveKey(REBUILD_KEY);
  const {m,s}=store();m.set(REBUILD_KEY,'main');m.set(REBUILD_KEY+'-backup','b');
  purgeSaveBackups(s);expect(m.get(REBUILD_KEY)).toBe('main');expect(m.has(REBUILD_KEY+'-backup')).toBe(false);
 });
});
