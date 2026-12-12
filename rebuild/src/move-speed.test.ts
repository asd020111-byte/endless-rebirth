import {describe,it,expect} from 'vitest';
import {floatingVector,resolveInput,clickVelocity,unitVec} from './movement';
import {profile,enter} from './domain';
import {derivedStats} from './stats';
import {freshBattle,step} from './combat';

// 2026-12-13 使用者：「點擊移動的速度跟搖桿速度移動不一樣」
// 統一規則：四種輸入只給方向（大小恆 1），速度一律 derivedStats.moveSpeed px/s。
describe('unified move speed (click = joystick = keys = auto)',()=>{
 const mag=(v:{x:number;y:number})=>Math.hypot(v.x,v.y);
 it('all input magnitudes are 1 (full speed) regardless of drag distance',()=>{
  expect(mag(floatingVector({x:100,y:100},{x:120,y:100}))).toBeCloseTo(1); // 小拖曳 20px（舊版約 1/3 速）
  expect(mag(floatingVector({x:100,y:100},{x:300,y:100}))).toBeCloseTo(1); // 大拖曳
  expect(mag(floatingVector({x:100,y:100},{x:115,y:115}))).toBeCloseTo(1); // 斜向小拖曳
  expect(floatingVector({x:100,y:100},{x:103,y:102})).toEqual({x:0,y:0}); // 死區不動
  const base={joystick:{x:0,y:0},hold:{x:0,y:0},keys:{x:0,y:0},clickTarget:{x:700,y:300},pos:{x:400,y:300}};
  expect(mag(resolveInput(base))).toBeCloseTo(1); // 點擊遠距
  expect(mag(resolveInput({...base,hold:{x:.3,y:.1}}))).toBeCloseTo(1); // 搖桿部分拖曳
  expect(mag(resolveInput({...base,keys:{x:1,y:1}}))).toBeCloseTo(1); // 鍵盤斜向
  expect(mag(clickVelocity({x:0,y:0},{x:300,y:0}))).toBeCloseTo(1);
  expect(mag(unitVec({x:.2,y:-.1}))).toBeCloseTo(1);
 });
 it('px/s identical: magnitude x moveSpeed for every input',()=>{
  const ms=derivedStats(profile()).moveSpeed;
  const speeds=[
   mag(floatingVector({x:0,y:0},{x:18,y:0}))*ms,
   mag(resolveInput({joystick:{x:0,y:0},hold:{x:0,y:0},keys:{x:0,y:0},clickTarget:{x:700,y:0},pos:{x:0,y:0}}))*ms,
   mag(resolveInput({joystick:{x:0,y:0},hold:{x:0,y:0},keys:{x:-1,y:1},clickTarget:null,pos:{x:0,y:0}}))*ms,
  ];
  for(const v of speeds)expect(v).toBeCloseTo(ms);
  expect(ms).toBeGreaterThan(140);expect(ms).toBeLessThan(170); // 基礎移速約 151px/s，主城副本共用
 });
 it('dungeon displacement: manual input vs auto-idle same px over 2s',()=>{
  const run=(input:{x:number;y:number},auto:boolean)=>{
   let p=enter(profile(),'speed'),b=freshBattle();
   b.player={x:200,y:300};b.enemies=[];b.drops=[{x:3000,y:300,xp:1,gold:0}];b.chests=[];b.spawn=999; // 遠方掉落物讓自動掛機持續往東
   const x0=b.player.x;
   for(let i=0;i<120;i++){const n=step(p,b,1/60,input,auto);p=n.profile;b=n.battle;b.enemies=[];b.drops=[{x:3000,y:300,xp:1,gold:0}];b.spawn=999;}
   return b.player.x-x0;
  };
  const manual=run({x:1,y:0},false); // 搖桿/鍵盤/點擊巡航皆為單位向量
  const auto=run({x:0,y:0},true); // 自動掛機往遠方掉落物（東）
  expect(manual).toBeGreaterThan(250); // 約 moveSpeed*2s 扣除加速趨近
  expect(Math.abs(manual-auto)).toBeLessThan(2); // 同速：位移差 <2px
 });
});
