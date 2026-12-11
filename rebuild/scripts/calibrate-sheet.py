#!/usr/bin/env python3
"""GPT sprite sheet 校正切圖（固定流程，每張新圖到貨都走這支）。

GPT 每張 sheet 人物大小未校正一致，禁止直接切了就用：
1. 連通區塊切出每幀（寬步幀跨格不穿幫），綠幕去背 despill。
2. 整張 sheet 統一縮放：以最高幀（站立幀）內容高正規化到 136px
   （與 idle 素體同高），不逐幀拉伸——腳掌前伸/抬腳幀不因 bbox 較短被放大，
   頭身比例不跳動；自然起伏只保留原圖小幅變化。
3. 頭頂對齊 y=91、水平中心對齊 x=96、畫布 192x288，腳底基線 y=227。
用法: calibrate-sheet.py <sheet.png> <out_dir> [mirror_dir]
輸出量測表（每幀來源 bbox 高、縮放、校正後頭頂/腳底）。
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage

TARGET_H, HEAD_Y, CENTER_X, CANVAS = 136, 91, 96, (192, 288)

def slice_sheet(path):
    src = Image.open(path).convert('RGB')
    arr = np.array(src).astype(int)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    dom = g - np.maximum(r, b)
    alpha = np.clip(255 - np.maximum(0, dom - 40) * 4, 0, 255).astype(np.uint8)
    rgba = np.dstack([r, np.minimum(g, np.maximum(r, b)), b, alpha]).astype(np.uint8)
    lab, _ = ndimage.label(alpha > 30)
    comps = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        if int((lab[sl] == i).sum()) > 2000:
            comps.append(((sl[1].start + sl[1].stop) / 2, i, sl))
    comps.sort(key=lambda c: c[0])
    figs = []
    for _, i, sl in comps:
        sub = rgba[sl].copy(); sub[lab[sl] != i] = 0
        figs.append(Image.fromarray(sub))
    return figs

def calibrate(path, out_dir, mirror_dir=None):
    figs = slice_sheet(path)
    assert len(figs) == 8, f'expected 8 frames, got {len(figs)}'
    heights = [f.height for f in figs]
    scale = TARGET_H / max(heights)  # 統一縮放，站立幀=136
    print(f'{os.path.basename(path)}: source heights min={min(heights)} max={max(heights)} scale={scale:.4f}')
    for idx, fig in enumerate(figs):
        img = fig.resize((round(fig.width * scale), round(fig.height * scale)), Image.LANCZOS)
        for d, im in [(out_dir, img)] + ([(mirror_dir, img.transpose(Image.FLIP_LEFT_RIGHT))] if mirror_dir else []):
            canvas = Image.new('RGBA', CANVAS, (0, 0, 0, 0))
            canvas.alpha_composite(im, (CENTER_X - im.width // 2, HEAD_Y))
            os.makedirs(d, exist_ok=True)
            canvas.save(os.path.join(d, f'{idx:02d}.png'), optimize=True)
            bb = canvas.getchannel('A').getbbox()
            print(f'  frame {idx}: src_h={fig.height} -> head_y={bb[1]} foot_y={bb[3]} h={bb[3]-bb[1]} w={bb[2]-bb[0]}')

if __name__ == '__main__':
    calibrate(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
