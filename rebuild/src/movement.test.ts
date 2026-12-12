import {describe,it,expect} from 'vitest';
import {joystickVector,classifyGesture,holdVector,resolveInput,arrived} from './movement';
describe('R2 movement input',()=>{
 it('joystick deadzone and clamp',()=>{
  expect(joystickVector(2,2,42)).toEqual({x:0,y:0});
  const v=joystickVector(100,0,42);expect(v.x).toBeCloseTo(1);expect(v.y).toBe(0);
  const d=joystickVector(30,30,42);expect(Math.hypot(d.x,d.y)).toBeCloseTo(1);
 });
 it('click vs hold gesture',()=>{
  expect(classifyGesture(120,4)).toBe('click');
  expect(classifyGesture(400,4)).toBe('hold');
  expect(classifyGesture(100,40)).toBe('hold');
 });
 it('hold vector points from player to pointer',()=>{
  expect(holdVector({x:100,y:100},{x:105,y:100})).toEqual({x:0,y:0});
  const v=holdVector({x:100,y:100},{x:190,y:100});expect(v.x).toBeCloseTo(1);
  const h=holdVector({x:100,y:100},{x:100,y:55});expect(h.y).toBeLessThan(0);expect(Math.abs(h.y)).toBeCloseTo(1); // 移速統一：超過死區即全速
 });
 it('priority joystick > hold > keys > click target',()=>{
  const base={joystick:{x:0,y:0},hold:{x:0,y:0},keys:{x:0,y:0},clickTarget:{x:500,y:300},pos:{x:400,y:300}};
  expect(resolveInput(base)).toEqual({x:1,y:0});
  expect(resolveInput({...base,keys:{x:0,y:1}})).toEqual({x:0,y:1});
  expect(resolveInput({...base,keys:{x:0,y:1},hold:{x:-1,y:0}})).toEqual({x:-1,y:0});
  expect(resolveInput({...base,hold:{x:-1,y:0},joystick:{x:0,y:-1}})).toEqual({x:0,y:-1});
  expect(arrived({x:400,y:300},{x:402,y:300})).toBe(true);
  expect(arrived({x:400,y:300},{x:500,y:300})).toBe(false);
 });
});
import {floatingVector,clickVelocity} from './movement';
describe('floating joystick',()=>{
 it('moves relative to drag direction, not toward touch point',()=>{
  // 按在右下角往左拖 → 人物往左（與按住位置無關）
  const v=floatingVector({x:700,y:500},{x:640,y:500});expect(v.x).toBeLessThan(-.9);expect(Math.abs(v.y)).toBeLessThan(.01);
  const up=floatingVector({x:100,y:500},{x:100,y:440});expect(up.y).toBeLessThan(-.9);
  expect(floatingVector({x:100,y:100},{x:103,y:102})).toEqual({x:0,y:0}); // 死區
 });
});

describe('click braking (no overshoot drift)',()=>{
 it('full speed far, decays near, stops at target',()=>{
  expect(clickVelocity({x:0,y:0},{x:200,y:0})).toEqual({x:1,y:0});
  const near=clickVelocity({x:0,y:0},{x:12,y:0});expect(near.x).toBeCloseTo(.5); // 最後24px煞車
  expect(clickVelocity({x:0,y:0},{x:5,y:0})).toEqual({x:0,y:0});
  // 模擬速度平滑趨近：位置單調接近、不過衝、不繞圈
  let pos={x:0,y:0},vel={x:0,y:0};const target={x:120,y:40};let prev=1e9;
  for(let i=0;i<600;i++){const want=clickVelocity(pos,target);
   vel={x:vel.x+(want.x-vel.x)*.25,y:vel.y+(want.y-vel.y)*.25};
   pos={x:pos.x+vel.x*151/60,y:pos.y+vel.y*151/60};
   const d=Math.hypot(target.x-pos.x,target.y-pos.y);
   expect(d).toBeLessThanOrEqual(prev+.01);prev=d;if(d<=6)break;}
  expect(prev).toBeLessThanOrEqual(6);
 });
});
