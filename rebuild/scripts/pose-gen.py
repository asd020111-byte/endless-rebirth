import math, pathlib, sys, json
from PIL import Image, ImageDraw
root=pathlib.Path(sys.argv[1])
actions={'idle':4,'walk':8,'run':8,'sit':4,'attack':6,'cast':6,'hit':4,'death':6}
dirs=['s','sw','w','nw','n','ne','e','se']
edges=[(1,2),(1,5),(2,3),(3,4),(5,6),(6,7),(1,8),(8,9),(9,10),(1,11),(11,12),(12,13),(1,0),(0,14),(14,16),(0,15),(15,17)]
colors=[(255,0,0),(255,85,0),(255,170,0),(255,255,0),(170,255,0),(85,255,0),(0,255,0),(0,255,85),(0,255,170),(0,255,255),(0,170,255),(0,85,255),(0,0,255),(85,0,255),(170,0,255),(255,0,255),(255,0,170),(255,0,85)]
for body in ['male','female']:
 for di,d in enumerate(dirs):
  angle=di*math.pi/4
  for action,count in actions.items():
   for i in range(count):
    t=i/(count-1); phase=math.sin(i*2*math.pi/count)
    stride=phase*(65 if action=='run' else 35 if action=='walk' else 0)
    w=42 if body=='male' else 36
    hip=225-75*t if action=='sit' else 225+4*phase
    swing=math.sin(math.pi*t)
    arm=100*swing if action=='attack' else 65*swing if action=='cast' else 0
    pts=[(0,hip+220,18),(0,hip+155,0),(-w,hip+145,0),(-w-12,hip+75+arm,stride+arm/2),(-w-18,hip+10+arm*1.7,stride*1.5+arm),(w,hip+145,0),(w+12,hip+75+arm,-stride+arm/2),(w+18,hip+10+arm*1.7,-stride*1.5+arm),(-25,hip,0),(-25,hip/2,-stride),(-25,0,-stride*1.5),(25,hip,0),(25,hip/2,stride),(25,0,stride*1.5),(-10,hip+230,18),(10,hip+230,18),(-22,hip+225,0),(22,hip+225,0)]
    if action=='hit': pts=[(x,y,z-30*swing*y/450) for x,y,z in pts]
    if action=='death': pts=[(x,y*math.cos(t*1.45),z+y*math.sin(t*1.45)) for x,y,z in pts]
    def project(x,y,z): return (256+x*math.cos(angle)+z*math.sin(angle),600-y*.85+(-x*math.sin(angle)+z*math.cos(angle))*.5)
    p=[project(*v) for v in pts]; visible=[True]*18
    if d in ('n','nw','ne'): 
     for j in (0,14,15): visible[j]=False
    im=Image.new('RGB',(512,768));draw=ImageDraw.Draw(im)
    for j,(a,b) in enumerate(edges):
     if visible[a] and visible[b]: draw.line([p[a],p[b]],fill=colors[j],width=8)
    for j,(x,y) in enumerate(p):
     if visible[j]: draw.ellipse((x-4,y-4,x+4,y+4),fill=colors[j])
    dest=root/'poses'/body/d/action/f'{i:02}.png';dest.parent.mkdir(parents=True,exist_ok=True);im.save(dest)
    dest.with_suffix('.json').write_text(json.dumps({'people':[{'pose_keypoints_2d':[v for j,(x,y) in enumerate(p) for v in (x,y,1 if visible[j] else 0)]}]}))
print('736 COCO-18 pose guides and keypoint sidecars generated.')
