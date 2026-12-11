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
  const h=holdVector({x:100,y:100},{x:100,y:55});expect(h.y).toBeLessThan(0);expect(Math.abs(h.y)).toBeCloseTo(.5);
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
import {floatingVector} from './movement';
describe('floating joystick',()=>{
 it('moves relative to drag direction, not toward touch point',()=>{
  // 按在右下角往左拖 → 人物往左（與按住位置無關）
  const v=floatingVector({x:700,y:500},{x:640,y:500});expect(v.x).toBeLessThan(-.9);expect(Math.abs(v.y)).toBeLessThan(.01);
  const up=floatingVector({x:100,y:500},{x:100,y:440});expect(up.y).toBeLessThan(-.9);
  expect(floatingVector({x:100,y:100},{x:103,y:102})).toEqual({x:0,y:0}); // 死區
 });
});
