// 六職業武器區別（2026-12-12 使用者定版）：
// 劍士長劍、法師法杖、遊俠弓、守護者盾錘、召喚師魔導書、暗影者匕首，
// 初心者通用短劍。武器掉落依當前職業；普攻方式/範圍/攻速/特效依武器區別，
// DPS 大致平衡（遠程以射程換傷害、匕首以連擊換單擊、盾錘以攻速換擊退）。
// 舊武器無 weaponKind：以當前職業武器型態相容，不遺失不失效。
export type WeaponKind='shortsword'|'longsword'|'staff'|'bow'|'shieldhammer'|'grimoire'|'dagger';
export interface WeaponStyle{kind:WeaponKind;name:string;icon:string;range:number;cdMul:number;dmgMul:number;hits:number;mode:'arc'|'projectile'|'arrow'|'slam'|'bolt'|'combo';critBonus:number;knockMul:number;chain:number;desc:string}
export const WEAPON_STYLES:Record<WeaponKind,WeaponStyle>={
 shortsword:{kind:'shortsword',name:'短劍',icon:'🗡️',range:85,cdMul:1,dmgMul:1,hits:1,mode:'arc',critBonus:0,knockMul:1,chain:0,desc:'近戰揮砍，範圍內全中'},
 longsword:{kind:'longsword',name:'長劍',icon:'⚔️',range:100,cdMul:1.05,dmgMul:1.12,hits:1,mode:'arc',critBonus:0,knockMul:1.1,chain:0,desc:'大弧揮砍，範圍與傷害較高'},
 staff:{kind:'staff',name:'法杖',icon:'🪄',range:235,cdMul:1.15,dmgMul:1.08,hits:1,mode:'projectile',critBonus:0,knockMul:.6,chain:0,desc:'魔法投射，遠程單體'},
 bow:{kind:'bow',name:'弓',icon:'🏹',range:265,cdMul:.9,dmgMul:.95,hits:1,mode:'arrow',critBonus:.05,knockMul:.5,chain:0,desc:'箭矢遠射，射程最遠、暴擊較高'},
 shieldhammer:{kind:'shieldhammer',name:'盾錘',icon:'🛡️',range:82,cdMul:1.2,dmgMul:1.18,hits:1,mode:'slam',critBonus:0,knockMul:2.2,chain:0,desc:'盾擊震退，攻速慢、擊退強'},
 grimoire:{kind:'grimoire',name:'魔導書',icon:'📖',range:215,cdMul:1,dmgMul:.92,hits:1,mode:'bolt',critBonus:0,knockMul:.6,chain:1,desc:'召喚彈，命中連鎖 1 名敵人'},
 dagger:{kind:'dagger',name:'匕首',icon:'🔪',range:78,cdMul:.72,dmgMul:.4,hits:2,mode:'combo',critBonus:.08,knockMul:.7,chain:0,desc:'雙段連擊，攻速快、暴擊較高'},
};
export const JOB_WEAPON:Record<string,WeaponKind>={novice:'shortsword',sword:'longsword',mage:'staff',ranger:'bow',guardian:'shieldhammer',summoner:'grimoire',shadow:'dagger'};
export const weaponKindForJob=(job?:string):WeaponKind=>JOB_WEAPON[job??'novice']??'shortsword';
export const weaponStyle=(kind?:string,job?:string):WeaponStyle=>WEAPON_STYLES[(kind as WeaponKind)]??WEAPON_STYLES[weaponKindForJob(job)];
