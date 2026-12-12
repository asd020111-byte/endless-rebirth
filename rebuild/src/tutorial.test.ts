import {describe,it,expect} from 'vitest';
import {profile,enter,settle,finish,type Profile} from './domain';
import {TUTORIAL_STEPS,tutorialStep,advanceTutorial,skipTutorial,autoAdvanceTutorial,isVeteran} from './tutorial';
import {check} from './persistence';
import {freshBattle} from './combat';

describe('tutorial',()=>{
 it('new player starts at step 0, veteran without state is not disturbed',()=>{
  expect(tutorialStep(profile())).toBe(0);
  expect(tutorialStep({...profile(),character:{level:54,xp:0},settled:['old']})).toBeNull();
  expect(isVeteran({...profile(),records:{clears:{'forest:normal':1}}})).toBe(true);
  expect(tutorialStep({...profile(),tutorial:{step:0}})).toBe(0); // 明確啟動的引導照常顯示
 });
 it('manual advance and skip persist in profile',()=>{
  let p:Profile={...profile(),tutorial:{step:0}};
  p=advanceTutorial(p);expect(p.tutorial?.step).toBe(1);
  p=skipTutorial(p);expect(p.tutorial?.skipped).toBe(true);expect(tutorialStep(p)).toBeNull();
  let q:Profile={...profile(),tutorial:{step:TUTORIAL_STEPS.length-1}};
  q=advanceTutorial(q);expect(q.tutorial?.done).toBe(true);expect(tutorialStep(q)).toBeNull();
 });
 it('auto-advances by actual behaviour across the loop',()=>{
  let p:Profile={...profile(),tutorial:{step:0}};
  p=autoAdvanceTutorial(p,{moved:true});expect(p.tutorial?.step).toBe(1);
  p=autoAdvanceTutorial({...p,skillLoadout:['brave','whirl','stone','mend'] as never});expect(p.tutorial?.step).toBe(2);
  p=autoAdvanceTutorial(enter(p,'tut-1'));expect(p.tutorial?.step).toBe(3);
  p={...p,run:{...p.run!,chosen:1}};p=autoAdvanceTutorial(p);expect(p.tutorial?.step).toBe(4);
  p=autoAdvanceTutorial(p,{chestOpened:1});expect(p.tutorial?.step).toBe(5);
  p=settle(finish({...p,run:{...p.run!,durationSec:900}},'clear'));
  p=autoAdvanceTutorial(p);expect(p.tutorial?.step).toBe(6); // 結算完成進裝備步驟
  expect(p.character.level).toBeGreaterThan(1);
 });
 it('save validation accepts tutorial state and rejects invalid',()=>{
  const snap={schema:1,profile:{...profile(),tutorial:{step:3}},battle:freshBattle()};
  expect(()=>check(snap as never)).not.toThrow();
  const bad={schema:1,profile:{...profile(),tutorial:{step:99}},battle:freshBattle()};
  expect(()=>check(bad as never)).toThrow();
  const old={schema:1,profile:profile(),battle:freshBattle()}; // 舊存檔無 tutorial 欄位相容
  expect(()=>check(old as never)).not.toThrow();
 });
});
