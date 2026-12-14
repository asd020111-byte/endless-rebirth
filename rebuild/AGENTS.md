# 《星界冒險錄》統一協作開發架構 V1.0

所有代理、手動與自動化作業只在 v1-rebuild 的 rebuild/ 工作。禁止修改 main、強推、覆蓋他人進度或額外購買點數。根目錄 index.html 是 V0.14。保留所有原存檔與備份，測試用隔離瀏覽器，遷移遵循 SAVE_MIGRATION.md。

## 分工與交接

- GPT 規劃、分派唯一負責者、管理美術與品質。使用者最終驗收。
- DOT 維護排程、追蹤狀態及中斷恢復，不與 Codex 同時修改核心，管理作業限文件。
- Codex 開發、整合素材、除錯、測試。完成每項工作後更新紀錄並提交。
- 角色是責任分工。指派不代表代理已啟動。所有寫入者共用一把租約，唯讀檢查可並行。

## 每次工作

1. 先核對遠端 v1-rebuild SHA、工作區與近期 git log。讀取 [交接](HANDOFF.md)、[佇列](TASK_QUEUE.md)、[進度](PROGRESS.md)、[驗證](QA_REPORT.md)、CHANGELOG.md、TEST_REPORT.md 和 [美術標準](ART_STANDARD.md)。DEVELOPMENT_STATE.json 為歷史快照。對照程式與測試確認未重複開發。
2. 依 [租約規則](DEVELOPMENT_LOCK.md) 取得 30 分鐘租約並驗證遠端。有人持有就停止寫入。只處理自己名下單一任務，先確認 ID、範圍與驗收條件。改派由 GPT 指定並由 DOT 記錄原負責者的交接點，禁止雙重認領。
3. 優先完成第一關從創角至回城重載。保留 60／90／120 FPS 選項與目標，區分設定值與實測。Node 22+，於 rebuild/ 執行 npm install --no-package-lock、npm test、npm run build，按改動加跑相關 Playwright 測試。純文件變更檢查連結、任務一致性及 git diff --check。
4. 完成或預計中斷前同步更新佇列、進度、交接與 QA。連同釋放租約以單一子提交普通推送，核對遠端 SHA。接續下一個已分派的優先任務，無需重複確認。租約失效或遠端變動即停止發布，保留本地檢查點，重讀最新紀錄再取租約，禁止合併舊鎖。
