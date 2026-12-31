# Roads, railways, rivers and names for the browser to draw crisply at any zoom. Coordinates are map units x 20.
import json,re,numpy as np,pyarrow.parquet as pq,shapely,collections
from shapely.geometry import shape
from shapely.ops import linemerge
OUT='/mnt/project-files/family-tracker/'
xf=lambda g:shapely.transform(g,lambda c:np.c_[(c[:,0]+4.95)*600,(53.6-c[:,1])*1000])
fe=json.load(open('/tmp/geo/wal.json'))['features']; N=['Isle of Anglesey','Gwynedd','Conwy','Denbighshire','Flintshire','Wrexham']
NW=shapely.union_all([shape(f['geometry']).buffer(.004) for f in fe if f['properties']['LAD13NM'] in N]); shapely.prepare(NW); BB=shapely.box(-4.95,52.42,-2.65,53.6)
def T(n): t=pq.read_table(f'/tmp/geo/{n}.parquet').to_pydict(); t['g']=shapely.from_wkb(np.array(t['geometry'],object)); return t
def enc(l,tol):
  if l.is_empty: return None
  l=xf(l).simplify(tol); c=np.round(np.asarray(l.coords)*20).astype(int); k=np.r_[True,(np.diff(c,axis=0)!=0).any(1)]; c=c[k]
  if len(c)<2: return None
  d=np.diff(c,axis=0); return [int(c[0,0]),int(c[0,1])]+[int(v) for v in d.ravel()]
def merged(g):
  m=linemerge([p for q in g for p in shapely.get_parts(q) if p.geom_type=='LineString']) if len(g) else None
  return [] if m is None else ([m] if m.geom_type=='LineString' else list(m.geoms))
s=T('segment'); V={}
ref=[(r[0]['ref'] if r and r[0].get('ref') else None) for r in s['routes']]
cls={'motorway':0,'trunk':0,'primary':1,'secondary':2,'tertiary':3,'unclassified':4}
by=collections.defaultdict(list); inn=shapely.intersects(NW,s['g'])
for i,(st,c) in enumerate(zip(s['subtype'],s['class'])):
  if st=='road' and c in cls:
    k=cls[c]
    if k>2 and not inn[i]: continue
    by['r%d'%k].append(s['g'][i])
  elif st=='rail' and c in('narrow_gauge','funicular','tram') and inn[i]: by['n'].append(s['g'][i])
  elif st=='rail' and c in('standard_gauge',): by['t'].append(s['g'][i])
tol={'r0':.05,'r1':.06,'r2':.08,'r3':.1,'r4':.14,'n':.06,'t':.1}
for k,l in by.items(): V[k]=[e for m in merged(l) for q in shapely.get_parts(m if BB.contains(m) else shapely.intersection(m,BB)) if q.geom_type=='LineString' and (e:=enc(q,tol[k]))]
w=T('water'); rv=[g for g,c,g0 in zip(w['g'],w['class'],w['g']) if c=='river' and g.geom_type=='LineString' and NW.intersects(g)]
V['w']=[e for m in merged(rv) if (e:=enc(m,.08))]
L=[]   # name, welsh, x, y, kind, rank (0 = shows first)
def nm(n):
  if not n: return None
  c=dict(n['common'] or []); p=n['primary']; cy=c.get('cy'); 
  if p==cy and c.get('en') and c['en']!=cy: p=c['en']
  return p,(cy if cy and cy!=p else '')
def add(n,g,k,r):
  if not BB.contains(g): return
  p=nm(n); p=(p[1],p[0]) if k=='p' and p[1] else p; x,y=xf(g).coords[0]; L.append([p[0],p[1],round(x,2),round(y,2),k,r])
d=T('division')
for n,c,pop,g,st in zip(d['names'],d['class'],d['population'],d['g'],d['subtype']):
  if st!='locality' or not n or c not in('city','town','village','hamlet'): continue
  i=NW.contains(g); pop=pop or 0
  r={'city':0,'town':1,'village':3,'hamlet':5}[c]
  if c=='town' and pop<6000: r=2
  if c=='village' and pop<700: r=4
  if not i: 
    if r>1: continue
    r+=1
  add(n,g,'t',r)
l=T('land')
for n,c,e,g in zip(l['names'],l['class'],l['elevation'],l['g']):
  if not n or not n.get('primary'): continue
  p=g if g.geom_type=='Point' else g.representative_point()
  if not NW.contains(p): continue
  if c=='peak' and e and e>150:
    e=int(e); r=1 if e>=1000 else 2 if e>=880 else 3 if e>=750 else 4 if e>=550 else 5; add(n,p,'p',r); L[-1].append(e)
  elif c=='beach': add(n,p,'b',4 if xf(g).area>1 else 5)
  elif c in('island','islet'): add(n,p,'i',3 if xf(g).area>8 else 5)
for n,c,g in zip(w['names'],w['class'],w['g']):
  if not n or not n.get('primary'): continue
  p=g if g.geom_type=='Point' else g.representative_point(); a=xf(g).area
  if c in('bay','strait'): add(n,p,'s',2 if a>400 else 4)
  elif not NW.contains(p): continue
  elif c in('lake','reservoir','water') and a>.8: add(n,p,'l',3 if a>15 else 4 if a>4 else 5)
  elif c=='waterfall': add(n,p,'f',5)
seen=set(); U=[]
for q in sorted(L,key=lambda q:q[5]):
  k=(q[0],round(q[2]/8),round(q[3]/8))
  if k in seen: continue
  seen.add(k); U.append(q)
R=[]; last=collections.defaultdict(list)   # road numbers, spaced along each road
for i,(c,rf) in enumerate(zip(s['class'],ref)):
  if rf and c in cls and cls[c]<3 and re.match(r'^[AB]\d+$|^M\d+$',rf) and s['g'][i].geom_type=='LineString':
    p=xf(s['g'][i].interpolate(.5,normalized=True)); x,y=p.x,p.y
    if 0<x<1380 and 0<y<1180 and all((x-a)**2+(y-b)**2>45**2 for a,b in last[rf]): last[rf].append((x,y)); R.append([rf,round(x,1),round(y,1),cls[c]])
C='// Contains OpenStreetMap data, (c) OpenStreetMap contributors, ODbL, via Overture Maps Foundation. Made by art/vector.py.\n'
j=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
open(OUT+'vector.json','w').write(j([V])); open(OUT+'names.js','w').write(C+'const NAMES = [\n'+',\n'.join(map(j,U))+'\n];\nconst ROADNOS = '+j(R)+';\n')
print({k:len(v) for k,v in V.items()},len(j(V)),len(U),collections.Counter(q[5] for q in U),len(R)); print([q for q in U if q[5]<2][:60])
