# 測試報告（Test Report）

- Stage 0 實測（2026-12-11，HEAD `7d517d6`）：`npm install` 53 秒、38 套件、exit 0；`npm test` vitest 38 檔／84 測試＋node script 14/14，合計 98 個，0 失敗；`npm run build` 10.06 秒，exit 0，dist 1.6 MB，主 JS 1,560.59 kB（gzip 369.72 kB），唯一警告 chunk 超 500 kB；CI run 48308345603 completed／success；e2e Playwright Chromium 159，9/9 通過，27.3 秒，0 個 pageerror。
- 舊存檔實測：見 SAVE_MIGRATION.md（金幣 967、Lv.12、3 件裝備等）。
- 區分：已實測通過／已實作未實測／未完成。未做的事：未用玩家真實匯出檔實測；未在瀏覽器內打通整局副本到結算。
- Stage 1 測試結果（2026-12-11，租約 commit 後）：`npm test` vitest 38 檔／86 測試全過＋node script 14/14 全過，合計 100 個，0 失敗，exit 0；`npm run build` tsc＋vite 11.97 秒，exit 0，主 JS 1,560.76 kB（gzip 369.76 kB），chunk 超 500 kB 警告不變；臨時驗證測試 3/3 通過（舊存檔匯入金幣 967、完整副本循環、錯誤匯入還原），事後已刪除。
- Stage 1 拆分後的新數字：獎勵 25 經驗後副本等級為 Lv.3／xp 10（Stage 0 同條件下為 Lv.2／xp 15）；永久數字不變（結算後角色 Lv.12／xp 32、技能 Lv.1／xp 8、永久金幣 977）。
