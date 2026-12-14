# 品質驗證紀錄

## a3cd6d8 基線，2026-12-14 UTC

前次隔離環境 npm test 通過 Vitest 428 項、Node 14 項，npm run build 成功。1,221 張遊戲圖片可解碼，動畫引用 428 個路徑存在。第一關普通難度以引擎加速通關，擊殺 3,174，結算 610 金幣。另兩場死亡結算成功。全程即時遊玩仍待驗證。

更正前次缺檔判斷。Three.js r160 在 public/vendor/three.module.js，Vite 建置警告不足以判定載入失敗。

## COL-01

檢查六份文件、相對連結、任務 ID、單一負責者及既有美術規範保留情形。遊戲程式未變更。

## F01-01，2026-12-14 UTC，基線 e30f0a6

- npm test 通過 81 檔 428 項 Vitest、14 項 Node 測試。預覽路徑正式建置成功，仍有 Three.js 動態路徑及大型檔案警告。
- Chromium 手機視窗 390×844，隔離新帳號。正式建置使用 /endless-rebirth/preview/，Three.js HTTP 成功、world3d 就緒且畫布可見。創角、進入翠語森林普通、載入 901 秒首領剩 1 HP 的測試情境、遊戲擊殺、結算、點擊回城、重載均通過。通關次數維持 1，結算 ID 及金幣一致，無頁面例外。僅針對此流程，不代表全套 E2E、全程即時遊玩或實機 FPS 達標。
- 重現方式（rebuild/，已安裝依賴與 Playwright Chromium）。開發版執行 npm run e2e -- forest-return。正式版可用以下兩個終端，雲端此次另以外部設定指定系統 Chromium 與預覽子路徑。

```sh
npm run build && npm exec -- vite preview --host 127.0.0.1 --port 4173 --strictPort
# 另開終端
npm run e2e -- --config=playwright.dist.config.ts forest-return
```

開發版同一案例亦通過。Vite 啟動掃描獨立 public/town3d.html 時回報無法解析 three，該頁以 importmap 指向本機 vendor。未驗證此獨立頁，主遊戲兩種建置皆成功載入。
