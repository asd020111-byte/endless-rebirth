# 素材清單（Asset Manifest）

- 目標架構：`assets/characters/base/{male,female}`、`skeletons/`、`animations/`、`faces/`、`hairstyles/`、`costumes/`、`equipment/{weapons,offhands,helmets,armor,gloves,boots,capes,accessories}/`、`monsters/`、`bosses/`、`effects/`、`maps/`、`tilesets/`、`items/`、`skills/`、`icons/`、`ui/`、`audio/`、`references/`、`manifest.json`、`skeleton_config.json`。
- 現況：`rebuild/public/assets/manifest.json` 為 `{"schema":1,"clips":[],"monsters":{},"effects":{}}`，`town-character.json` 為 `{"schema":1,"clips":{}}`；repo 內無任何 .png／.jpg 音訊檔；核准美術 0/128。
- 匯入流程：GPT 美術 intake → 裁切＋錨點 → 審 contact sheet → 匯入；ComfyUI／GPU 生成已歸檔（`localGeneration: "archived"`，`artProduction: "GPT"`）。
