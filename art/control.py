# Builds the painter's control images from Overture Maps (OpenStreetMap) and the AWS terrain tiles. 1 map unit = 1/600 deg lon, 1/1000 deg lat.
import json,math,sys,glob,re,numpy as np,pyarrow.parquet as pq,shapely
from PIL import Image,ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf, map_coordinates, zoom
OUT=sys.argv[1]; S=5; W,H=1380,1180; Image.MAX_IMAGE_PIXELS=None
def T(n): 
  t=pq.read_table(f'/tmp/geo/{n}.parquet'); return np.array(t['subtype'].to_pylist(),object),np.array(t['class'].to_pylist(),object),shapely.from_wkb(np.array(t['geometry'].to_pylist(),object))
def xf(g): return shapely.transform(g,lambda c:np.c_[(c[:,0]+4.95)*600,(53.6-c[:,1])*1000])
def paint(gs,m=None,v=255,minw=0):
  m=m or Image.new('L',(W*S,H*S)); d=ImageDraw.Draw(m)
  for g in shapely.get_parts(gs):
    k=g.geom_type
    if k=='Polygon':
      d.polygon([tuple(p) for p in np.asarray(g.exterior.coords)*S],fill=v)
      for h in g.interiors: d.polygon([tuple(p) for p in np.asarray(h.coords)*S],fill=0)
    elif k=='LineString' and minw: d.line([tuple(p) for p in np.asarray(g.coords)*S],fill=v,width=minw,joint='curve')
  return m
A=lambda m:np.asarray(m)>0
st,cl,g=T('land'); poly=shapely.get_dimensions(g)==2; g=xf(g)
land=A(paint(g[(st=='land')&poly])); print('land',land.mean(),flush=True)
np.save(OUT+'/land.npy',land)
wood=A(paint(g[(st=='forest')&poly])); sand=A(paint(g[((st=='sand')|(cl=='shingle'))&poly])); rock=A(paint(g[np.isin(cl,['bare_rock','scree','rock','cliff'])&poly])); heath=A(paint(g[np.isin(cl,['heath','scrub'])&poly])); 
st2,cl2,w=T('water'); w=xf(w); p2=shapely.get_dimensions(w)==2
big=np.isin(st2,['lake','reservoir','water','lagoon','river','canal'])&p2&(shapely.area(w)>.02)&(cl2!='wastewater')
inl=paint(w[big]); inl=paint(w[(cl2=='river')&~p2],inl,255,3); inl=A(inl)&land
su,cu,u=T('land_use'); u=xf(u); up=shapely.get_dimensions(u)==2
town=A(paint(u[np.isin(cu,['residential','retail','industrial','commercial'])&up])); quarry=A(paint(u[(cu=='quarry')&up])); farm=A(paint(u[(cu=='farmland')&up]))
fe=json.load(open('/tmp/geo/wal.json'))['features']; N=['Isle of Anglesey','Gwynedd','Conwy','Denbighshire','Flintshire','Wrexham']
zone=paint(xf(np.array([shapely.geometry.shape(f['geometry']).buffer(.01) for f in fe if f['properties']['LAD13NM'] in N],object)))
b=lambda m,s:(np.clip(gf(m.astype('f4'),s),0,1)*255).astype('u1')
zn=np.asarray(zone.resize((W,H))).astype('f4')/255; zn=np.asarray(Image.fromarray((gf(zn,9)*255).astype('u1')).resize((W*S,H*S),Image.BICUBIC))
d1=edt(~land).astype('f4')/S; d2=edt(land).astype('f4')/S
Image.fromarray((np.clip(.5+(np.minimum(d2,40)/80-np.minimum(d1,40)/80),0,1)*65535).astype('u2')).save(OUT+'/coast.png'); print('coast',flush=True)
Image.fromarray(np.dstack([b(sand,1),b(inl,.8),b(rock|quarry,1.5)])).save(OUT+'/a.png',compress_level=1)
Image.fromarray(np.dstack([b(wood,2),b(town,2),b(heath,2)])).save(OUT+'/b.png',compress_level=1)
Image.fromarray(np.dstack([zn,b(farm,2),zn*0])).save(OUT+'/c.png',compress_level=1)
# elevation, resampled from web mercator to the map grid
fs=[tuple(map(int,re.findall(r'(\d+)_(\d+)',f)[0])) for f in glob.glob('/tmp/geo/dem/*.png')]; x0=min(a for a,_ in fs);y0=min(c for _,c in fs);x1=max(a for a,_ in fs);y1=max(c for _,c in fs)
M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),'f4')
for a,c in fs:
  q=np.asarray(Image.open(f'/tmp/geo/dem/{a}_{c}.png').convert('RGB')).astype('f4'); M[(c-y0)*256:(c-y0+1)*256,(a-x0)*256:(a-x0+1)*256]=q[...,0]*256+q[...,1]+q[...,2]/256-32768
n=2048*256; lat=53.6-(np.arange(H*2)+.5)/2000; lon=(np.arange(W*2)+.5)/1200-4.95
py=(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n-y0*256; px=(lon+180)/360*n-x0*256
E=map_coordinates(M,np.meshgrid(py,px,indexing='ij'),order=1); E=np.where(land[::S//2+0,::S//2+0][:H*2,:W*2] if 0 else True,np.maximum(E,0),0); np.save(OUT+'/dem.npy',E.astype('f4')); print('dem',E.max())
np.savez(OUT+'/m.npz',land=land[::S,::S],d2=d2[::S,::S],inl=inl,wood=wood,town=town[::S,::S],zone=zn[::S,::S],sand=sand[::S,::S])
Image.fromarray(np.dstack([land*90+wood*60,land*140+wood*50,inl*255+(~land)*150]).astype('u1')).resize((1380,1180)).save('/tmp/work/ctl.png')
