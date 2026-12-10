import {defaultAppearance,profile,type Appearance,type Profile,type RosterEntry} from './domain';
import {backfillAchievements} from './achievements';
// 階段 A：角色創建與多角色。名字 1–12 字；外觀選項各 4 種；多角色上限 3 個
// （呼應三人小隊主題）。角色 ID 用 char-N 遞增，不用隨機字串當長期 ID。
export const HAIRSTYLES=['短髮','長髮','馬尾','雙馬尾'] as const;
export const HAIR_COLORS=[0x5b3a29,0x1a1a1a,0xc9a24a,0x7a4a8a] as const;
export const HAIR_COLOR_NAMES=['棕色','黑色','金色','紫色'] as const;
export const FACES=['堅毅','溫柔','活潑','冷峻'] as const;
export const SKINS=['白皙','自然','小麥','古銅'] as const;
export const MAX_CHARACTERS=3;
export function validateName(name:unknown):string{if(typeof name!=='string')throw Error('Invalid name');const n=name.trim();if(!n||n.length>12)throw Error('Invalid name');return n;}
export function validateAppearance(a:unknown):Appearance{if(!a||typeof a!=='object')throw Error('Invalid appearance');const o=a as Appearance;for(const [k,max] of [['hair',4],['hairColor',4],['face',4],['skin',4]] as const)if(!Number.isInteger(o[k])||o[k]<0||o[k]>=max)throw Error('Invalid appearance');return {hair:o.hair,hairColor:o.hairColor,face:o.face,skin:o.skin};}
export function appearanceText(a:Appearance,body:'male'|'female'){return (body==='female'?'女性':'男性')+'｜'+HAIRSTYLES[a.hair]+'／'+HAIR_COLOR_NAMES[a.hairColor]+'／'+FACES[a.face]+'／'+SKINS[a.skin];}
export function createCharacter(p:Profile,opts:{name:string;body:'male'|'female';appearance:Appearance}):Profile{const name=validateName(opts.name),appearance=validateAppearance(opts.appearance);if(opts.body!=='male'&&opts.body!=='female')throw Error('Invalid body');return {...p,id:p.id??'char-1',name,body:opts.body,appearance};}
export function nextCharId(p:Profile):string{const ids=[p.id??'char-1',...(p.roster??[]).map(r=>r.id)];let max=0;for(const id of ids){const m=/^char-(\d+)$/.exec(id);if(m)max=Math.max(max,Number(m[1]));}return 'char-'+(max+1);}
function town(p:Profile){if(p.run)throw Error('Town only');}
export function addCharacter(p:Profile,opts:{name:string;body:'male'|'female';appearance:Appearance}):Profile{town(p);const roster=[...(p.roster??[])];if(roster.length>=MAX_CHARACTERS-1)throw Error('Character slots full');const name=validateName(opts.name),appearance=validateAppearance(opts.appearance);if(roster.some(r=>r.profile.name===name)||p.name===name)throw Error('Name already used');const stored:Profile={...p,roster:undefined};const entry:RosterEntry={id:p.id??'char-1',profile:stored};const fresh=createCharacter(profile(),{name,body:opts.body,appearance});return {...fresh,id:nextCharId(p),roster:[...roster,entry]};}
export function switchCharacter(p:Profile,id:string):Profile{town(p);const roster=[...(p.roster??[])];const i=roster.findIndex(r=>r.id===id);if(i<0)throw Error('Unknown character');const target=roster[i];if(target.profile.run)throw Error('Cannot switch to a character in a run');const current:Profile={...p,roster:undefined};const entry:RosterEntry={id:p.id??'char-1',profile:current};const next=[...roster.slice(0,i),...roster.slice(i+1),entry];return backfillAchievements({...target.profile,roster:next});}
export function deleteCharacter(p:Profile,id:string,confirmed:boolean):Profile{town(p);if(!confirmed)throw Error('Confirm required');const roster=[...(p.roster??[])];if(!roster.some(r=>r.id===id))throw Error('Unknown character');return {...p,roster:roster.filter(r=>r.id!==id)};}
