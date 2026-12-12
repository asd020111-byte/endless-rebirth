import {test,expect} from '@playwright/test';
test.setTimeout(240000);
test.use({storageState:{cookies:[],origins:[]}});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/tutorial-balance-2026-12-12/';
test('register, create, settings logout, login errors and success',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await expect(page.locator('#account-gate')).toBeVisible();
 await page.screenshot({path:SHOTS+'qa-account-portrait.png'});
 await page.setViewportSize({width:844,height:390});await page.waitForTimeout(400);
 await page.screenshot({path:SHOTS+'qa-account-landscape.png'});
 await page.setViewportSize({width:1280,height:800});await page.waitForTimeout(400);
 await page.screenshot({path:SHOTS+'qa-account-pc.png'});
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);
 // 錯誤提示：密碼不一致
 await page.getByLabel('帳號').fill('hero01');
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret2');
 await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 await expect(page.locator('.account-error')).toContainText('不一致');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 // 註冊後進創角
 await page.getByLabel('角色名字').fill('帳號驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await page.waitForTimeout(5000);
 await expect(page.locator('#town-status')).toContainText('帳號驗收');
 // 主城設定可見可點、置中面板、登出
 await page.getByRole('button',{name:'設定',exact:true}).click();
 await expect(page.locator('#town')).toContainText('設定');
 await expect(page.getByRole('button',{name:'設定遊戲分頁'})).toBeVisible({timeout:15000});
 await page.getByRole('button',{name:'設定遊戲分頁'}).click();
 await expect(page.locator('#town')).toContainText('目前帳號：hero01');
 await page.screenshot({path:SHOTS+'qa-town-settings.png'});
 await page.getByRole('button',{name:'登出帳號'}).click();
 await expect(page.locator('#account-gate')).toBeVisible({timeout:15000});
 // 登入錯誤密碼提示
 await page.getByLabel('帳號').fill('hero01');
 await page.getByLabel('密碼',{exact:true}).fill('wrong-pass');
 await page.getByRole('button',{name:/登入並進入星界/}).click();
 await expect(page.locator('.account-error')).toContainText('密碼錯誤');
 // 正確登入回主城，角色保留
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByRole('button',{name:/登入並進入星界/}).click();
 await page.waitForTimeout(3500);
 await expect(page.locator('#town-status')).toContainText('帳號驗收');
 // 角色頁：名冊列在頂部（含新增角色），裝備區只有紙娃娃槽位
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await page.waitForTimeout(600);
 await expect(page.locator('.roster-row')).toContainText('新增角色');
 await expect(page.locator('.paper-doll')).not.toContainText('新增角色');
 await expect(page.locator('#town')).toContainText('職業：初心者');
 await expect(page.locator('#town')).not.toContainText('旋轉角色');
 await page.locator('.doll-slot').first().click();
 await expect(page.locator('.equip-detail')).toContainText('武器');
 await page.screenshot({path:SHOTS+'qa-character-equipment.png'});
 expect(errors).toEqual([]);
});
