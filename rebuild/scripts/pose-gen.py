import math, pathlib, sys
from PIL import Image, ImageDraw
root=pathlib.Path(sys.argv[1])
actions={'idle':4,'walk':8,'run':8,'sit':4,'attack':6,'cast':6,'hit':4,'death':6}
dirs=['s','sw','w','nw','n','ne','e','se']
for body in ['male','female']:
 for di,d in enumerate(dirs):
  angle=di*math.pi/4
  for action,count in actions.items():
   for i in range(count):
    phase=math.sin(i*2*math.pi/count)
    stride=phase*(45 if action=='run' else 25 if action=='walk' else 0)
    width=42 if body=='male' else 36
    def project(x,y,z): return (256+x*math.cos(angle)+z*math.sin(angle), 600-y*.85+(-x*math.sin(angle)+z*math.cos(angle))*.5)
    hip=150 if action=='sit' else 225
    pts=[(0,hip+235,0),(0,hip+155,0),(-width,hip+145,0),(-width-12,hip+75,stride),( -width-18,hip+10,stride*1.5),(width,hip+145,0),(width+12,hip+75,-stride),(width+18,hip+10,-stride*1.5),(-25,hip,0),(-25,hip/2,-stride),(-25,0,-stride*1.5),(25,hip,0),(25,hip/2,stride),(25,0,stride*1.5)]
    if action in ('attack','cast'): pts[3]=(-65,hip+150,50);pts[4]=(-90,hip+180,85);pts[6]=(65,hip+150,50);pts[7]=(90,hip+180,85)
    if action=='death': pts=[(x,y*.15,y*.6) for x,y,z in pts]
    im=Image.new('RGB',(512,768));draw=ImageDraw.Draw(im);p=[project(*v) for v in pts]
    for j,(a,b) in enumerate([(0,1),(1,2),(2,3),(3,4),(1,5),(5,6),(6,7),(1,8),(8,9),(9,10),(1,11),(11,12),(12,13)]):
     color=[(255,0,0),(255,85,0),(255,170,0),(255,255,0),(170,255,0),(85,255,0),(0,255,0),(0,255,85),(0,255,170),(0,255,255),(0,170,255),(0,85,255),(0,0,255)][j];draw.line([p[a],p[b]],fill=color,width=9)
    for x,y in p: draw.ellipse((x-5,y-5,x+5,y+5),fill='white')
    dest=root/'poses'/body/d/action/f'{i:02}.png';dest.parent.mkdir(parents=True,exist_ok=True);im.save(dest)
print('736 approximate pose guides generated; inspect compatibility with your ControlNet model.')
