export interface LegacySave { gold: number; gear: number; [key: string]: unknown }
export interface SaveV1 { schema: 1; gold: number; legacy: LegacySave; character: { level: number; xp: number }; skill: { level: number; xp: number } }
export function migrateLegacy(raw: string): SaveV1 {
 const s = JSON.parse(raw) as LegacySave;
 if (!s || typeof s !== 'object' || !Number.isFinite(s.gold) || s.gold < 0 || !Number.isFinite(s.gear) || s.gear < 0) throw new Error('Invalid legacy save');
 const level = typeof s.level === 'number' && Number.isSafeInteger(s.level) && s.level >= 1 ? s.level : 1;
 const xp = typeof s.xp === 'number' && Number.isFinite(s.xp) && s.xp >= 0 ? s.xp : 0;
 return {schema:1,gold:s.gold,legacy:s,character:{level,xp},skill:{level:1,xp:0}};
}
export const LEGACY_KEY = 'er01';
export const REBUILD_KEY = 'endless-rebirth-v1';
export function previewMigration(storage: Pick<Storage,'getItem'>): SaveV1 | null {
 const raw = storage.getItem(LEGACY_KEY);
 return raw === null ? null : migrateLegacy(raw);
}
