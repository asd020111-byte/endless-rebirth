import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/monster-anim-chest-2026-12-12/';
test('loadout HUD, direct choices, monster anim, small chest',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));page.on('console',m=>console.log('PAGE',m.type(),m.text()));page.on('requestfailed',r=>console.log('REQFAIL',r.url()));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(15000);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('配置驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await page.waitForTimeout(2000);
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),skillLoadout:['burst','power','haste','crit'],itemLoadout:['damage','haste','heal','guard','vitality'],
   assist:{...(v.profile.assist??{}),autoSkill:false,autoChest:false,autoMove:false,dodgeBoss:false,lowHpDodge:false,pickup:false,openChests:false,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:4,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},
   run:{id:'e2e-loadout',phase:'active',progress:{level:2,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0,skills:{burst:1,power:1},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[{x:500,y:300,hp:9999,maxHp:9999,type:2,cd:0},{x:300,y:300,hp:9999,maxHp:9999,type:1,cd:0},{x:400,y:470,hp:9999,maxHp:9999,type:4,cd:0}],drops:[{x:430,y:390,xp:0,gold:5}],chests:[{x:365,y:395}],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:1,offers:[],banished:[],rerolls:2,owned:{damage:2,heal:1}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.choices-overlay')).toBeVisible({timeout:90000});
 const cards=page.locator('.choices button.choice-card');
 await expect(cards).toHaveCount(3);
 const labels=await cards.allTextContents();
 console.log('choice labels',labels);
 // 選滿4後三選一只出現已選技能
 for(const l of labels)expect(['能量衝擊','力量強化','快速攻擊','暴擊精通'].some(n=>l.includes(n))).toBe(true);
 await page.screenshot({path:SHOTS+'qa-choices-direct.png'});
 await cards.first().click();
 await expect(page.locator('.choices-overlay')).toBeHidden({timeout:10000});
 await page.waitForTimeout(2500);
 const chips=await page.locator('.skill-bar .skill-chip').allTextContents();
 console.log('skill chips',chips);
 expect(chips.length).toBe(5); // 普攻+4技能
 expect(chips[0]).toContain('普攻');
 const loot=await page.locator('[data-loot] .loot-chip').count();
 console.log('loot chips',loot);expect(loot).toBe(5);
 await page.screenshot({path:SHOTS+'qa-hud-monsters-chest.png'});
 expect(errors).toEqual([]);
});
