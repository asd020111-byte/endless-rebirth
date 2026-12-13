import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {createCharacter} from './characters';
import {wardrobe,saveOutfit,tryOutfit,wearOutfit,removeOutfit,resetToNovice,NOVICE_OUTFIT_ID} from './wardrobe';
const opts={name:'小星',body:'female' as const,appearance:{hair:1,hairColor:2,face:0,skin:1}};
describe('wardrobe',()=>{
 it('saves current look, tries without saving, wears it',()=>{let p=createCharacter(profile(),opts);expect(wardrobe(p).outfits).toHaveLength(0);p=saveOutfit(p,'金髮戰裝');expect(wardrobe(p).outfits).toHaveLength(1);const id=wardrobe(p).outfits[0].id;expect(()=>saveOutfit(p,'金髮戰裝')).toThrow('Outfit name already used');
  const tried=tryOutfit(p,id);expect(tried.appearance?.hair).toBe(1);expect(wardrobe(p).active).toBeUndefined();
  p=wearOutfit(p,id);expect(wardrobe(p).active).toBe(id);expect(p.appearance?.hairColor).toBe(2);});
 it('keeps created gender when wearing an outfit saved with another body',()=>{let p=createCharacter(profile(),opts);p={...p,wardrobe:{outfits:[{id:'outfit-1',name:'舊造型',body:'male',appearance:{hair:0,hairColor:1,face:0,skin:0}}]}};expect(tryOutfit(p,'outfit-1').body).toBe('female');expect(wearOutfit(p,'outfit-1').body).toBe('female');});
 it('resets to the novice outfit',()=>{let p=createCharacter(profile(),opts);p=resetToNovice(p);expect(p.appearance).toEqual({hair:0,hairColor:0,face:0,skin:0});expect(wardrobe(p).active).toBe(NOVICE_OUTFIT_ID);});
 it('deletes only with confirmation and clears active',()=>{let p=createCharacter(profile(),opts);p=saveOutfit(p,'造型A');const id=wardrobe(p).outfits[0].id;p=wearOutfit(p,id);expect(()=>removeOutfit(p,id,false)).toThrow('Confirm required');p=removeOutfit(p,id,true);expect(wardrobe(p).outfits).toHaveLength(0);expect(wardrobe(p).active).toBeUndefined();});
 it('refuses wardrobe changes inside a run',()=>{const p=enter(createCharacter(profile(),opts),'run');expect(()=>saveOutfit(p,'造型A')).toThrow('Town only');expect(()=>wearOutfit(p,'outfit-1')).toThrow('Town only');});
});
