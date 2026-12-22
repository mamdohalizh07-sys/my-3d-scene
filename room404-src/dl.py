import json,sys,os,urllib.request,concurrent.futures as cf
res=sys.argv[1]; kind=sys.argv[2]; names=sys.argv[3:]
def get(u,p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True)
    r=urllib.request.Request(u,headers={'User-Agent':'curl/8'})
    d=urllib.request.urlopen(r,timeout=90).read(); open(p,'wb').write(d)
def one(n):
    try:
        d=json.loads(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/'+n,headers={'User-Agent':'curl/8'}),timeout=60).read())
        if kind=='m':
            b=d['blend'][res]['blend']; get(b['url'],f'm/{n}/{n}.blend')
            for k,v in b['include'].items(): get(v['url'],f'm/{n}/{k}')
        else:
            for k in ('Diffuse','Rough','nor_gl'):
                f=d[k][res]['jpg']; get(f['url'],f't/{n}/{k}.jpg')
        return n,'ok'
    except Exception as e: return n,repr(e)
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(one,names):
        if r[1]!='ok': print(r)
