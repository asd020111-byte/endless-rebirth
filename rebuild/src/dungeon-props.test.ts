import {describe,it,expect} from 'vitest';
import {DUNGEON_PROPS,pushOutOfProps} from './dungeon-props';
describe('dungeon props collision',()=>{
 it('pushes player/enemy out of pillar and tree footprints',()=>{
  for(const name of ['pillar','tree','rock']){
   const p=DUNGEON_PROPS.find(v=>v.name===name)!;
   const pt={x:p.x,y:p.y};expect(pushOutOfProps(pt,10)).toBe(true);
   expect(Math.hypot(pt.x-p.x,pt.y-p.y)).toBeGreaterThanOrEqual(p.r+10-0.01);
  }
 });
 it('leaves open ground untouched',()=>{
  const pt={x:400,y:300};expect(pushOutOfProps(pt,10)).toBe(false);expect(pt).toEqual({x:400,y:300});
 });
});
