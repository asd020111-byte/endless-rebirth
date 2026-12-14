import {expect, test} from '@playwright/test';

test.use({storageState:{cookies:[],origins:[]}, viewport:{width:390,height:844},isMobile:true,hasTouch:true});

test('翠語森林普通：首領瀕死到回城，重載不重複結算', async ({page,baseURL})=>{
  test.setTimeout(150000);
  const errors:string[]=[];
  page.on('pageerror', e=>errors.push(e.message));
  const moduleResponse=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/vendor/three.module.js'));
  await page.goto(baseURL ?? 'http://127.0.0.1:4173/');
  expect((await moduleResponse).ok()).toBeTruthy();
  await page.getByLabel('帳號').fill('forestqa');
  const password=crypto.randomUUID().slice(0,12);
  await page.getByLabel('密碼',{exact:true}).fill(password);
  await page.getByLabel('確認密碼').fill(password);
  await page.getByRole('button',{name:/註冊並開始冒險/}).tap();
  await page.getByLabel('角色名字').fill('森林旅人');
  await page.getByRole('button',{name:'建立角色'}).tap();
  const town=page.locator('#town-status');
  await expect(town).toContainText('森林旅人',{timeout:30000});
  await page.getByRole('button',{name:/副本/}).first().tap();
  await page.locator('.expedition-card').filter({hasText:'翠語森林'}).tap();
  await page.locator('.expedition-go').tap();
  await expect(page.locator('.skill-chip').first()).toBeVisible({timeout:30000});
  await expect(page.locator('body')).toHaveAttribute('data-world3d','ready');
  await expect(page.locator('#world3d')).toBeVisible();

  // 僅縮短前段戰鬥。由遊戲自行擊殺、倒數、結算並保存。
  const key='endless-rebirth-v1';
  const runId=await page.evaluate(key=>{
    const save=JSON.parse(localStorage.getItem(key)!);
    const run=save.profile.run;
    if(run.dungeon!=='forest'||run.difficulty!=='normal')throw Error('副本不符');
    Object.assign(save.battle,{
      time:901,spawn:30,miniBosses:4,bigBossSpawned:true,
      enemies:[{...save.battle.player,hp:1,maxHp:525,boss:true,bigBoss:true,phase:2,cd:10}]
    });
    localStorage.setItem(key,JSON.stringify(save));
    return run.id;
  },key);
  await page.reload();
  const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).profile,key);
  await expect.poll(async()=>(await read()).run?.outcome,{timeout:60000}).toBe('clear');
  await page.locator('.settlement-return').tap();
  await expect(town).toBeVisible({timeout:30000});
  const after=await read();
  expect(after.records.clears['forest:normal']).toBe(1);
  expect(after.settled).toContain(runId);
  await page.reload();
  await expect(town).toContainText('森林旅人',{timeout:30000});
  const restored=await read();
  expect(restored.records.clears['forest:normal']).toBe(1);
  expect(restored.settled).toEqual(after.settled);
  expect(restored.gold).toBe(after.gold);
  expect(errors).toEqual([]);
});
