import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/timed-dungeon-elf-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function createCharacter(page:Page,name:string){await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.getByLabel('角色名字').fill(name);await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedProfile(page:Page,profile:Record<string,unknown>){await page.evaluate((profile)=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,...profile,lastSeen:Date.now()};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));},profile);}
async function seedRun(page:Page,run:Record<string,unknown>,battle:Record<string,unknown>){await page.evaluate(({run,battle})=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,run,lastSeen:Date.now()};v.battle={player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:10,attack:0,kills:0,loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},...battle};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},{run,battle});await expect(page.locator('#town')).toBeHidden({timeout:30000});}
async function readSave(page:Page){return page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!));}
const RUN={id:'e2e-timed',phase:'active',progress:{level:1,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0};
const clickByText=async(page:Page,text:string)=>{await page.evaluate((text)=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent?.includes(text));if(!b)throw Error('missing button '+text);b.click();},text);};
// 注意：waitForFunction(fn,{timeout}) 的第二參數是 arg 不是 options，逾時不會生效；
// 本檔一律用 expect.poll（簽名正確、逾時明確），且斷言皆做空安全（重載後遊戲約凍結數秒才開始跑、autosave 才寫回）。

test('timed run: mini boss spawns at 3 min, big boss at 15 min',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await seedProfile(page,{character:{level:20,xp:0},gold:0});
 await seedRun(page,{...RUN,id:'e2e-timed-1'},{region:0,difficulty:'normal',affix:null,time:179.9,spawn:10,miniBosses:0,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}});
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.enemies.some((e:any)=>e.boss&&!e.bigBoss);},{timeout:30000}).toBe(true);
 await page.screenshot({path:SHOTS+'timed-mini-boss.png'});
 await seedRun(page,{...RUN,id:'e2e-timed-2'},{region:0,difficulty:'normal',affix:null,time:899.9,spawn:10,miniBosses:4,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}});
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.enemies.some((e:any)=>e.bigBoss);},{timeout:30000}).toBe(true);
 await page.screenshot({path:SHOTS+'timed-big-boss.png'});
 expect(errors).toEqual([]);
});

test('big boss kill: 5 second settle window, then back to town with settlement',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await seedProfile(page,{character:{level:20,xp:0},gold:0,achievements:{kills:1,eliteKills:0,bossKills:0,chests:0,maxRunLevel:1,bestDps:0,bestKills:0,bestTime:0,monsterKills:{'0':1},unlocked:{'first-blood':Date.now(),'clear-1':Date.now(),'run-kills-30':Date.now(),'dps-100':Date.now(),'clear-fast':Date.now(),'level-20':Date.now(),'set-2':Date.now(),'set-4':Date.now(),'set-full':Date.now(),'codex-3':Date.now(),'codex-7':Date.now()},titles:[],daily:{date:new Date().toISOString().slice(0,10),progress:{},claimed:{clear:true,kills:true,chest:true,elite:true,boss:true,runLevel:true}},history:[],loginStreak:1,lastLoginDate:new Date().toISOString().slice(0,10)}});
 await seedRun(page,{...RUN,id:'e2e-timed-3'},{region:0,difficulty:'normal',affix:null,kills:40,time:890,spawn:10,miniBosses:4,bigBossSpawned:true,enemies:[{x:400,y:200,hp:0,maxHp:525,boss:true,bigBoss:true,phase:2,cd:0}],elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}});
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.settleAt!==undefined;},{timeout:30000}).toBe(true);
 const t1=Date.now();
 await expect.poll(async()=>{const v=await readSave(page);return v.profile.run?.phase==='finished'&&v.profile.run?.outcome==='clear';},{timeout:30000}).toBe(true);
 const dt=Date.now()-t1;
 // 大 BOSS 死後 5 秒遊戲時間才結算；軟體渲染下遊戲速度約 76%，牆鐘約 6.6 秒，取寬裕區間。
 expect(dt).toBeGreaterThanOrEqual(4000);expect(dt).toBeLessThan(12000);
 await page.screenshot({path:SHOTS+'timed-settle.png'});
 await clickByText(page,'結算');
 await expect.poll(async()=>{const v=await readSave(page);return v.profile.records?.clears?.['forest:normal'];},{timeout:10000}).toBe(1);
 expect((await readSave(page)).profile.gold).toBe(10);
 expect(errors).toEqual([]);
});

test('chest drop rate and escalating open cost; unaffordable chest stays',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await seedProfile(page,{character:{level:20,xp:0},gold:0});
 // 40 隻 hp:0 的怪同時死亡，20% 掉寶箱：至少 3 個（機率上幾乎必然，見報告）。
 const dead=Array.from({length:40},(_,i)=>({x:300+(i%8)*25,y:200+Math.floor(i/8)*25,hp:0,type:i%5,cd:0}));
 await seedRun(page,{...RUN,id:'e2e-timed-4'},{region:0,difficulty:'normal',affix:null,time:10,spawn:10,enemies:dead,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}});
 await expect.poll(async()=>{const v=await readSave(page);return (v.battle.loot?.opened??0)>=3;},{timeout:30000}).toBe(true);
 await page.screenshot({path:SHOTS+'timed-chest-drop.png'});
 // 階梯開箱費：第 1 個 5G、第 2 個 10G；身上 12G 開第 1 個剩 7G，第 2 個開不起、留在原地。
 await seedRun(page,{...RUN,id:'e2e-timed-5',gold:12},{region:0,difficulty:'normal',affix:null,time:10,spawn:10,chests:[{x:400,y:300},{x:400,y:400}],elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}});
 await expect.poll(async()=>{const v=await readSave(page);return v.profile.run?.gold===7&&(v.battle.chests??[]).length===1;},{timeout:30000}).toBe(true);
 await page.screenshot({path:SHOTS+'timed-chest-stays.png'});
 expect(errors).toEqual([]);
});

test('elf: spawns after 5 min, escapes after 30s with a taunt',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await seedProfile(page,{character:{level:20,xp:0},gold:0});
 await seedRun(page,{...RUN,id:'e2e-timed-6'},{region:0,difficulty:'normal',affix:null,time:299.9,spawn:10,elf:{planned:true,spawnAt:300,state:'waiting',countdown:30},enemies:[]});
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.enemies.some((e:any)=>e.elf);},{timeout:30000}).toBe(true);
 await page.screenshot({path:SHOTS+'elf-spawn.png'});
 // 倒數只剩 2 秒、玩家在遠處：追不上也打不死，小精靈逃走並嘲諷。
 await seedRun(page,{...RUN,id:'e2e-timed-7'},{region:0,difficulty:'normal',affix:null,time:300,spawn:10,elf:{planned:true,spawnAt:300,state:'active',countdown:2},enemies:[{x:700,y:100,hp:15,maxHp:15,type:0,elf:true,cd:0}]});
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.elf?.state==='escaped';},{timeout:30000}).toBe(true);
 await page.screenshot({path:SHOTS+'elf-escape.png'});
 const v=await readSave(page);
 expect(v.battle.enemies.some((e:any)=>e.elf)).toBe(false);
 expect(errors).toEqual([]);
});

test('elf: 15 hits to kill, portal to Elf Kingdom, clear it and return with frozen time',async({page})=>{
 const errors=errorsOf(page);await page.setViewportSize({width:390,height:844});await createCharacter(page,'阿光');
 await seedProfile(page,{character:{level:20,xp:0},gold:0,records:{clears:{'forest:normal':1}}}); // 已通關解鎖自動掛機，驗證優先追擊精靈/進傳送門
 await page.evaluate(()=>localStorage.setItem('er-display',JSON.stringify({resolution:.5,fxLevel:'off',damageNumbers:false,shake:false})));
 await seedRun(page,{...RUN,id:'e2e-timed-8'},{region:0,difficulty:'normal',affix:null,time:400,spawn:10,riots:3,nextRiotAt:9999,miniBosses:2,elf:{planned:true,spawnAt:300,state:'active',countdown:30},enemies:[{x:440,y:300,hp:15,maxHp:15,type:0,elf:true,cd:0}]});
 await expect(page.getByRole('button',{name:'速度',exact:true})).toBeVisible({timeout:60000});await clickByText(page,'速度');await clickByText(page,'速度'); // x3 加速（軟體渲染低幀率）
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.kingdom!==undefined;},{timeout:120000}).toBe(true);
 await expect.poll(async()=>{const v=await readSave(page);return (v.battle.kingdom?.minisSpawned??0)>0&&v.battle.time>0;},{timeout:30000}).toBe(true); // 不再 0/10、計時 0:00 卡死
 await page.screenshot({path:SHOTS+'elf-kingdom.png'});
 const goldBefore=(await readSave(page)).profile.gold;
 // 加速：王國已生 9 隻，場上只留 1 隻 hp:1 小怪；殺掉即出大 BOSS。
 await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.battle.kingdom={minisSpawned:10,minisKilled:9,bigSpawned:false};v.battle.enemies=[{x:440,y:300,hp:1,maxHp:210,type:0,elfColor:0,kingdomMini:true,cd:0}];localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();});
 await page.waitForTimeout(500);
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.enemies.some((e:any)=>e.kingdomBoss);},{timeout:30000}).toBe(true);
 await page.screenshot({path:SHOTS+'elf-kingdom-boss.png'});
 await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.battle.enemies=v.battle.enemies.map((e:any)=>e.kingdomBoss?{...e,hp:1}:e);localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();}); // 王血×20 後 e2e 種子壓血驗返回流程
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.kingdom===undefined&&v.profile.run?.phase==='active';},{timeout:120000}).toBe(true);
 const after=await readSave(page);
 // 時間凍結在進王國前（400 秒附近），王國獎勵已發放。
 expect(after.battle.time).toBeGreaterThanOrEqual(400);expect(after.battle.time).toBeLessThan(410);
 expect(after.profile.gold-goldBefore).toBeGreaterThanOrEqual(100);
 // wardrobe.outfits 是物件陣列（{id,name,...}），不是字串陣列。
 expect((after.profile.wardrobe?.outfits??[]).some((o:any)=>o.id==='elf-collection')).toBe(true);
 expect(after.profile.achievements?.titles??[]).toContain('精靈獵手');
 await page.screenshot({path:SHOTS+'elf-return.png'});
 expect(errors).toEqual([]);
});

test('elf kingdom: death inside returns to town with settlement',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await seedProfile(page,{character:{level:20,xp:0},gold:0});
 await seedRun(page,{...RUN,id:'e2e-timed-9'},{region:0,difficulty:'normal',affix:null,time:400,spawn:10,riots:3,nextRiotAt:9999,miniBosses:2,elf:{planned:true,spawnAt:300,state:'active',countdown:30},enemies:[{x:440,y:300,hp:15,maxHp:15,type:0,elf:true,cd:0}]});
 await expect(page.getByRole('button',{name:'速度',exact:true})).toBeVisible({timeout:60000});await clickByText(page,'速度');await clickByText(page,'速度'); // x3 加速（軟體渲染低幀率）
 await expect.poll(async()=>{const v=await readSave(page);return v.battle.kingdom!==undefined;},{timeout:120000}).toBe(true);
 await expect.poll(async()=>{const v=await readSave(page);return (v.battle.kingdom?.minisSpawned??0)>0&&v.battle.time>0;},{timeout:30000}).toBe(true); // 不再 0/10、計時 0:00 卡死
 // 進王國後把玩家血量改成 1、放 3 隻遠程小怪在身邊：射手在 170px 內直接打玩家 2 點，
 // 第一步就致死；不用接觸傷害——玩家自動遊走（100px/s）比小怪追擊（45px/s）快，貼身打不到。
 await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile.run.hp=1;const ring=[[415,300],[385,300],[400,285]];v.battle.enemies=ring.map(([x,y],i)=>({x,y,hp:100,maxHp:210,type:3,elfColor:i%6,kingdomMini:true,cd:0}));localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();});
 await page.waitForTimeout(500);
 await expect.poll(async()=>{const v=await readSave(page);return v.profile.run?.phase==='finished'&&v.profile.run?.outcome==='dead';},{timeout:30000}).toBe(true);
 await clickByText(page,'結算');
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible({timeout:10000});
 expect(errors).toEqual([]);
});
