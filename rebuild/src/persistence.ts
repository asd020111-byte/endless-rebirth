import {migrateGrowth,validateGrowth} from './growth';
import {mapLegacy} from './legacy-map';
import {profile,type Profile,settle} from './domain';
import {previewMigration,REBUILD_KEY} from './save';
import {freshBattle,type Battle} from './combat';
export type Snapshot={schema:1;profile:Profile;battle:Battle};
type Store=Pick<Storage,'getItem'|'setItem'>;
export function check(v:Snapshot){const p=v?.profile,b=v?.battle;const integer=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;const progress=(x:Profile['character'])=>!!x&&integer(x.level)&&x.level>=1&&integer(x.xp);if(v?.schema!==1||!p||!progress(p.character)||!progress(p.skill)||!integer(p.gold)||!p.stats||!['str','agi','vit','int','dex','luk'].every(k=>integer(p.stats[k as keyof Profile['stats']]))||!Array.isArray(p.settled)||p.settled.some(x=>typeof x!=='string')||!b||!Array.isArray(b.enemies)||!Array.isArray(b.drops)||!b.player||![b.player.x,b.player.y,b.time,b.spawn,b.attack,b.kills].every(Number.isFinite))throw Error('Invalid V1 snapshot');if(p.growth)validateGrowth(p.growth);if(b.enemies.some(e=>!e||![e.x,e.y,e.hp].every(Number.isFinite))||b.drops.some(d=>!d||![d.x,d.y].every(Number.isFinite)||!integer(d.xp)||!integer(d.gold)))throw Error('Invalid battle entities');if(p.run&&(!progress(p.run.progress)||!integer(p.run.gold)||!integer(p.run.hp)||!integer(p.run.maxHp)||p.run.hp>p.run.maxHp||!integer(p.run.skillXp)||!integer(p.run.characterXp)||!['active','paused','finished'].includes(p.run.phase)||p.settled.includes(p.run.id)))throw Error('Invalid run');}
export function load(s:Store):Snapshot{const raw=s.getItem(REBUILD_KEY);if(raw!==null){const v=JSON.parse(raw) as Snapshot;if(v.schema!==1||!v.profile||!Array.isArray(v.profile.settled)||!v.battle||!Array.isArray(v.battle.enemies)||!Array.isArray(v.battle.drops))throw Error('Invalid V1 snapshot');check(v);return {...v,profile:migrateGrowth(mapLegacy(v.profile))};}return {schema:1,profile:migrateGrowth(mapLegacy(profile(previewMigration(s)??undefined))),battle:freshBattle()};}
export const BACKUP_KEY=REBUILD_KEY+'-backup';
export function persist(s:Store,v:Snapshot){check(v);const raw=s.getItem(REBUILD_KEY);if(raw!==null){const previous=JSON.parse(raw) as Snapshot;check(previous);if(previous.profile.settled.some(id=>!v.profile.settled.includes(id)))throw Error('Stale settlement');s.setItem(BACKUP_KEY,raw);}s.setItem(REBUILD_KEY,JSON.stringify(v));}
export function recoveryPreview(s:Store):Snapshot|null{const raw=s.getItem(BACKUP_KEY);if(raw===null)return null;const v=JSON.parse(raw) as Snapshot;check(v);return v;}
export async function exclusiveSession(locks:LockManager,ready:(owned:boolean)=>void,until:Promise<void>){await locks.request(REBUILD_KEY,{ifAvailable:true},async lock=>{ready(!!lock);if(lock)await until;});}

export function settleSaved(s:Store):Snapshot{const v=load(s);const next:Snapshot={...v,profile:settle(v.profile),battle:freshBattle()};persist(s,next);return next;}

export function exportSave(s:Store){return JSON.stringify({format:'endless-rebirth-save',current:s.getItem(REBUILD_KEY),backup:s.getItem(BACKUP_KEY),legacy:s.getItem('er01')},null,2);}
export function restoreBackup(s:Store){const v=recoveryPreview(s);if(!v)throw Error('No backup');const raw=s.getItem(REBUILD_KEY);if(raw!==null){let current:Snapshot|null=null;try{current=JSON.parse(raw);check(current!);}catch{current=null;}if(current?.profile.settled.some(id=>!v.profile.settled.includes(id)))throw Error('Backup predates settlement');s.setItem(REBUILD_KEY+'-before-restore',raw);}s.setItem(REBUILD_KEY,JSON.stringify(v));return v;}
