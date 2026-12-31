# Cuts the finished painting into web tiles. python3 slice.py <folder of rc.png sections | one png> <out dir>
import sys,os,glob
from PIL import Image,ImageEnhance
from concurrent.futures import ThreadPoolExecutor
Image.MAX_IMAGE_PIXELS=None; src,out=sys.argv[1:3]; B=Image.new('RGB',(6900,5900))
if os.path.isdir(src):
  for f in glob.glob(src+'/??.png'): r,c=int(f[-6]),int(f[-5]); B.paste(Image.open(f).convert('RGB'),(c*1725,r*1475))
else: B=Image.open(src).convert('RGB').resize((6900,5900),Image.BICUBIC)
# the outermost rows catch the edge of the world, so repeat their neighbours
for a,b in (((0,4,6900,8),(0,0)),((0,5892,6900,5896),(0,5896)),((6892,0,6896,5900),(6896,0)),((4,0,8,5900),(0,0))): B.paste(B.crop(a),b)
B=ImageEnhance.Color(B).enhance(1.06); J=[]
for d,u,s in ((1,1380,1),(2,690,2.5),(3,276,5)):
  I=B if s==5 else B.resize((int(1380*s),int(1180*s)),Image.LANCZOS); os.makedirs(f'{out}/{d}',exist_ok=True); p=int(u*s)
  for x in range(0,I.width,p):
    for y in range(0,I.height,p): J.append((I.crop((x,y,min(x+p,I.width),min(y+p,I.height))),f'{out}/{d}/{x//p}_{y//p}.webp'))
list(ThreadPoolExecutor(4).map(lambda j:j[0].save(j[1],quality=80,method=4),J)); print(len(J),sum(os.path.getsize(j[1]) for j in J)//1024,'KB')
