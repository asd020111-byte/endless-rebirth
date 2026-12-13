import {describe,it,expect,vi,afterEach} from 'vitest';
import {profile,enter,finish,settle} from './domain';
import {step,freshBattle} from './combat';
import {cardIdFor,cardDropChance,cardTreasureBoost,cardBonus,cardName,cardSource,cardArtPath,bossCardId} from './cards';
import {effective} from './equipment';
import {settlement} from './settlement';
import {check,load} from './persistence';
import {BALANCE} from './balance';

afterEach(()=>vi.restoreAllMocks());

describe('monster cards',()=>{
 it('drop chance by tier from balance',()=>{
  // 2026-12-13 使用者定版：小怪1%/小王0.5%/王卡0.1%，精英屬小怪類1%
  expect(cardDropChance({})).toBe(0.01);
  expect(cardDropChance({elite:true})).toBe(0.01);
  expect(cardDropChance({boss:true})).toBe(0.005);
  expect(cardDropChance({boss:true,bigBoss:true})).toBe(0.001);
  expect(cardDropChance({kingdomMini:true})).toBe(0.005);
  expect(cardDropChance({kingdomBoss:true})).toBe(0.001);
  // 掉寶加成相對上限 +10%：不管掉寶率多高都不超過
  expect(cardTreasureBoost(0)).toBe(0);
  expect(cardTreasureBoost(100)).toBeCloseTo(0.05);
  expect(cardTreasureBoost(100000)).toBeLessThanOrEqual(0.10);
  expect(cardDropChance({},100000)).toBeLessThanOrEqual(0.011);
  expect(cardDropChance({boss:true},100000)).toBeLessThanOrEqual(0.0055);
  expect(cardDropChance({boss:true,bigBoss:true},100000)).toBeLessThanOrEqual(0.0011);
  expect(cardDropChance({},100)).toBeCloseTo(0.0105);
  expect(cardIdFor({type:2})).toBe('m2-normal');
  expect(cardIdFor({type:2,elite:true})).toBe('m2-elite');
  expect(cardName('m2-normal')).toContain('骷髏');
  // 大王卡依關卡分名；森王沿用舊 id boss-big（舊存檔不遺失）
  expect(cardIdFor({boss:true,bigBoss:true},'forest')).toBe('boss-big');
  expect(cardIdFor({boss:true,bigBoss:true})).toBe('boss-big');
  expect(cardIdFor({boss:true,bigBoss:true},'mist')).toBe('boss-mist-big');
  expect(bossCardId('abyss')).toBe('boss-abyss-big');
  expect(cardName('boss-big')).toBe('森王卡片');
  expect(cardName('boss-mist-big')).toBe('霧沼女王卡片');
  expect(cardName('boss-ruins-big')).toBe('遺跡守衛卡片');
  expect(cardName('boss-ember-big')).toBe('餘燼魔像卡片');
  expect(cardName('boss-abyss-big')).toBe('星界守衛卡片');
  expect(cardSource('boss-ember-big')).toContain('餘燼魔像');
  expect(cardArtPath('boss-mist-big')).toBe('assets/monsters/boss-mist/s.png');
  expect(cardArtPath('boss-big')).toBe('assets/monsters/boss/s.png');
  expect(cardArtPath('m0-normal')).toBeNull();
 });
 it('kill drops card, pickup enters run list, settlement lists it, settle stores collection',()=>{
  vi.spyOn(Math,'random').mockReturnValue(0); // 必掉卡
  let p=enter(profile(),'run-cards');
  const b=freshBattle();b.spawn=10;
  b.enemies.push({x:b.player.x+30,y:b.player.y,hp:0,maxHp:20,type:0,cd:0});
  let n=step(p,b,1/60,{x:0,y:0},false);
  // 卡片掉在地上或已被磁吸拾取
  for(let i=0;i<30&&(n.battle.cardDrops?.length??0)>0;i++)n=step(n.profile,n.battle,1/60,{x:0,y:0},true);
  p=n.profile;
  expect(p.run?.carryCards?.['m0-normal']).toBe(1);
  p=finish(p,'exit');
  const s=settlement(p,n.battle);
  expect(s?.cards).toHaveLength(1);
  expect(s?.cards[0].name).toContain('史萊姆');
  expect(s?.cards[0].count).toBe(1);
  const after=settle(p);
  expect(after.cards?.['m0-normal']).toBe(1);
  expect(after.run).toBeNull();
 });
 it('collection bonus really applies to effective stats and stacks with cap',()=>{
  const base=effective(profile());
  const p={...profile(),cards:{'m0-normal':3,'boss-big':1}};
  const eff=effective(p);
  expect(eff.str).toBe(base.str+3+5); // m0→str 每張+1，森王卡 str+5
  const capped={...profile(),cards:{'m0-normal':99}};
  expect(cardBonus(capped).str).toBe(BALANCE.cards.bonusCapPerType);
 });
 it('old save without cards loads; invalid cards rejected',()=>{
  const m=new Map<string,string>();
  const store={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};
  const v=load(store);
  expect(v.profile.cards).toBeUndefined();
  expect(()=>check({...v,profile:{...v.profile,cards:{'m0-normal':2}}})).not.toThrow();
  expect(()=>check({...v,profile:{...v.profile,cards:{'m0-normal':-1}}})).toThrow();
 });
});
