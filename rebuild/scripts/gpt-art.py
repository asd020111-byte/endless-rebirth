"""CPU-only explicit sheet preparation; never imports into public assets."""
import argparse, json, pathlib, re, collections
from PIL import Image, ImageDraw
ACTIONS={'idle':4,'walk':8,'run':8,'sit':4,'attack':6,'cast':6,'hit':4,'death':6}
LAYERS='body face hair armor gloves boots cape weapon helmet accessory offhand belt necklace ring leftUpperArm rightUpperArm leftForearm rightForearm leftHand rightHand leftThigh rightThigh leftShin rightShin leftFoot rightFoot neck underwearTop underwearBottom outfitTop outfitBottom'.split()
def cut(im,rect,key=None,tolerance=18):
    if len(rect)!=4 or not all(isinstance(v,int) for v in rect): raise ValueError('integer crop required')
    x,y,w,h=rect
    if min(x,y)<0 or min(w,h)<=0 or x+w>im.width or y+h>im.height: raise ValueError('crop outside sheet')
    out=im.crop((x,y,x+w,y+h)).convert('RGBA')
    if key is not None:
        if len(key)!=3 or not all(isinstance(v,int) and 0<=v<=255 for v in key) or not 0<=tolerance<=80: raise ValueError('invalid chroma key')
        pix=out.load(); q=collections.deque(); seen=set()
        def add(x,y):
            if (x,y) in seen:return
            seen.add((x,y))
            r,g,b,a=pix[x,y]
            if a==0 or max(abs(v-k) for v,k in zip((r,g,b),key))<=tolerance:
                pix[x,y]=(r,g,b,0);q.append((x,y))
        for x in range(w):add(x,0);add(x,h-1)
        for y in range(h):add(0,y);add(w-1,y)
        while q:
            x,y=q.popleft()
            for xx,yy in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                if 0<=xx<w and 0<=yy<h:add(xx,yy)
    alpha=out.getchannel('A')
    if alpha.getbbox() is None or alpha.getextrema()[0]!=0:raise ValueError('empty or opaque crop')
    return out
def prepare(config,root):
    cfg=json.loads(config.read_text(encoding='utf8')); root.mkdir(parents=True,exist_ok=False)
    # Output canvas size (default 512x768, slice 1 idle). Wide actions
    # (walk stride) need a wider canvas so the figure fits around the
    # feet anchor: the renderer centres each PNG on the entity
    # (origin .5,1, scale .125), so any width works as long as the feet
    # anchor sits at the canvas horizontal centre. The config may set
    # "canvas": [W, H]; entries carry their own "target" (feet anchor).
    CW, CH = cfg.get('canvas', [512, 768])
    if len((CW, CH)) != 2 or not all(isinstance(v, int) and v > 0 for v in (CW, CH)):
        raise ValueError('invalid canvas')
    clips={}; previews=[]; report=[]
    for e in cfg['entries']:
        body,d,a,l,i=(e[k] for k in ('body','direction','action','layer','frame'))
        if body not in ('male','female') or d not in 's sw w nw n ne e se'.split() or a not in ACTIONS or l not in LAYERS or type(i)!=int or not 0<=i<ACTIONS[a]:raise ValueError('invalid entry')
        source=(config.parent/e['source']).resolve()
        with Image.open(source) as im: crop=cut(im,e['rect'],e.get('key'),e.get('tolerance',18))
        anchor=e['anchor']; target=e.get('target',[256,600]); scale=float(e.get('resize',1))
        # Band crops (e.g. outfitTop/outfitBottom) share the foot anchor, which
        # lies below the crop; placement below still bounds the canvas.
        if not 0<scale<=4 or len(anchor)!=2 or len(target)!=2 or not all(isinstance(v,(int,float)) and v==v and abs(v)!=float('inf') for v in anchor):raise ValueError('invalid anchor')
        crop=crop.resize((max(1,round(crop.width*scale)),max(1,round(crop.height*scale))),Image.Resampling.LANCZOS)
        x,y=round(target[0]-anchor[0]*scale),round(target[1]-anchor[1]*scale)
        if x<0 or y<0 or x+crop.width>CW or y+crop.height>CH:raise ValueError('placement clips canvas')
        canvas=Image.new('RGBA',(CW,CH));canvas.alpha_composite(crop,(x,y))
        rel=f'assets/characters/gpt/{body}/{d}/{a}/{l}/{i:02}.png'
        dest=root/rel;dest.parent.mkdir(parents=True,exist_ok=True)
        with dest.open('xb') as stream:canvas.save(stream,format='PNG')
        k=(body,d,a);clip=clips.setdefault(k,{'body':body,'direction':d,'action':a,'frames':[{} for _ in range(ACTIONS[a])]})
        clip['frames'][i][l]={'path':rel,'x':0,'y':21,'scale':.125,'depth':LAYERS.index(l)}
        report.append({'path':rel,'bounds':canvas.getbbox(),'review':'pending'})
    for clip in clips.values():
        for i,frame in enumerate(clip['frames']):
            if 'body' not in frame:raise ValueError('missing body frame')
            combined=Image.new('RGBA',(CW,CH))
            for part in sorted(frame.values(),key=lambda v:v['depth']):
                with Image.open(root/part['path']) as im:combined.alpha_composite(im)
            previews.append((combined, f"{clip['body']} {clip['direction']} {clip['action']} {i}"))
    if not previews:raise ValueError('no frames')
    sheet=Image.new('RGB',(4*160,((len(previews)+3)//4)*260),'#777777');draw=ImageDraw.Draw(sheet)
    for i,(im,label) in enumerate(previews):
        im.thumbnail((150,225));x=i%4*160;y=i//4*260;sheet.paste(im,(x,y),im);draw.text((x,y+230),label,fill='white')
    sheet.save(root/'preview.png')
    (root/'manifest.json').write_text(json.dumps({'schema':1,'clips':list(clips.values())},indent=2))
    (root/'review.json').write_text(json.dumps({'approved':False,'assets':report},indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('config',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);a=p.parse_args();prepare(a.config,a.output)
