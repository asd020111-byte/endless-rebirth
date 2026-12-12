import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {freshBattle,step,ARENA} from './combat';
import {worldTo3D,worldFrom3D,DUNGEON_K,TOWN_K} from './coords';

// 掉落物 X/Y 定住（2026-12-12 使用者：「掉落物能夠用x-y座標定住」）：
// 所有掉落（經驗/金幣、寶箱、裝備、卡片）存世界座標，磁吸範圍外永遠不動；
// 相機移動/縮放/旋轉只改變投影，不改變世界座標，相對地面位置不漂移。
describe('drop XY pin',()=>{
 it('磁吸範圍外：玩家移動多步，掉落/寶箱/裝備/卡片世界座標不變',()=>{
  let p=enter(profile(),'a');
  const b=freshBattle();b.spawn=999;b.elf={planned:false,spawnAt:9999,state:'waiting',countdown:30};
  b.drops.push({x:900,y:800,xp:5,gold:2});
  b.chests.push({x:950,y:850});
  b.bossDrops=[{name:'測試劍',quality:'rare',x:1000,y:900,slot:'weapon'}];
  b.cardDrops=[{id:'slime',x:1050,y:950}];
  let cur={profile:p,battle:b};
  for(let i=0;i<40;i++)cur=step(cur.profile,{...cur.battle,spawn:999},.05,{x:1,y:.3},false);
  expect(cur.battle.player.x).toBeGreaterThan(400); // 玩家確實移動（相機跟隨）
  expect(cur.battle.drops[0]).toMatchObject({x:900,y:800});
  expect(cur.battle.chests[0]).toEqual({x:950,y:850});
  expect(cur.battle.bossDrops![0]).toMatchObject({x:1000,y:900});
  expect(cur.battle.cardDrops![0]).toMatchObject({x:1050,y:950});
 });
 it('磁吸只在半徑內啟動，半徑外一步不動、半徑內朝玩家移動',()=>{
  const p=enter(profile(),'a');
  const far=freshBattle();far.spawn=999;far.elf={planned:false,spawnAt:9999,state:'waiting',countdown:30};
  far.drops.push({x:400+ARENA.magnetRadius+1,y:300,xp:1,gold:1});
  const n1=step(p,far,.05,{x:0,y:0},false);
  expect(n1.battle.drops[0].x).toBe(400+ARENA.magnetRadius+1);
  const near=freshBattle();near.spawn=999;near.elf={planned:false,spawnAt:9999,state:'waiting',countdown:30};
  near.drops.push({x:400+ARENA.magnetRadius-10,y:300,xp:1,gold:1});
  const n2=step(p,near,.05,{x:0,y:0},false);
  expect(n2.battle.drops[0].x).toBeLessThan(400+ARENA.magnetRadius-10);
 });
 it('相機移動/縮放/旋轉投影：相對地面偏移不變、往返恆等',()=>{
  // 地面錨點與掉落同用 worldTo3D；任意相機平移/縮放/旋轉是剛體變換，
  // 兩點相對向量長度與方向關係保持，投影往返回原世界座標。
  const anchor={x:900,y:800},drop={x:950,y:850};
  for(const K of [DUNGEON_K,TOWN_K]){
   const a=worldTo3D(anchor.x,anchor.y,K),d=worldTo3D(drop.x,drop.y,K);
   for(const [camX,camZ,zoom,rot] of [[0,0,1,0],[120,-80,2.2,.7],[-300,200,.5,-2.1],[50,50,4.4,Math.PI]]){
    const proj=(pt:{x:number;z:number})=>{
     const dx=(pt.x-camX)*zoom,dz=(pt.z-camZ)*zoom;
     return {x:dx*Math.cos(rot)-dz*Math.sin(rot),z:dx*Math.sin(rot)+dz*Math.cos(rot)};
    };
    const pa=proj(a),pd=proj(d);
    // 相對距離只隨 zoom 等比縮放，不漂移
    expect(Math.hypot(pd.x-pa.x,pd.z-pa.z)).toBeCloseTo(Math.hypot(d.x-a.x,d.z-a.z)*zoom,6);
   }
   const back=worldFrom3D(d.x,d.z,K);
   expect(back.x).toBeCloseTo(drop.x,6);expect(back.y).toBeCloseTo(drop.y,6);
  }
 });
});
