import sys,json,math,subprocess,collections
PART=int(sys.argv[1]);sys.argv=["x"] # 1 상도동까지, 2 한강대교부터
src=open('/home/claude/seoul-tourism-student-apps/namsan-run/tools/build_map.py').read()
i=src.find('BT=pq.read_table');ns={}
exec(compile(src[:i],'x','exec'),ns);exec(compile(src[i:src.index("kn=np.array")],'x','exec'),ns)
rows=ns['rows'];S=ns['STEP'];J=json.loads(subprocess.check_output(['node','-e',"const C=require('/home/claude/seoul-tourism-student-apps/namsan-run/js/course.js').makeCourse(),D=C.map;console.log(JSON.stringify(D.bld.map(b=>{const q=C.nearest(b[0]+D.x0,b[1]+D.z0);return [b[0]+D.x0,b[1]+D.z0,b[2],b[3],q.d,q.dist,b[5],b[6],b[7]];})))"]))
B2=ns['B']**2;grid=collections.defaultdict(list)
for r in rows: grid[(int(r[0]//40),int(r[1]//40))].append(r)
out=[];miss=0
for n,(x,z,w,d,D,dist,fl,st,fr) in enumerate(J):
    if (D>=1700)==(PART==1): continue
    best=None;bd=9e9;wd=w*d
    for a in range(-1,2):
        for b in range(-1,2):
            for r in grid.get((int(x//40)+a,int(z//40)+b),[]):
                e=abs(math.log(r[2]*r[3]/wd));q=math.hypot(r[0]-x,r[1]-z)
                if e<.10 and q+e*120<bd: bd=q+e*120;best=r
    if best is None: miss+=1;continue
    out.append([n,1 if best[5] else 0,1 if best[7] else 0,round(best[6])])
json.dump(out,open('/home/user/fl.json','w'));print(len(out),'miss',miss)

# ---- 둘째 단계: map.js에 적는다
# 높이 자료가 없는 건물을 이웃 아파트 높이로 어림했던 것을, 제 터 크기로만 다시 어림한다
import json,re,random,collections
p='/home/claude/seoul-tourism-student-apps/namsan-run/js/map.js';s=open(p).read()
i=s.index('"bld":')+6;dec=json.JSONDecoder();B,e=dec.raw_decode(s[i:])
r=random.Random(18);was=collections.Counter();now=collections.Counter()
for n,known,apt,area in json.load(open('/home/user/fl.json')):
    b=B[n]
    if known or (apt and b[5]>=6): continue
    was[b[5]]+=1
    f=2 if area<90 else 3 if area<180 else 4 if area<350 else 5 if area<800 else 6 if area<1800 else 8
    if PART==2 and area>=800: f+=3 if area<1800 else 5 # 용산과 서울역 둘레의 큰 터는 사무 건물
    f=max(1,f+(1 if r.random()<.22 else -1 if r.random()<.2 else 0)); now[f]+=1
    k=r.random();b[5]=f;b[6]=2 if f>=8 else ((1 if k<.46 else 5 if k<.7 else 0) if b[7] else (0 if k<.62 else 5))
open(p,'w').write(s[:i]+json.dumps(B,separators=(',',':'))+s[i+e:])
print(sorted(was.items()),sorted(now.items()))
