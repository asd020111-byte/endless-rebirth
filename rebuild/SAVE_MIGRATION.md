# 存檔遷移說明（Save Migration）

- 適用基線：`v1-rebuild`，HEAD `7d517d6`，V0.17 Stage 1。
- 最高優先級：版本更新不得讓舊存檔失效；不得用清除 LocalStorage 解決相容問題；遷移失敗時不得覆蓋原始存檔。

## 存檔鍵與格式

| 存檔 | LocalStorage key | 格式 |
|---|---|---|
| 舊版 V0.14 | `er01` | 無版本號的 JSON（`meta`：gold、gear、level、xp、skills、裝備、天賦、寵物等） |
| 重建版 V1 | `endless-rebirth-v1` | `SaveV1 { schema: 1, gold, legacy, character, skill }`；另有 `…-backup`（寫入前備份）、`…-before-import`（匯入前備份） |

## 遷移流程

1. `previewMigration()` / `previewImport()` 只讀不寫，先預覽。
2. `migrateLegacy()` 把舊 `gold` / `gear` 轉成新格式，原始舊存檔整份保留在新存檔的 `profile.legacy`。
3. `importSave()` 只有在預覽成功後才寫入，寫入前把現有 V1 存檔存到 `…-before-import`；可用 `restoreBeforeImport()` 還原。
4. `persist()` 寫入前把舊快照存到 `…-backup`，並做過期／倒退保護（lastSeen 倒退、已結算、已移植／已領離線被抹除的快照會被拒絕）。
5. 雙分頁用 Web Locks 拿 `endless-rebirth-v1` 鎖，拿不到就顯示「另一分頁正在遊玩」。

## 已確認的遷移決策（2026-12-11，使用者決定）

1. **舊技能捨棄，不折算**：V0.14 的 `meta.skills`（副本技能曾被寫回永久存檔，例如火焰 3／旋風 1／雷電 2）在遷移時一律捨棄，永久技能重設為 Lv.1 / 0 XP。原始舊存檔仍整份保留在 `profile.legacy`，可追溯。
2. **等級門檻拆分**：副本等級用 `level*5`（每局重來、升得快），永久角色等級與永久技能等級用 `level*10`（不重製、養得慢）。參照 RO 倖存者「本局重來、永久保留」的邏輯，只參考邏輯，不複製其素材。
3. **舊任務與小隊不遷移**：舊存檔的 `quests`、`party` 只留在 `profile.legacy` 原始物件內，不對照成新的 `questBook`／`party`。匯入後任務要重接、小隊要重設。

## 不合規 level/xp 的處理（V0.17 Stage 1 改為明確拒絕）

- `level` 必須是安全整數且 ≥1，否則丟 `Error('Invalid legacy level')`。
- `xp` 必須是有限數字且 ≥0，否則丟 `Error('Invalid legacy xp')`。
- 缺失也視為不合規，同樣拒絕，不再靜默預設為 Lv.1 / 0 XP。理由：V0.14 的 `fresh()` 一定會寫出 `level` 與 `xp`，真實玩家匯出檔應同時含有這兩個欄位。
- 拒絕時原始 `er01` 存檔不受影響（預覽只讀不寫），也可用 `…-before-import` 還原。
- 復原方式：從線上 V0.14 站點重新匯出一次再匯入；若仍被拒絕，把錯誤訊息與欄位名稱回報，不要手動改存檔 JSON。
- `xp` 不設上限：xp ≥ 當級門檻時照實保留，下一次 `gainPermanent()` 會一次升多級。

## Stage 0 實測數字（2026-12-11，實際跑過）

測試存檔（按 V0.14 `fresh()`／`save()`／`migrate()` 實際欄位組裝）：金幣 487、武器強化 gear 3、Lv.12／xp 7、劍士、`meta.skills` 火焰 3／旋風 1／雷電 2、天賦點 4、3 件裝備（穿 2 件）、公會經驗 35、覺醒試煉劍士 50/50 已解鎖狂戰士、精煉粉末 12、寵物 2 隻、stamp 為 2 小時前。限制：按程式碼形狀組裝，非玩家實際匯出的檔案；建議使用者用自己的 V0.14 存檔再跑一次最終確認。

- 匯入後永久金幣 **967** = 487 + 離線收益 480（2 小時 × (1+gear 3)）。
- 角色 Lv.12／xp 7、職業 sword、3 件裝備、天賦點 4 與天賦、寵物、公會經驗 35、覺醒、粉末 12 全部保留。
- 完整副本循環：進副本從 Lv.1 開始；獎勵 25 xp／12 副本金幣／8 技能 xp 後副本 Lv.2，永久等級不動；開寶箱扣 5 副本金幣；通關結算後角色 Lv.12／xp 32、技能 Lv.1／xp 8、永久金幣 **977**（僅 +10 通關獎勵，剩下的 7 枚副本金幣沒有流入永久金幣）；重整後全部保留。
- 錯誤匯入（非 JSON、負金幣、缺 gear、帶進行中副本的 V1 快照）全部丟錯，事後仍讀到原本的好存檔；`restoreBeforeImport()` 可還原。

## 限時副本＋小精靈彩蛋新增欄位（2026-12-11，全部可選＋預設值）

- `Battle`：`chests: Point[]`（地上寶箱，預設空陣列）、`miniBosses: number`（已生成小 BOSS 時間點，預設 0）、`bigBossSpawned: boolean`（預設 false）、`settleAt: number`（大 BOSS 死亡時間，結算窗口 5 秒）、`elf: ElfState`（`{planned, spawnAt, state: waiting|active|escaped|killed|done, countdown, escapeAt?}`，未擲骰時於首次 `step()` 惰性擲 5%）、`portal: Point`、`kingdom: KingdomState`（`{minisSpawned, minisKilled, bigSpawned}`）、`kingdomReturn: {time, battle}`（進王國前凍結的原副本快照）。
- `Enemy`：`elf`／`elfColor`（0–5）／`kingdomMini`／`kingdomBoss`／`bigBoss`／`fleeUntil`（受擊逃跑加速截止時間）。
- `AchievementState`／`ProgressStats`：`elfKingdomClears`（預設 0；舊存檔缺此欄視為 0，不回填）。
- `supplies.materials`：新增材料「精靈粉末」（王國獎勵 ×3，強化／洗鍊材料；`validSupplies` 已放行）。
- 舊欄位相容：`Battle.goal`／`bossWave`／`chest`／`timeLimit` 保留為 deprecated 可選欄位，舊存檔讀入不報錯、新程式不再寫入；`persistence.check()` 驗證上述新欄位（型別／範圍／陣列長度上限）。

## 未完成

- 完整副本通關（30 殺）未在瀏覽器內從頭打到結算；結算邏輯已用 domain API 實測通過。
- 測試用存檔非玩家真實匯出檔（見上）。
