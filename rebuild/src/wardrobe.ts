import {defaultAppearance,type Appearance,type Outfit,type Profile,type Wardrobe} from './domain';
// 階段 A：衣櫃基本版。以外觀選項為基礎：儲存目前外觀、試穿（回傳試穿用的暫時 profile，不寫入）、
// 穿上、刪除；另有「恢復新手裝」。造型純外觀，不加戰力。正式美術匯入後由 ArtRenderer 優先使用。
export const MAX_OUTFITS=12;
export const NOVICE_OUTFIT_ID='NOVICE-001';
export function wardrobe(p:Profile):Wardrobe{return p.wardrobe??{outfits:[]};}
export function nextOutfitId(p:Profile):string{const ids=wardrobe(p).outfits.map(o=>o.id);let max=0;for(const id of ids){const m=/^outfit-(\d+)$/.exec(id);if(m)max=Math.max(max,Number(m[1]));}return 'outfit-'+(max+1);}
function town(p:Profile){if(p.run)throw Error('Town only');}
export function saveOutfit(p:Profile,name:string):Profile{town(p);const w=wardrobe(p);const n=name.trim();if(!n||n.length>12)throw Error('Invalid outfit name');if(w.outfits.some(o=>o.name===n))throw Error('Outfit name already used');if(w.outfits.length>=MAX_OUTFITS)throw Error('Wardrobe full');const outfit:Outfit={id:nextOutfitId(p),name:n,body:p.body??'male',appearance:p.appearance??defaultAppearance()};return {...p,wardrobe:{...w,outfits:[...w.outfits,outfit]}};}
export function tryOutfit(p:Profile,id:string):Profile{const o=wardrobe(p).outfits.find(x=>x.id===id);if(!o)throw Error('Unknown outfit');return {...p,appearance:{...o.appearance}};} // 機體創角後固定，試穿只換外觀
export function wearOutfit(p:Profile,id:string):Profile{town(p);const w=wardrobe(p),o=w.outfits.find(x=>x.id===id);if(!o)throw Error('Unknown outfit');return {...p,appearance:{...o.appearance},wardrobe:{...w,active:id}};} // 機體創角後固定，穿戴只換外觀
export function removeOutfit(p:Profile,id:string,confirmed:boolean):Profile{town(p);if(!confirmed)throw Error('Confirm required');const w=wardrobe(p);if(!w.outfits.some(o=>o.id===id))throw Error('Unknown outfit');return {...p,wardrobe:{...w,outfits:w.outfits.filter(o=>o.id!==id),active:w.active===id?undefined:w.active}};}
export function resetToNovice(p:Profile):Profile{town(p);return {...p,appearance:defaultAppearance(),wardrobe:{...wardrobe(p),active:NOVICE_OUTFIT_ID}};}
export function outfitLabel(o:Outfit):string{return o.name+'（'+(o.body==='female'?'女性':'男性')+'）';}
export type {Appearance};
