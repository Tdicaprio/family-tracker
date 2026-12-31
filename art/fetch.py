import sys,time,os,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,pyarrow.parquet as pq,inspect
R='overturemaps-us-west-2/release/2026-12-16.0/'
th,ty=sys.argv[1].split('/'); cols=sys.argv[2].split(',')
kw=dict(anonymous=True,region='us-west-2',proxy_options=os.environ['HTTPS_PROXY'])
ca=os.path.expanduser('~/.ccr/ca-bundle.crt')
try: s3=fs.S3FileSystem(tls_ca_file_path=ca,**kw)
except TypeError: fs.initialize_s3(fs.S3LogLevel.Error); s3=fs.S3FileSystem(**kw)
t=time.time(); d=ds.dataset(R+f'theme={th}/type={ty}/',filesystem=s3,format='parquet')
if cols==['?']: print(d.schema.names); sys.exit()
b=lambda k:pc.field('bbox',k)
f=(b('xmin')<-2.65)&(b('xmax')>-4.95)&(b('ymin')<53.6)&(b('ymax')>52.42)
T=d.to_table(columns=cols,filter=f); pq.write_table(T,f'/tmp/geo/{ty}.parquet'); print(ty,T.num_rows,round(time.time()-t))
