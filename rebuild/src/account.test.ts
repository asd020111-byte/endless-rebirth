import {describe,expect,it} from 'vitest';
import {accountSaveKey,clearSession,hasLegacySave,listAccounts,loginAccount,registerAccount,rememberedAccount,setSession,validateCredentials,ACCOUNTS_KEY} from './account';
import {REBUILD_KEY} from './save';
const store=(init:Record<string,string>={})=>{const m=new Map(Object.entries(init));return{
 getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);},map:m};};
describe('local accounts',()=>{
 it('validates credentials and confirm password',()=>{
  expect(validateCredentials('a','123456')).toContain('2–16');
  expect(validateCredentials('hero','12345')).toContain('6–64');
  expect(validateCredentials('hero','123456','654321')).toContain('不一致');
  expect(validateCredentials('hero','123456','123456')).toBeNull();
 });
 it('registers with salted hash, never plaintext; first account adopts legacy save key',async()=>{
  const s=store({[REBUILD_KEY]:'{"legacy":true}'});
  expect(hasLegacySave(s)).toBe(true);
  const rec=await registerAccount(s,'hero','secret1','secret1');
  expect(rec.id).toBe('default');
  expect(accountSaveKey(rec.id)).toBe(REBUILD_KEY); // 舊存檔原地承接
  const raw=s.map.get(ACCOUNTS_KEY)!;
  expect(raw).not.toContain('secret1');
  expect(rec.hash).not.toBe('secret1');expect(rec.salt.length).toBeGreaterThan(8);
  await expect(registerAccount(s,'HERO','secret1','secret1')).rejects.toThrow('已被註冊');
 });
 it('second account gets isolated save key; login checks password',async()=>{
  const s=store();
  await registerAccount(s,'hero','secret1','secret1');
  const second=await registerAccount(s,'mage','secret2','secret2');
  expect(accountSaveKey(second.id)).toBe(REBUILD_KEY+':'+second.id);
  expect(listAccounts(s)).toHaveLength(2);
  await expect(loginAccount(s,'mage','wrong-pass')).rejects.toThrow('密碼錯誤');
  await expect(loginAccount(s,'nobody','secret2')).rejects.toThrow('找不到');
  expect((await loginAccount(s,'MAGE','secret2')).id).toBe(second.id);
 });
 it('remember-me session persists and logout clears it',async()=>{
  const s=store();
  const rec=await registerAccount(s,'hero','secret1','secret1');
  setSession(s,rec.id,false);expect(rememberedAccount(s)).toBeNull();
  setSession(s,rec.id,true);expect(rememberedAccount(s)?.name).toBe('hero');
  clearSession(s);expect(rememberedAccount(s)).toBeNull();
 });
});
