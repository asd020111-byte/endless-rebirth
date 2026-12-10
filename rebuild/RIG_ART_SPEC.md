# 骨架與美術規格（Rig & Art Spec）

- 基礎機體：男性 BODY-M01、女性 BODY-F01，共用；初心者服裝 NOVICE-001；不得用舊版完整劍士圖片作為正式角色或缺失素材的永久回退方案。
- 八方向：south、southwest、west、northwest、north、northeast、east、southeast；男女均須支援完整八方向，不得簡化成單一正面圖或通用鏡像。
- 動作幀數（每方向）：Idle 4、Walk 8、Run 8、Sit 4、Attack 6、Cast 6、Hit 4、Death 6；每套基礎機體共 368 幀，男女合計 736 幀（實際幀數以正式素材規格文件及後續核准內容為準）。
- 紙娃娃：分層 27 層（body／face／hair／armor／gloves／boots／cape／weapon／helmet／accessory／左右上下臂／前臂／手掌／大腿／小腿／腳掌／neck／underwearTop／underwearBottom／outfitTop／outfitBottom）；骨架 17 骨；裝備掛載點、武器握持點、角色腳底基準點、八方向圖層排序。
- 現況：`rig.ts` 有 17 骨人形模板；最新 commit 把底層內衣與職業服裝分層；`render-art.ts` 找不到 clip 就回傳 false，再用色塊 fallback。
