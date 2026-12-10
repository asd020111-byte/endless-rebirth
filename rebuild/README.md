# 星界冒險錄 Endless Rebirth — v1-rebuild

- 基線：`v1-rebuild`，HEAD `7d517d6`（2026-12-09），TypeScript + Vite + Phaser 3.90.0，版本 `1.0.0-alpha.9.9.0`，狀態 Alpha 9.9。
- 公開站目前仍是 main V0.14（根目錄 `index.html` 單檔）；`rebuild/` 是平行重建，尚未發布到 GitHub Pages，也沒有發布流程。
- 開發方式：Node.js 22+，`npm install`、`npm test`、`npm run build`、`npm run dev`。寫入前必須先讀 `DEVELOPMENT_LOCK.md`／`DEVELOPMENT_LOCK.json`、取得 30 分鐘租約。
- Stage 0 實測（2026-12-11）：`npm test` 98 個全過、`npm run build` 通過、CI run 48308345603 成功、e2e 9/9、舊存檔匯入實測通過（見 TEST_REPORT.md、SAVE_MIGRATION.md）。
- 已實作：存檔 `schema:1` 與備份、等級三系統分離、雙貨幣、初心者、六維、§23 戰鬥 UI、骨架／紙娃娃架構、45 個測試檔、CI。
- 階段 A（2026-12-11）：角色創建（名字／性別／髮型／髮色／臉型／膚色）＋多角色上限 3 個；裝備 11 欄（舊飾品自動對應項鍊）；背包分類／排序／篩選／比較／鎖定／二次確認／容量 60；六維全接入戰鬥公式（AGI 攻速移速、DEX 暴擊、LUK 暴傷掉落、INT 技能傷害冷卻）；天賦基石四項真正特殊效果；衣櫃基本版（儲存／試穿／穿上／恢復新手裝）。舊存檔缺欄位以預設值補齊，不丟失資料。
- 未完成：美術 0/128 張、月卡／造型內購、真多人連線（見 KNOWN_ISSUES.md、DEVELOPMENT_ROADMAP.md）。
- 階段 B（2026-12-11）：副本 5 個、難度三階（普通／困難／深淵，通關前一階解鎖）、詞綴三種、怪物 7 種＋精英怪、技能池 20 個、BOSS 多階段＋掉落展示、隊友隨副本等級成長。詳見 CHANGELOG.md。
