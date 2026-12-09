import {profile,type Profile,settle} from './domain';
import {previewMigration,REBUILD_KEY} from './save';
import {freshBattle,type Battle} from './combat';
export type Snapshot={schema:1;profile:Profile;battle:Battle};
type Store=Pick<Storage,'getItem'|'setItem'>;
export function load(s:Store):Snapshot{const raw=s.getItem(REBUILD_KEY);if(raw!==null){const v=JSON.parse(raw) as Snapshot;if(v.schema!==1||!v.profile||!Array.isArray(v.profile.settled)||!v.battle||!Array.isArray(v.battle.enemies)||!Array.isArray(v.battle.drops))throw Error('Invalid V1 snapshot');return v;}return {schema:1,profile:profile(previewMigration(s)??undefined),battle:freshBattle()};}
export function persist(s:Store,v:Snapshot){s.setItem(REBUILD_KEY,JSON.stringify(v));}
export function settleSaved(s:Store):Snapshot{const v=load(s);const next:Snapshot={...v,profile:settle(v.profile),battle:freshBattle()};persist(s,next);return next;}
