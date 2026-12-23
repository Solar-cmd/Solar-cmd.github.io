import array
ZK=T+.2+.5
def marks():
    r={}
    for i,(x,y) in enumerate(CELLS): r[f'k{i}']=at((X(x),Y(y),ZK))+at((X(x+72),Y(y+88),ZK))
    for i in range(4): a=at((X(NX(i)+28)-.7,Y(100)+.7,TOP+.95)); b=at((X(NX(i)+28)+.7,Y(100)-.7,TOP+.95)); r[f'n{i}']=a+b
    r['lcd']=at((X(28),Y(28),TOP))+at((X(268),Y(176),TOP)); r['body']=at((-9,5.5,TOP))+at((9,-5.5,TOP)); return r
EDGE=dict(knobs=(X(NX(3)+28)+.7,Y(100),TOP+.5),lid=(9,0,1.1),keys=(8.5,-2,1.2),board=(8.65,0,.85),guts=(sx+2,sy,.5),base=(9,0,.4))
def edges():
    out={}
    for n,(x,y,z) in EDGE.items():
        o=G[n].location.z; best=None
        W={'lid':(9,5.5),'keys':(8.5,2.6),'board':(8.65,5.15),'base':(9,5.5)}.get(n)
        P=[(x,y,z+o)] if not W else [(a*W[0]*.97,b*W[1]*.97+(Y(304) if n=='keys' else 0),z+o) for a in(-1,1) for b in(-1,1)]
        out[n]=max((at(p) for p in P),key=lambda q:q[0])
    return out
def coat(c,s): 
    for m,h in((case,c),(inner,s)):
        t=m.node_tree; b=t.nodes['Principled BSDF']; mx=[n for n in t.nodes if n.type=='MIX']
        if mx: [q for q in mx[0].inputs if q.name=='A' and q.type=='RGBA'][0].default_value=srgb(h)
        else: b.inputs['Base Color'].default_value=srgb(h)
def ink(h): [q for q in [n for n in case.node_tree.nodes if n.type=='MIX'][0].inputs if q.name=='B' and q.type=='RGBA'][0].default_value=srgb(h)
COATS=dict(chalk=('#ebe5d8','#d3cdbf','#3b3833'),moss=('#7d8c6b','#6d7a5e','#171c11'),brick=('#bd5a3f','#a84c34','#240b05'),slate=('#3c4046','#33363b','#d6d9dc'))
def side():
    fo.hide_render=True; pose(0); cam.data.type='ORTHO'; cam.data.ortho_scale=19.2; cam.location=(0,-80,1.15); cam.rotation_euler=(math.radians(90),0,0)
N=76
if A[0]=='seq':
    size(1280,1120,48); os.makedirs(D+'/seq',exist_ok=True); J={}
    for i in range(N):
        t=i/(N-1); pose(t); J[i]=edges()
        p=f'{D}/seq/{i:03d}.png'
        if not os.path.exists(p): shoot(p); print('TIME',i,flush=True)
    json.dump(J,open(D+'/edges.json','w'))
if A[0]=='stills':
    os.makedirs(D+'/still',exist_ok=True); size(2240,1960,96); pose(0); shoot(D+'/still/hero.png'); pose(1); json.dump(marks(),open(D+'/marks.json','w'))
    for k in KN: k.hide_render=True
    lit.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0
    for n,(a,b,c) in COATS.items():
        coat(a,b); ink(c)
        for o in CAPS: o.location.z=0
        shoot(f'{D}/still/{n}.png')
        for o in CAPS: o.location.z=-.13
        shoot(f'{D}/still/{n}-down.png'); print('TIME',n,flush=True)
    coat(*COATS['chalk'][:2]); ink(COATS['chalk'][2])
    for o in CAPS: o.location.z=0
    for k in KN: k.hide_render=False
    side(); size(2000,420,96); shoot(D+'/still/side.png')
if A[0]=='try':
    size(800,700,32)
    for t in (0,.5): pose(t); shoot(f'{D}/out/t{t}.png')
    pose(1); shoot(f'{D}/out/t1.png'); side(); size(1000,210,32); shoot(D+'/out/side.png')
if A[0]=='part': # part FIRST LAST REST: a short session, resting between frames, stopping if a part comes out black
    size(1280,1120,48); os.makedirs(D+'/seq2',exist_ok=True); R.threads_mode='FIXED'; R.threads=2; n0=None
    import numpy as np
    for i in range(int(A[1]),min(N,int(A[2]))):
        p=f'{D}/seq2/{i:03d}.png'
        if os.path.exists(p): continue
        pose(i/(N-1)); shoot(p); im=bpy.data.images.load(p); a=np.empty(1280*1120*4,'f4'); im.pixels.foreach_get(a); a=a.reshape(-1,4); bad=((a[:,3]>.98)&(a[:,:3].max(1)<.02)).mean(); bpy.data.images.remove(im); print('FRAME',i,round(float(bad)*100,2),flush=True)
        if bad>.035: os.remove(p); print('BLACK',i,flush=True); break
        time.sleep(float(A[3]))
