# Renders the woodland map. python3 map.py <control dir> <out.png> <width px> <samples> [x0 y0 x1 y1 in map units]
import bpy,json,sys,math,random,numpy as np
from mathutils import Vector,noise as mn
C,OUT,WPX,SPP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); R=list(map(float,sys.argv[5:9])) or [0,0,1380,1180]
random.seed(7); import time; T0=time.time(); M=dict(np.load(C+'/m.npz')); TOP=0; EX=.29/1000; DEM=np.load(C+'/dem.npy'); LEAN=.62   # EX: 3x real relief. LEAN: upright things lean north so their fronts show, their feet stay exactly on the spot
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection
def srgb(h): return [((int(h[i:i+2],16)/255)**2.2) for i in (1,3,5)]+[1]
def mat(n,build):
  m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.85; b.inputs['Specular IOR Level'].default_value=.15; build(t,b); return m
def nd(t,k,**v):
  n=t.nodes.new(k)
  for a,b in v.items():
    if a in n.inputs: n.inputs[a].default_value=b
    else: setattr(n,a,b)
  return n
def ramp(t,fac,stops):
  r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
  while len(e)<len(stops): e.new(.5)
  for q,(p,c) in zip(e,stops): q.position=p; q.color=srgb(c)
  t.links.new(fac,r.inputs[0]); return r.outputs[0]
def mix(t,f,a,b,mode='MIX'):
  m=nd(t,'ShaderNodeMix',data_type='RGBA',blend_type=mode); s=[i for i in m.inputs if i.type=='RGBA']
  for v,i in ((f,m.inputs[0]),(a,s[0]),(b,s[1])):
    if hasattr(v,'links') or hasattr(v,'is_output'): t.links.new(v,i)
    else: i.default_value=v
  return [o for o in m.outputs if o.type=='RGBA'][0]
def uvimg(t,f):
  g=nd(t,'ShaderNodeNewGeometry'); v=nd(t,'ShaderNodeMapping'); v.inputs['Scale'].default_value=(1/13.8,1/11.8,1); v.inputs['Location'].default_value=(0,1,0)
  t.links.new(g.outputs['Position'],v.inputs[0]); i=nd(t,'ShaderNodeTexImage',extension='EXTEND'); i.image=bpy.data.images.load(f); i.image.colorspace_settings.name='Non-Color'; t.links.new(v.outputs[0],i.inputs[0]); return i.outputs[0],g
def nz(t,s,d=5,rough=.6): n=nd(t,'ShaderNodeTexNoise',Scale=s,Detail=d,Roughness=rough); g=nd(t,'ShaderNodeNewGeometry'); t.links.new(g.outputs['Position'],n.inputs[0]); return n.outputs[0]
def bump(t,b,h,s,d=.02): u=nd(t,'ShaderNodeBump',Strength=s,Distance=d); t.links.new(h,u.inputs['Height']); t.links.new(u.outputs[0],b.inputs['Normal'])
def m01(t,v,a,b):
  n=nd(t,'ShaderNodeMapRange'); t.links.new(v,n.inputs[0]); n.inputs[1].default_value=a; n.inputs[2].default_value=b; return n.outputs[0]
def rgb(t,im): q=nd(t,'ShaderNodeSeparateColor'); t.links.new(im,q.inputs[0]); return q.outputs
def terrain(t,b):
  co,g=uvimg(t,C+'/coast.png'); sand,wat,rk=rgb(t,uvimg(t,C+'/a.png')[0]); wood,town,heath=rgb(t,uvimg(t,C+'/b.png')[0]); zone,farm,_=rgb(t,uvimg(t,C+'/c.png')[0])
  P=nd(t,'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'],P.inputs[0]); Nn=nd(t,'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'],Nn.inputs[0])
  hh=nd(t,'ShaderNodeMath',operation='MULTIPLY_ADD'); t.links.new(nz(t,9),hh.inputs[0]); hh.inputs[1].default_value=.07; hh.inputs[2].default_value=-.035
  h=nd(t,'ShaderNodeMath',operation='ADD'); t.links.new(P.outputs[2],h.inputs[0]); t.links.new(hh.outputs[0],h.inputs[1]); h=h.outputs[0]
  low=mix(t,ramp(t,nz(t,3),[(.38,'#000000'),(.62,'#ffffff')]),ramp(t,nz(t,20),[(.3,'#5fa437'),(.7,'#8cc948')]),ramp(t,nz(t,24),[(.3,'#83bf3f'),(.7,'#b4dd5c')]))
  vo=nd(t,'ShaderNodeTexVoronoi',Scale=34); t.links.new(g.outputs['Position'],vo.inputs[0]); vs=rgb(t,vo.outputs['Color'])
  low=mix(t,.32,low,ramp(t,vs[0],[(0,'#4d8a35'),(.5,'#8fc250'),(1,'#d6d977')]),'MIX')
  up=ramp(t,nz(t,14),[(.3,'#6d8c3f'),(.7,'#a3a659')])
  k=mix(t,m01(t,h,.06,.13),low,up)
  k=mix(t,ramp(t,heath,[(.2,'#000000'),(.8,'#8a8a8a')]),k,ramp(t,nz(t,30),[(.3,'#7d6a52'),(.7,'#9a8259')]))
  stone=ramp(t,nz(t,18),[(.3,'#6f6a66'),(.7,'#b3aca1')])
  k=mix(t,m01(t,h,.165,.215),k,stone); k=mix(t,m01(t,Nn.outputs[2],.74,.56),k,stone); k=mix(t,ramp(t,rk,[(.25,'#000000'),(.7,'#d8d8d8')]),k,stone)
  k=mix(t,m01(t,h,.245,.262),k,srgb('#f5f9fb'))
  k=mix(t,ramp(t,wood,[(.15,'#000000'),(.6,'#e0e0e0')]),k,srgb('#2a5a34'))
  k=mix(t,ramp(t,town,[(.2,'#000000'),(.7,'#b8b8b8')]),k,ramp(t,nz(t,60),[(.3,'#c9b28c'),(.7,'#e6d6b4')]))
  k=mix(t,.4,k,ramp(t,nz(t,75,3),[(.35,'#66785a'),(.65,'#dfe8c0')]),'OVERLAY')
  k=mix(t,ramp(t,sand,[(.15,'#000000'),(.5,'#ffffff')]),k,ramp(t,nz(t,50),[(.3,'#e8c98c'),(.7,'#fbe9b8')]))
  dull=nd(t,'ShaderNodeHueSaturation'); dull.inputs['Saturation'].default_value=.55; dull.inputs['Value'].default_value=.62; t.links.new(k,dull.inputs['Color'])
  k=mix(t,zone,mix(t,.35,dull.outputs[0],srgb('#2b5a55')),k)
  lake=ramp(t,nz(t,14),[(.35,'#1f8fa3'),(.7,'#3fb8c4')]); k=mix(t,ramp(t,wat,[(.12,'#000000'),(.4,'#ffffff')]),k,srgb('#4c4a30')); k=mix(t,ramp(t,wat,[(.4,'#000000'),(.6,'#ffffff')]),k,lake)
  # coast.png: .5 is the shoreline, 1 unit (111 m) is .0125 either side
  edge=ramp(t,co,[(.4995,'#000000'),(.5005,'#ffffff')]); k=mix(t,ramp(t,co,[(.5012,'#ffffff'),(.506,'#000000')]),k,ramp(t,nz(t,40),[(.35,'#7a5d3c'),(.65,'#d9bd86')]))
  j=nd(t,'ShaderNodeMath',operation='MULTIPLY_ADD'); t.links.new(nz(t,9),j.inputs[0]); j.inputs[1].default_value=.03; j.inputs[2].default_value=-.015
  w=nd(t,'ShaderNodeMath',operation='ADD'); t.links.new(co,w.inputs[0]); t.links.new(j.outputs[0],w.inputs[1])
  sea=ramp(t,w.outputs[0],[(0,'#125b69'),(.24,'#16707b'),(.4,'#1f9099'),(.462,'#3db3b2'),(.468,'#8fdcd3'),(.474,'#45bab7'),(.492,'#6fd2c6')])
  sea=mix(t,.3,sea,ramp(t,nz(t,11,6),[(.4,'#4a6f78'),(.6,'#b7d6d2')]),'OVERLAY'); sea=mix(t,ramp(t,co,[(.488,'#000000'),(.4965,'#ffffff')]),sea,srgb('#e6f8ee'))
  t.links.new(mix(t,edge,sea,k),b.inputs['Base Color'])
  bh=nd(t,'ShaderNodeMath',operation='MULTIPLY_ADD'); t.links.new(edge,bh.inputs[0]); bh.inputs[1].default_value=1.6; t.links.new(nz(t,55),bh.inputs[2]); bump(t,b,bh.outputs[0],.55,.02)
gT=mat('terrain',terrain)
def leaf(a,c,h):
  def f(t,b):
    i=nd(t,'ShaderNodeObjectInfo'); k=ramp(t,i.outputs['Random'],[(0,a),(1,c)]); g=nd(t,'ShaderNodeNewGeometry'); x=nd(t,'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'],x.inputs[0])
    n=nz(t,38,3); k=mix(t,ramp(t,n,[(.42,'#000000'),(.62,'#ffffff')]),k,srgb(h)) if h else k
    k=mix(t,ramp(t,x.outputs[2],[(0,'#000000'),(.9,'#ffffff')]),mix(t,1,k,srgb('#4a6a70'),'MULTIPLY'),k); t.links.new(k,b.inputs['Base Color']); bump(t,b,nz(t,45,3),.9,.03)
  return f
L={'fdeep':mat('fdeep',leaf('#0f3a30','#195041','#226350')),'fpine':mat('fpine',leaf('#0e332c','#18493b','#235c49')),'oak':mat('oak',leaf('#2f7a2c','#5fa538','#86c54a')),'deep':mat('deep',leaf('#174a37','#23664a','#2f7d58')),'pine':mat('pine',leaf('#154636','#23694f','#338562')),'fire':mat('fire',leaf('#cf4a1c','#f08a24','#ffb347')),'red':mat('red',leaf('#a52e2c','#cc4437','#e4674a')),'pink':mat('pink',leaf('#d77fa1','#f0a9c0','#ffd0dc'))}
def flat(n,c,r=.8): return mat(n,lambda t,b:(b.inputs['Base Color'].__setattr__('default_value',srgb(c)),b.inputs['Roughness'].__setattr__('default_value',r)))
bark=flat('bark','#6a4329'); white=flat('white','#f4f0e6'); cap=flat('cap','#b5322b',.5); stoneM=mat('stone',lambda t,b:(t.links.new(ramp(t,nz(t,20),[(.3,'#77777a'),(.7,'#c2bfb6')]),b.inputs['Base Color']),bump(t,b,nz(t,30),.7)))
slate=flat('slate','#4b5568'); redp=flat('redp','#d23a2c',.5); wood=flat('wood','#8a5a34')
K=[0]
def obj(n,me,m,loc=(0,0,0),s=1,rz=0):
  o=bpy.data.objects.new('%s_%d_%d'%(n,loc[0]*1e4,loc[1]*1e4),me) 
  if m and not me.materials: me.materials.append(m)
  o.location=loc; o.scale=(s,s,s) if not hasattr(s,'__len__') else s; o.rotation_euler=(0,0,rz); col.objects.link(o); return o
def height(x,y): return float(DEM[min(2359,max(0,int(y*2))),min(2759,max(0,int(x*2)))])*EX
def ground_mesh():
  m=30; st=1 if R[2]-R[0]<900 else 2; xs=np.arange(max(0,R[0]-m)*2,min(1380,R[2]+m)*2,st).astype(int); ys=np.arange(max(0,R[1]-m)*2,min(1180,R[3]+m)*2,st).astype(int)
  X,Y=np.meshgrid(xs/200+.0025,-ys/200-.0025); co=np.dstack([X,Y,DEM[np.ix_(ys,xs)]*EX]).reshape(-1,3).astype('f4'); h,w=X.shape
  i=(np.arange(h-1)[:,None]*w+np.arange(w-1)).ravel(); f=np.c_[i,i+w,i+w+1,i+1].ravel()
  me=bpy.data.meshes.new('g'); me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(len(f)); me.loops.foreach_set('vertex_index',f); me.polygons.add(len(f)//4); me.polygons.foreach_set('loop_start',np.arange(0,len(f),4)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',[True]*(len(f)//4)); obj('g',me,gT)
ground_mesh()
def merge(parts):
  import bmesh; mats=[]; V=[]; F=[]; I=[]
  for fn,m in parts:
    bm=bmesh.new(); fn(bm); bm.verts.index_update(); n=len(V)
    if m not in mats: mats.append(m)
    V+=[(v.co.x,v.co.y+LEAN*v.co.z,v.co.z) for v in bm.verts]; F+=[[v.index+n for v in f.verts] for f in bm.faces]; I+=[mats.index(m)]*len(bm.faces); bm.free()
  me=bpy.data.meshes.new('p'); me.from_pydata(V,[],F); [me.materials.append(m) for m in mats]
  me.polygons.foreach_set('material_index',I); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.update(); return me
import bmesh; from mathutils import Matrix as Mx
def ico(p,r,sub=3,jag=0,sq=1,seed=0):
  def f(bm):
    v=bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)['verts']
    for q in v:
      n=mn.noise(q.co*2.6+Vector((seed,0,0)))*.5+mn.noise(q.co*6+Vector((0,seed,0)))*.5; q.co=Vector((q.co.x,q.co.y,q.co.z*sq))*(1+n*jag)*r+Vector(p)
  return f
def cone(p,r1,r2,h,seg=20,jag=0,seed=0):
  def f(bm):
    v=bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r1,radius2=r2,depth=h)['verts']
    for i,q in enumerate(v):
      if jag and q.co.z<0: a=math.atan2(q.co.y,q.co.x); k=1+jag*math.sin(a*seg/2+seed); q.co.x*=k; q.co.y*=k; q.co.z-=jag*.2*r1*(k>1)
      q.co+=Vector(p)+Vector((0,0,h/2))
  return f
def cube(p,s):
  def f(bm):
    for q in bmesh.ops.create_cube(bm,size=1)['verts']: q.co=Vector((q.co.x*s[0],q.co.y*s[1],q.co.z*s[2]+s[2]/2))+Vector(p)
  return f
def broad(m,seed):
  rr=random.Random(seed); b=[(cone((0,0,-.02),.045,.03,.14,8),bark),(ico((0,0,.2),.15,3,.35,.85,seed),m)]
  for i in range(7): a=i*6.28/7+rr.random()*.5; b.append((ico((math.cos(a)*.12,math.sin(a)*.12,.15+rr.random()*.07),.085+rr.random()*.03,3,.45,.9,seed+i),m))
  return merge(b)
def pine(m,seed): return merge([(cone((0,0,-.02),.02,.02,.1,6),bark)]+[(cone((0,0,.05+i*.075),.115-i*.024,.012,.13,22,.16,seed+i),m) for i in range(4)])
T={'fdeep':[broad(L['fdeep'],i+50) for i in range(4)],'fpine':[pine(L['fpine'],i+9) for i in range(3)],'oak':[broad(L['oak'],i) for i in range(5)],'deep':[broad(L['deep'],i+9) for i in range(4)],'pine':[pine(L['pine'],i) for i in range(4)],'fire':[broad(L['fire'],i+20) for i in range(3)],'red':[broad(L['red'],i+30) for i in range(2)],'pink':[broad(L['pink'],44)],
 'shroom':[merge([(cone((0,0,-.01),.022,.018,.06,8),white),(ico((0,0,.055),.06,3,.04,.6),cap)]+[(ico((.052*math.cos(a)*q,.052*math.sin(a)*q,.055+.034*math.sqrt(max(0,1-q*q*.8))),.0095,1),white) for a,q in [(0,.7),(1.3,.6),(2.4,.8),(3.6,.55),(4.8,.75),(0,0)]])],
 'rock':[merge([(ico((0,0,.01),.06,2,.6,.7,i*5),stoneM),(ico((.05,.02,0),.035,2,.6,.7,i*5+2),stoneM)]) for i in range(4)],
 'bush':[merge([(ico((.03*i,.02*(i%2),.02),.04,2,.5,.8,i+s),L['oak']) for i in range(3)]) for s in (1,5,9)],
 'bloom':[merge([(ico((random.uniform(-.05,.05),random.uniform(-.05,.05),.008),.008,1),flat('f%d'%i,c)) for _ in range(9)]) for i,c in enumerate(['#ffe35c','#ffffff','#f08ab4','#9fb4ff'])]}
HOUSE=[merge([(cube((0,0,0),(.03,.022,.017)),flat('wall%d'%i,w)),(cube((0,0,.017),(.034,.026,.004)),flat('roof%d'%i,r)),(cube((0,0,.021),(.034,.015,.005)),flat('roof%d'%i,r)),(cube((.009,0,.02),(.005,.005,.013)),stoneM)]) for i,(w,r) in enumerate([('#f4ead6','#4b5568'),('#e9d3b0','#a8492f'),('#ffffff','#5b4a52'),('#f0c9c0','#3f4c5e')])]
M=dict(np.load(C+'/m.npz')); taken={}
def free(x,y,d):
  c=int(x//6),int(y//6)
  if any((x-a)**2+(y-b)**2<(d+e)**2/4 for i in (-1,0,1) for j in (-1,0,1) for a,b,e in taken.get((c[0]+i,c[1]+j),[])): return 0
  taken.setdefault(c,[]).append((x,y,d)); return 1
src=open('/mnt/project-files/family-tracker/places.js').read(); import re
PL={i:((float(o)+4.95)*600,(53.6-float(a))*1000) for i,a,o in re.findall(r"\['([\w-]+)',.*?,(5[23]\.\d+),(-\d\.\d+),",src)}
for i,(x,y) in PL.items(): taken.setdefault((int(x//6),int(y//6)),[]).append((x,y,9 if i in('beaumaris','caernarfon','conwy','penrhyn-castle','harlech') else 4))
cnt={}
def add(k,x,y,s):
  random.seed(int(x*1e3)*7919+int(y*1e3))   # same tree in every render tile
  if not(R[0]-15<x<R[2]+15 and R[1]-15<y<R[3]+15): return
  cnt[k]=cnt.get(k,0)+1; obj(k,random.choice(T[k] if k!='house' else HOUSE),None,(x/100,-y/100,height(x,y)-.001),s*random.uniform(.8,1.2)); return 1
from PIL import Image,ImageDraw
V=json.load(open(C+'/../../../mnt/project-files/family-tracker/vector.json' if 0 else '/mnt/project-files/family-tracker/vector.json'))[0]
rd=Image.new('L',(1380*5,1180*5)); dr=ImageDraw.Draw(rd)
for k,wd_ in (('r0',11),('r1',9),('r2',7),('n',5)):
  for e in V[k]:
    q=np.cumsum(np.array(e).reshape(-1,2),axis=0)/4; dr.line([tuple(p) for p in q],fill=255,width=wd_)
road=np.asarray(rd)>0
rng=np.random.default_rng(3)
def spots(mask,n):   # n random points inside a 5x mask
  i=np.flatnonzero(mask); i=rng.choice(i,min(n,len(i)),replace=False); return np.c_[(i%mask.shape[1])/5+rng.random(len(i))*.2,(i//mask.shape[1])/5+rng.random(len(i))*.2]
for x,y in spots(M['wood']&~road&~M['inl'],240000):
  if M['d2'][int(y),int(x)]<1.6 or not free(x,y,2.6): continue
  random.seed(int(x*1e3)*104729+int(y*1e3)); z=M['zone'][int(y),int(x)]/255; hi=height(x,y)/EX; n=mn.noise(Vector((x/14,y/14,3)))
  if z<.5: k=random.choices(['fdeep','fpine','deep','red'],[5,5,1,.12])[0]
  else: k=random.choices(['oak','deep','pine','fire','red','pink'],[1,1,5+hi/60,.07,.03,0] if n+hi/500>.45 else [6,1.6,.8,.3,.1,.03])[0]
  add(k,x,y,.135)
tw=M['town'].repeat(5,0).repeat(5,1)&~road&~M['inl']
for x,y in spots(tw,60000):
  if M['d2'][int(y),int(x)]>.7 and free(x,y,2.4): random.seed(int(x*1e3)*31+int(y*1e3)); add('house',x,y,1.0) if random.random()<.8 else add('oak',x,y,.09)
gr=(M['land']&~M['town']&~M['sand']&(M['d2']>1)&(M['zone']>140)).repeat(5,0).repeat(5,1)&~road&~M['inl']&~M['wood']
for x,y in spots(gr,9000):
  hi=height(x,y)/EX
  if hi>600: continue
  random.seed(int(x*1e3)*17+int(y*1e3)); k=random.choices(['bush','bloom','rock','oak','shroom'],[5,2.5,.4+hi/300,.9 if hi<250 else .1,.1])[0]
  if free(x,y,3.4): add(k,x,y,{'oak':.13,'bush':.32,'rock':.26,'bloom':.42,'shroom':.42}[k])
# landmarks sit just north of their pins
def castle(x,y,s=1,m=stoneM):
  p=[]
  for a,b in ((-.1,-.07),(.1,-.07),(-.1,.07),(.1,.07)): p+=[(cone((a,b,0),.036,.034,.17,14),m),(cone((a,b,.17),.042,.042,.022,14),m)]
  p+=[(cube((0,-.07,0),(.2,.022,.11)),m),(cube((0,.07,0),(.2,.022,.11)),m),(cube((-.1,0,0),(.022,.14,.11)),m),(cube((.1,0,0),(.022,.14,.11)),m),(cube((0,-.083,0),(.045,.012,.065)),bark),(cone((-.1,.07,.19),.003,.003,.1,6),bark),(cube((-.07,.07,.255),(.06,.004,.032)),redp)]
  obj('c',merge(p),None,(x/100,-y/100,height(x,y)-.002),s)
for i in ('beaumaris','caernarfon','conwy','penrhyn-castle','harlech'): castle(*PL[i],.36)
def light(x,y,z,s):
  obj('lt',merge([(cone((0,0,i*.055),.036-i*.004,.032-i*.004,.055,18),[white,redp][i%2]) for i in range(4)]+[(cone((0,0,.22),.03,.03,.01,18),slate),(cone((0,0,.23),.016,.016,.035,12),flat('lamp','#fff2b0')),(cone((0,0,.265),.024,.002,.03,12),redp)]),None,(x/100,-y/100,z),s)
light(*PL['south-stack'],.005,.36); light(*PL['llanddwyn'],.012,.3)
def boat(x,y,rz,s,sail):
  p=[(ico((0,0,.012),.06,3,0,.35),[wood,redp][not sail]),(cube((0,0,.02),(.05,.03,.022)),white)]
  bme=merge(p); o=obj('b',bme,None,(x/100,-y/100,.004),(s*1.5,s*.7,s),rz)
  if sail:
    def sl(bm): v=[bm.verts.new(q) for q in ((.01,0,.03),(.075,.008,.035),(.012,0,.2),(-.004,0,.04),(-.05,.006,.045),(-.002,0,.17))]; bm.faces.new(v[:3]); bm.faces.new(v[3:])
    obj('s',merge([(sl,white),(cone((.004,0,.02),.003,.002,.19,6),bark)]),None,(x/100,-y/100,.01),s,rz)
for x,y,r_,c in ((100,250,.3,0),(300,640,.4,1),(235,560,-.5,1),(560,215,-.2,1),(800,215,.5,1),(80,900,.2,1),(420,860,-.3,1),(960,170,.1,0),(620,240,.2,1),(330,130,.1,1),(130,480,.3,1)): boat(x,y,r_,.62,c)
# light and camera
su=bpy.data.lights.new('s','SUN'); su.energy=4.2; su.angle=.06; su.color=(1,.9,.72); o=bpy.data.objects.new('s',su); o.rotation_euler=(math.radians(-40),math.radians(-36),0); col.objects.link(o)
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.42,.62,.85,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.75
x0,y0,x1,y1=[q/100 for q in R]; W=x1-x0; H=y1-y0
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=max(W,H); cam.clip_end=100; co=bpy.data.objects.new('c',cam); co.location=Vector(((x0+x1)/2,-(y0+y1)/2,TOP))+Vector((0,0,30)); col.objects.link(co); sc.camera=co
r=sc.render; r.engine='CYCLES'; r.resolution_x=WPX; r.resolution_y=round(WPX*H/W); r.filepath=OUT; r.image_settings.file_format='PNG'
c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=3; c.diffuse_bounces=2; c.use_adaptive_sampling=True; c.adaptive_threshold=.05
sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'
print(cnt,flush=True); bpy.ops.render.render(write_still=True)
