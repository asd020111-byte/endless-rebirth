# 素材清單（Asset Manifest）

- 目標架構：`assets/characters/base/{male,female}`、`skeletons/`、`animations/`、`faces/`、`hairstyles/`、`costumes/`、`equipment/{weapons,offhands,helmets,armor,gloves,boots,capes,accessories}/`、`monsters/`、`bosses/`、`effects/`、`maps/`、`tilesets/`、`items/`、`skills/`、`icons/`、`ui/`、`audio/`、`references/`、`manifest.json`、`skeleton_config.json`。
- 現況（怪物正式美術，2026-12-11）：`rebuild/public/assets/manifest.json` 有 35 個 clip（male idle 8＋walk 8＋attack s/e/w、female idle 8＋walk 8）、idle/walk 576 張 PNG 三層＋attack 18 張整身單層；核准美術 35/128 clips、210/736 幀（男角 attack 缺 n/ne/nw/se/sw、女角 attack 全缺，待 GPT 下一批）；另有 `monsters` 64 項（7 種小怪＋森王 BOSS 各 8 方向、256×256 靜態圖、腳底錨點 (128,250)，共 64 張 PNG）；`effects` 新增主城 2 張（`town-ground` 1600×1200 3.6MB、`town-map` 640×480 0.7MB，同一手繪總圖不同尺寸）；`town-character.json` 仍為 `{"schema":1,"clips":{}}`；repo 內仍無 .jpg 音訊檔。
- 匯入流程：GPT 美術 intake → 裁切＋錨點 → 審 contact sheet → 匯入；ComfyUI／GPU 生成已歸檔（`localGeneration: "archived"`，`artProduction: "GPT"`）。
