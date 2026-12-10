# 美術標準（Art Standard）

- 風格：日韓精緻手繪動漫，Tree of Savior 式，約 3.5–4 頭身，45 度斜俯視，柔和光影，精緻服裝細節；統一人物比例、地圖透視、色彩及材質。
- 禁止：像素風與精緻手繪風混用；不同職業用不一致的人體比例；簡單幾何圖形冒充正式角色；立繪冒充遊戲角色；整張角色圖片冒充紙娃娃。
- 素材格式：PNG RGBA、透明背景，不含棋盤格、文字標記、多餘底盤；獨立關節部件建議 256×256；組裝方向對照建議 512×768；`manifest.json` 採 schema:1。
- 現況（第三片正式美術，2026-12-11）：男角 BODY-M01＋NOVICE-001 Idle 4 幀×8 方向＝32 幀＋Walk 8 幀×8 方向＝64 幀，女角 BODY-F01＋NOVICE-001（女性版型，同色系）Idle 4 幀×8 方向＝32 幀，384 張 PNG（三層分層）；`manifest.json` 有 24 個 clip，`validate()` 算出缺 104 張。找不到 clip 時不再直接 fallback 色塊圓圈：`selectClip()` 先找精確動作，缺了改用同方向 walk（移動中）或 idle（靜止），僅 death 無替代仍回 Q 版；戰鬥中自動模式玩家移動／攻擊／施法皆顯示正式美術（walk 兜底），女角 Walk 與 Run／Sit／Attack／Cast／Hit／Death 目前皆無 clip。
