#!/usr/bin/env python3
"""髮型圖層切圖：綠幕去背、去耳皮膚色、逐方向量測對齊光頭（寬38-48/頂y84，髮際線在眉上眼睛露出，192x288畫布）。用法見 slice_hair()。"""
import numpy as np, os, sys
from PIL import Image
from scipy import ndimage
def slice_hair(src,out,contact_path):
 dirs=['s','se','e','ne','n','nw','w','sw']
 target={'s':44,'se':42,'e':37,'ne':42,'n':47,'nw':42,'w':37,'sw':42}
 tops={'s':77,'se':79,'e':79,'ne':82,'n':83,'nw':82,'w':79,'sw':79}
 im=Image.open(src).convert('RGB'); arr=np.array(im).astype(int)
 r,g,b=arr[:,:,0],arr[:,:,1],arr[:,:,2]
 dom=g-np.maximum(r,b)
 alpha=np.clip(255-np.maximum(0,dom-40)*4,0,255).astype(np.uint8)
 rgba=np.dstack([r,np.minimum(g,np.maximum(r,b)),b,alpha]).astype(np.uint8)
 skin=(r>185)&(g>120)&(b>95)&((r-b)<105)&(alpha>30)
 rgba[skin,3]=0
 lab,_=ndimage.label(rgba[:,:,3]>30)
 comps=[]
 for i,sl in enumerate(ndimage.find_objects(lab),1):
  if int((lab[sl]==i).sum())>1500: comps.append(((sl[1].start+sl[1].stop)/2,i,sl))
 comps.sort(key=lambda c:c[0]); assert len(comps)==8, len(comps)
 os.makedirs(out,exist_ok=True)
 contact=Image.new('RGBA',(192*8,288),(0,255,0,255))
 for (cx,i,sl),d in zip(comps,dirs):
  sub=rgba[sl].copy(); sub[lab[sl]!=i]=0
  l2,_=ndimage.label(sub[:,:,3]>30)
  if l2.max()>1:
   sizes=[(l2==k).sum() for k in range(1,l2.max()+1)]
   sub[l2!=int(np.argmax(sizes))+1]=0
  fig=Image.fromarray(sub); fig=fig.crop(fig.getchannel('A').getbbox())
  sc=target[d]/fig.width
  fig=fig.resize((target[d],round(fig.height*sc)),Image.LANCZOS)
  canvas=Image.new('RGBA',(192,288),(0,0,0,0))
  canvas.alpha_composite(fig,(96-fig.width//2,tops[d]))
  canvas.save(f'{out}/{d}.png',optimize=True)
  bald=Image.open(f'public/assets/characters/bald/male/{d}.png').convert('RGBA')
  comp=Image.new('RGBA',(192,288),(0,255,0,255)); comp.alpha_composite(bald); comp.alpha_composite(canvas)
  contact.alpha_composite(comp,(dirs.index(d)*192,0))
  print(out,d,fig.size)
 contact.save(contact_path)
base='/home/hatch/workspace/goals/2-5d/hidden_files/'
slice_hair(base+'art-from-gpt-2026-12-11/hair-male-02-8dir-gpt.png','public/assets/characters/hair/male-01',base+'overnight-2026-12-12/hair-male-01-overlay.png')
slice_hair(base+'art-from-gpt-2026-12-11/hair-male-02-spiky-8dir-gpt.png','public/assets/characters/hair/male-02',base+'overnight-2026-12-12/hair-male-02-overlay.png')
