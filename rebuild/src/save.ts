export interface LegacySave { gold: number; gear: number; [key: string]: unknown }
export interface SaveV1 { schema: 1; gold: number; legacy: LegacySave; character: { level: number; xp: number }; skill: { level: number; xp: number } }
export function migrateLegacy(raw: string): SaveV1 {
 const s = JSON.parse(raw) as LegacySave;
 if (!s || typeof s !== 'object' || !Number.isFinite(s.gold) || s.gold < 0 || !Number.isFinite(s.gear) || s.gear < 0) throw new Error('Invalid legacy save');
 // V0.17 Stage 1：不合規（含缺失、錯型別、超出範圍）的 level/xp 不再靜默預設
 // 為 Lv.1 / 0 XP，改為明確拒絕。原始 er01 存檔不受影響（previewMigration 只讀不寫；
 // importSave 只有在 previewImport 成功後才寫入，且寫入前會備份到 …-before-import）。
 if (typeof s.level !== 'number' || !Number.isSafeInteger(s.level) || s.level < 1) throw new Error('Invalid legacy level');
 if (typeof s.xp !== 'number' || !Number.isFinite(s.xp) || s.xp < 0) throw new Error('Invalid legacy xp');
 const level = s.level;
 const xp = s.xp;
 return {schema:1,gold:s.gold,legacy:s,character:{level,xp},skill:{level:1,xp:0}};
}
export const LEGACY_KEY = 'er01';
export const REBUILD_KEY = 'endless-rebirth-v1';
export function previewMigration(storage: Pick<Storage,'getItem'>): SaveV1 | null {
 const raw = storage.getItem(LEGACY_KEY);
 return raw === null ? null : migrateLegacy(raw);
}
