import {describe,it,expect} from 'vitest';
import {migrateLegacy,previewMigration} from './save';
describe('legacy migration',()=>{
 it('preserves unknown fields and separates skill level',()=>{const old={gold:50,gear:2,level:8,xp:3,petBook:{0:{xp:4}}};const s=migrateLegacy(JSON.stringify(old));expect(s.legacy).toEqual(old);expect(s.character).toEqual({level:8,xp:3});expect(s.skill).toEqual({level:1,xp:0});});
 it('rejects invalid data',()=>{expect(()=>migrateLegacy('{"gold":-1,"gear":0}')).toThrow();expect(()=>migrateLegacy('null')).toThrow();});
 it('returns null when absent',()=>expect(previewMigration({getItem:()=>null})).toBeNull());
});
