import {describe,expect,it} from 'vitest';
import {facingGroup,headAnchorFromBottom,HEAD_FRAME} from './appearance-overlay';

describe('appearance overlay head anchor',()=>{
 it('idle frame (scale .4, bottom offset +24) puts face centre on the head',()=>{
  const a=headAnchorFromBottom(24,.4);
  // 角色座標 y=0：底邊 y+24，臉中心應約 y-42（舊寫死 y-45 偏高）
  expect(24+a.dy).toBeCloseTo(-41.1,1);
  expect(a.headW).toBeCloseTo(23.6,1);
 });
 it('walk frame (scale .5, bottom offset +53) follows the larger sprite, no floating face',()=>{
  const a=headAnchorFromBottom(53,.5,1,230); // walk 幀實際 192×230
  expect(53+a.dy).toBeCloseTo(-12,1); // 用 288 幀高算會浮高約 18px
  expect(a.headW).toBeCloseTo(29.5,1);
 });
 it('squash scales the vertical offset',()=>{
  expect(headAnchorFromBottom(0,.4,1.1).dy).toBeCloseTo(-HEAD_FRAME.h*0.565*.44,5);
 });
 it('eight directions group into front/side/back',()=>{
  expect(['s','se','sw'].map(facingGroup)).toEqual(['front','front','front']);
  expect(['e','w'].map(facingGroup)).toEqual(['side','side']);
  expect(['n','ne','nw'].map(facingGroup)).toEqual(['back','back','back']);
 });
});
