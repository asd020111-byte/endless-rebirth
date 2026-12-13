import {defaultAppearance,profile,type Appearance,type Profile,type RosterEntry} from './domain';
import {backfillAchievements} from './achievements';
// 階段 A：角色創建與多角色。名字 1–12 字；多角色上限 3 個
// （呼應三人小隊主題）。角色 ID 用 char-N 遞增，不用隨機字串當長期 ID。
// 初心者重做（2026-12-11）：髮型男女分開各 6 款，母版造型（男：蓬鬆短髮、
// 女：高馬尾≈馬尾）放在前 4 款、創角即可選；第 5、6 款為遊戲內解鎖
// （見 HAIRSTYLE_UNLOCKS，非內購）；臉型 6 款、眼睛 4 款。
export const MALE_HAIRSTYLES=['蓬鬆短髮','刺蝟頭','長髮','武士髻','側分短髮','馬尾'] as const;
export const FEMALE_HAIRSTYLES=['短髮','長髮','馬尾','雙馬尾','長捲髮','公主頭'] as const;
export const HAIRSTYLES=MALE_HAIRSTYLES;
export function hairstylesFor(body:'male'|'female'):readonly string[]{return body==='female'?FEMALE_HAIRSTYLES:MALE_HAIRSTYLES;}
export const EYES=['圓眼','杏眼','鳳眼','笑眼'] as const;
export const HAIR_COLORS=[0x5b3a29,0x1a1a1a,0xc9a24a,0x7a4a8a] as const;
export const HAIR_COLOR_NAMES=['棕色','黑色','金色','紫色'] as const;
// 髮型圖層原色為棕色，髮色以 tint 相乘套用（Phaser setTint / canvas multiply）。
export const HAIR_TINTS=[0xffffff,0x4a423c,0xffe9a8,0xd8b0ff] as const;
export const HAIR_TINT_CSS=['#ffffff','#4a423c','#ffe9a8','#d8b0ff'] as const;
export const FACES=['堅毅','溫柔','活潑','冷峻','沉穩','俏皮'] as const;
export const SKINS=['白皙','自然','小麥','古銅'] as const;
// 需解鎖的髮型（索引 4、5，男女共用條件，遊戲內獲得、非內購）：
//  - 第 5 款：角色永久等級 Lv.5
//  - 第 6 款：累計通關副本 3 次（records.clears 總和）
export const HAIRSTYLE_UNLOCKS:Record<number,{level?:number;clears?:number;label:string}>={
 4:{level:5,label:'角色 Lv.5'},
 5:{clears:3,label:'通關副本 3 次'},
};
export function totalClears(p:Profile):number{return Object.values(p.records?.clears??{}).reduce((a,b)=>a+b,0)+(p.roster??[]).reduce((a,r)=>a+Object.values(r.profile.records?.clears??{}).reduce((x,y)=>x+y,0),0);}
// 解鎖以「帳號」為單位：取目前角色＋名單內所有角色的最高等級與累計通關，
// 創角（用主角進度選髮型）與衣櫃（新角色看自己的名單）才會一致。
export function accountLevel(p:Profile):number{return Math.max(p.character.level,...(p.roster??[]).map(r=>r.profile.character.level));}
export function isHairstyleUnlocked(p:Profile,body:'male'|'female',index:number):boolean{
 const u=HAIRSTYLE_UNLOCKS[index];if(!u)return index>=0&&index<hairstylesFor(body).length;
 return (u.level===undefined||accountLevel(p)>=u.level)&&(u.clears===undefined||totalClears(p)>=u.clears);
}
export function hairstyleLockReason(p:Profile,body:'male'|'female',index:number):string|null{
 const u=HAIRSTYLE_UNLOCKS[index];if(!u)return null;return isHairstyleUnlocked(p,body,index)?null:u.label;
}
export const MAX_CHARACTERS=3;
export function validateName(name:unknown):string{if(typeof name!=='string')throw Error('請輸入角色名字');const n=name.trim();if(!n)throw Error('請輸入角色名字');if(n.length>12)throw Error('名字最多 12 個字');return n;}
export function validateAppearance(a:unknown):Appearance{if(!a||typeof a!=='object')throw Error('外觀選擇無效，請重新選擇');const o=a as Appearance;for(const [k,max] of [['hair',6],['hairColor',4],['face',6],['skin',4],['eyes',4]] as const){if(k==='eyes'&&o[k]===undefined)continue;const v=o[k] as number;if(!Number.isInteger(v)||v<0||v>=max)throw Error('外觀選擇無效，請重新選擇');}return {hair:o.hair,hairColor:o.hairColor,face:o.face,skin:o.skin,eyes:o.eyes??0};}
export function appearanceText(a:Appearance,body:'male'|'female'){return (body==='female'?'女性':'男性')+'｜'+hairstylesFor(body)[a.hair]+'／'+HAIR_COLOR_NAMES[a.hairColor]+'／'+FACES[a.face]+'／'+EYES[a.eyes??0]+'／'+SKINS[a.skin];}
export function createCharacter(p:Profile,opts:{name:string;body:'male'|'female';appearance:Appearance},unlockFrom?:Profile):Profile{const name=validateName(opts.name),appearance=validateAppearance(opts.appearance);if(opts.body!=='male'&&opts.body!=='female')throw Error('性別選擇無效');const reason=hairstyleLockReason(unlockFrom??p,opts.body,appearance.hair);if(reason)throw Error('此髮型尚未解鎖：'+reason);return {...p,id:p.id??'char-1',name,body:opts.body,appearance};}
export function nextCharId(p:Profile):string{const ids=[p.id??'char-1',...(p.roster??[]).map(r=>r.id)];let max=0;for(const id of ids){const m=/^char-(\d+)$/.exec(id);if(m)max=Math.max(max,Number(m[1]));}return 'char-'+(max+1);}
function town(p:Profile){if(p.run)throw Error('副本進行中無法操作，請先回主城');}
export function addCharacter(p:Profile,opts:{name:string;body:'male'|'female';appearance:Appearance}):Profile{town(p);const roster=[...(p.roster??[])];if(roster.length>=MAX_CHARACTERS-1)throw Error('角色欄位已滿（最多 3 名角色）');const name=validateName(opts.name),appearance=validateAppearance(opts.appearance);if(roster.some(r=>r.profile.name===name)||p.name===name)throw Error('這個名字已被其他角色使用，請換一個名字');const stored:Profile={...p,roster:undefined};const entry:RosterEntry={id:p.id??'char-1',profile:stored};const fresh=createCharacter(profile(),{name,body:opts.body,appearance},p);return {...fresh,id:nextCharId(p),roster:[...roster,entry]};}
export function switchCharacter(p:Profile,id:string):Profile{town(p);const roster=[...(p.roster??[])];const i=roster.findIndex(r=>r.id===id);if(i<0)throw Error('找不到這個角色');const target=roster[i];if(target.profile.run)throw Error('該角色正在副本中，無法切換');const current:Profile={...p,roster:undefined};const entry:RosterEntry={id:p.id??'char-1',profile:current};const next=[...roster.slice(0,i),...roster.slice(i+1),entry];return backfillAchievements({...target.profile,roster:next});}
export function deleteCharacter(p:Profile,id:string,confirmed:boolean):Profile{town(p);if(!confirmed)throw Error('請先確認刪除');const roster=[...(p.roster??[])];if(!roster.some(r=>r.id===id))throw Error('找不到這個角色');return {...p,roster:roster.filter(r=>r.id!==id)};}

// 正式髮型圖層到貨款式（GPT 圖層，非向量）：男第1款蓬鬆短髮已整合（無耳朵版），第2款刺蝟頭已整合，其餘製作中。
// 髮型合格清單（2026-12-13 接觸表逐款放大檢視後下架不合格款）：
// 合格：男蓬鬆短髮/刺蝟頭、女短髮（八方向貼合、臉部不被髮絲遮蓋）。
// 下架製作中：男長髮/側分、女長髮/雙馬尾（雙馬尾過大畸形、額頭外露、側背面變形，2026-12-13 使用者截圖下架），
// manifest 已移除其圖層（既有角色顯示素體＋製作中標示，存檔髮型值保留，
// 重新製作合格後再上架）；其餘未到貨款同樣製作中。
export function hairLayerAvailable(body:'male'|'female',index:number){return body==='male'?[0,1].includes(index):[0].includes(index);}

// 刪除目前角色（重來）：輸入名字確認防誤刪。名冊還有其他角色時由第一名接替為目前角色；
// 只剩最後一個時回傳 null，呼叫端清除該帳號存檔並回創角畫面（帳號本身保留）。
export function deleteCurrentCharacter(p:Profile):Profile|null{
 // 2026-12-13 簡化：選定角色後只輸入帳號密碼確認（密碼驗證在 UI 層），不再輸入角色名稱。
 town(p);
 const roster=[...(p.roster??[])];
 if(!roster.length)return null;
 const [next,...rest]=roster;
 return backfillAchievements({...next.profile,roster:rest});
}
