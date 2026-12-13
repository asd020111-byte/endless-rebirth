import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/quality-branch-2026-12-12/';
test('skill branch quality cards + treasure/exp panel',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 if(await page.getByLabel('角色名字').isVisible().catch(()=>false)){
  await page.getByLabel('角色名字').fill('品質驗收');
  await page.getByRole('button',{name:'建立角色'}).click();
 }
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(2000);
 // 素質面板尋寶率/經驗遞減說明
 await page.getByRole('button',{name:'角色',exact:true}).click();await page.waitForTimeout(600);await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent?.trim()==='素質');b?.click();});
 await page.waitForTimeout(800);
 await page.evaluate(()=>{const p=document.querySelector('.town-panel') as HTMLElement;p?.scrollTo(0,p.scrollHeight);});await page.waitForTimeout(400);await page.screenshot({path:SHOTS+'qa-stats-treasure-exp.png'});
 const panelText=await page.evaluate(()=>document.body.innerText);
 expect(panelText).toContain('掉寶率');
 expect(panelText).toContain('經驗等級差遞減');
 await page.getByRole('button',{name:/經驗等級差遞減/}).click();await page.waitForTimeout(400);
 await expect(page.locator('.info-pop-card')).toContainText('最低保底10%');
 await page.getByLabel('關閉說明').click();
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),assist:{...(v.profile.assist??{}),autoPick:false,autoSkill:false,autoChest:false,autoMove:false,dodgeBoss:false,lowHpDodge:false,pickup:false,openChests:false,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:4,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},run:{id:'e2e-quality',phase:'active',progress:{level:2,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0,skills:{},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[{x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0}],drops:[],chests:[],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.choices-overlay')).toBeVisible({timeout:30000});
 await page.waitForTimeout(1500);
 const txt=await page.evaluate(()=>document.querySelector('.choices')?.textContent??'');
 console.log('choices',txt);
 await page.screenshot({path:SHOTS+'qa-choice-branch-quality.png'});
 expect(/【(一般|優良|稀有|史詩|傳說)・(增加傷害|冷卻縮減|增加目標|持續延長|回復強化|範圍擴大)】/.test(txt)).toBe(true);
});
