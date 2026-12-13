import {describe,it,expect} from 'vitest';
import {skills} from './skills';
import {skillInfoText,lootInfoText} from './skill-info';
describe('skill info',()=>{
 it('shows current and next level real values',()=>{
  const power=skills.find(s=>s.id==='power')!;
  expect(skillInfoText(power,2)).toContain('攻擊力 +8.4');expect(skillInfoText(power,2)).toContain('持續 8 秒');expect(skillInfoText(power,2)).toContain('冷卻 14 秒');
  expect(skillInfoText(power,2)).toContain('攻擊力 +12.6');
  const strike=skills.find(s=>s.id==='strike')!;
  expect(skillInfoText(strike,1)).toContain('×2.0');
  expect(skillInfoText(strike,5)).toContain('已達最高等級');
 });
 it('loot info shows effect and count',()=>{
  expect(lootInfoText('damage',3)).toContain('+4.7'); // 遞減上限後實際值
  expect(lootInfoText('fortune',2)).toContain('×2');
 });
});
