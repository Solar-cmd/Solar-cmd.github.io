import bpy,bmesh,math,sys,json,os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
D=os.path.dirname(os.path.abspath(__file__)); A=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection
X=lambda p:(p-360)/40; Y=lambda p:(220-p)/40
KX=lambda c:32+c*83.4; KY=lambda r:208+r*104; NX=lambda i:292+i*78
CELLS=[(KX(i%8),KY(i//8)) for i in range(16)]; TURN=[.34,.55,.4,.35]
srgb=lambda h:tuple(((v/12.92) if v<=.04045 else ((v+.055)/1.055)**2.4) for v in (int(h[i:i+2],16)/255 for i in (1,3,5)))+(1,)
# ---------- materials
def mat(n,col,rough=.5,metal=0,coat=0,bump=0,scale=60,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=srgb(col); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    if bump:
        nz=t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=3; co=t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'],nz.inputs['Vector'])
        bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.004; t.links.new(nz.outputs['Fac'],bp.inputs['Height']); t.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    return m
def img(m,f,data=True):
    """a flat map laid over the machine from above"""
    t=m.node_tree; g=t.nodes.new('ShaderNodeNewGeometry'); mp=t.nodes.new('ShaderNodeMapping'); mp.vector_type='POINT'; mp.inputs['Scale'].default_value=(1/18,1/11,0); mp.inputs['Location'].default_value=(.5,.5,0)
    t.links.new(g.outputs['Position'],mp.inputs['Vector']); i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{D}/{f}.png'); i.extension='CLIP'
    if data: i.image.colorspace_settings.name='Non-Color'
    t.links.new(mp.outputs['Vector'],i.inputs['Vector']); return i
def mixc(m,fac,a,b):
    t=m.node_tree; x=t.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; t.links.new(fac,x.inputs['Factor'])
    for v,k in((a,'A'),(b,'B')):
        s=[q for q in x.inputs if q.name==k and q.type=='RGBA'][0]
        if isinstance(v,tuple): s.default_value=v
        else: t.links.new(v,s)
    return [o for o in x.outputs if o.type=='RGBA'][0]
def printed(n,col,ink,**k):
    m=mat(n,col,**k); o=mixc(m,img(m,'print').outputs['Color'],srgb(col),srgb(ink)); m.node_tree.links.new(o,m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); return m
SOFT=dict(rough=.46,bump=.35,scale=55)
case=printed('case','#ebe5d8','#3b3833',**SOFT); inner=mat('inner','#d3cdbf',**SOFT); cap=printed('cap','#f5f0e5','#3b3833',rough=.38,bump=.2,scale=70); go=printed('go','#ec5514','#2a0f03',rough=.36,bump=.2,scale=70)
knob=mat('knob','#3a3835',.36,.75); knobt=mat('knobtop','#6b6862',.3,.9); white=mat('white','#f5f2ea',.4)
glass=mat('glass','#070707',.06,0,1); steel=mat('steel','#b9b8b4',.28,1); gold=mat('gold','#d9ae55',.25,1); black=mat('black','#151514',.5); rubber=mat('rubber','#1b1b1a',.75,bump=.4,scale=80); cone=mat('cone','#262522',.62,bump=.5,scale=30)
sil=mat('silicone','#d8d6cf',.42,Subsurface_Weight=.25); foil=mat('foil','#c9c8c4',.3,.85,bump=.6,scale=6); redw=mat('red','#b5301a',.45); tape=mat('tape','#d9a02b',.35); cer=mat('ceramic','#b59468',.5)
pcb=mat('pcb','#123a2d',.34,0,.35)
def _p():
    t=pcb.node_tree; b=t.nodes['Principled BSDF']; s=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(img(pcb,'pcb').outputs['Color'],s.inputs['Color'])
    c=mixc(pcb,s.outputs['Red'],srgb('#0f3326'),srgb('#1f5c45')); c=mixc(pcb,s.outputs['Green'],c,srgb('#dcb056')); c=mixc(pcb,s.outputs['Blue'],c,srgb('#e9e6dc')); t.links.new(c,b.inputs['Base Color']); t.links.new(s.outputs['Green'],b.inputs['Metallic'])
    bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=.01; bp.inputs['Strength'].default_value=.5; ad=t.nodes.new('ShaderNodeMath'); t.links.new(s.outputs['Red'],ad.inputs[0]); t.links.new(s.outputs['Green'],ad.inputs[1]); t.links.new(ad.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs['Normal'],b.inputs['Normal'])
_p()
lit=glass.copy(); lit.name='lit'; _b=lit.node_tree.nodes['Principled BSDF']; lit.node_tree.links.new(img(lit,'screen',False).outputs['Color'],_b.inputs['Emission Color']); _b.inputs['Emission Strength'].default_value=1.1
label=mat('label','#f05a1a',.4,0,.4)
def _l():
    t=label.node_tree; g=t.nodes.new('ShaderNodeNewGeometry'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/9,1/5.5,0); mp.inputs['Location'].default_value=(-(X(250)-4.5)/9,-(Y(230)-2.75)/5.5,0); i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{D}/batt.png'); i.extension='EXTEND'
    t.links.new(g.outputs['Position'],mp.inputs[0]); t.links.new(mp.outputs[0],i.inputs[0]); t.links.new(i.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color'])
_l()
# ---------- shapes
G={n:bpy.data.objects.new(n,None) for n in ('knobs','lid','keys','board','guts','base')}
for g in G.values(): C.objects.link(g)
def add(n,bm,m,part,bev=0,seg=3,smooth=True):
    me=bpy.data.meshes.new(n); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(n,me); C.objects.link(o)
    for q in (m if isinstance(m,list) else [m]): me.materials.append(q)
    if part: o.parent=G[part]
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(50); b.harden_normals=False
    if smooth:
        for p in me.polygons: p.use_smooth=True
        bpy.context.view_layer.objects.active=o; 
        for q in S.objects: q.select_set(q==o)
        bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
    return o
def rrect(cx,cy,w,h,r,n=10):
    P=[]
    for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for k in range(n+1): a=math.radians(a0+90*k/n); P.append((cx+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)))
    return P
def prism(bm,P,z0,z1,mi=0):
    a=[bm.verts.new((x,y,z0)) for x,y in P]; b=[bm.verts.new((x,y,z1)) for x,y in P]; n=len(P); F=[bm.faces.new(a[::-1]),bm.faces.new(b)]+[bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i])) for i in range(n)]
    for f in F: f.material_index=mi
circ=lambda cx,cy,r,n=48:[(cx+r*math.cos(2*math.pi*k/n),cy+r*math.sin(2*math.pi*k/n)) for k in range(n)]
def solid(n,Ps,m,part,**k):
    bm=bmesh.new()
    for P,z0,z1 in Ps: prism(bm,P,z0,z1)
    return add(n,bm,m,part,**k)
def cut(o,Ps):
    c=solid('cut',Ps,black,None,smooth=False); md=o.modifiers.new('x','BOOLEAN'); md.object=c; md.operation='DIFFERENCE'; md.solver='EXACT'; 
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='x'); bpy.data.objects.remove(c)
def lathe(n,prof,m,part,cx,cy,z,seg=96,flute=0,fr=(0,0)):
    bm=bmesh.new(); R=[]
    for j,(r,h) in enumerate(prof):
        ring=[]
        for k in range(seg):
            q=r*(1-flute*(k%4<2)) if fr[0]<=j<=fr[1] and flute else r; a=2*math.pi*k/seg; ring.append(bm.verts.new((q*math.cos(a),q*math.sin(a),h)))
        R.append(ring)
    for a,b in zip(R,R[1:]):
        for k in range(seg): bm.faces.new((a[k],a[(k+1)%seg],b[(k+1)%seg],b[k]))
    bm.faces.new(R[-1]); bm.faces.new(R[0][::-1]); o=add(n,bm,m,part); o.location=(cx,cy,z); return o
FULL=rrect(0,0,18,11,.75,16)
# base tray
o=solid('tray',[(FULL,0,.72)],case,'base'); cut(o,[(rrect(0,0,17.5,10.5,.52,16),.16,2)])
o.data.materials.clear(); o.data.materials.append(inner)
b=o.modifiers.new('b','BEVEL'); b.width=.07; b.segments=4; b.limit_method='ANGLE'; b.angle_limit=math.radians(50)
solid('ribs',[([(x-.05,-5.2),(x+.05,-5.2),(x+.05,5.2),(x-.05,5.2)],.15,.3) for x in(-7,-5,-3,-1,1,3,5,7)]+[([(-8.7,y-.05),(8.7,y-.05),(8.7,y+.05),(-8.7,y+.05)],.15,.3) for y in(-3.4,0,3.4)],inner,'base',bev=.02,seg=2)
CORN=[(X(x),Y(y)) for x,y in((34,34),(686,34),(34,406),(686,406))]
for x,y in CORN:
    lathe('boss',[(.42,0),(.36,.5),(.2,.5),(.2,.2)],inner,'base',x,y,.15,48); lathe('insert',[(.19,0),(.19,.46),(.12,.46),(.12,.2)],gold,'base',x,y,.2,32); lathe('foot',[(.5,0),(.5,.08),(.45,.12)],rubber,'base',x*.96,y*.94,-.1,48)
# battery and speaker
solid('cell',[(rrect(X(250),Y(230),9.4,6.4,.35),.24,.62)],foil,'guts',bev=.12,seg=5); solid('label',[(rrect(X(250),Y(230),8.6,5.3,.12),.6,.632)],label,'guts'); solid('tape',[(rrect(X(250),Y(230)+3.32,9.0,.62,.05),.3,.56)],tape,'guts',bev=.05)
sx,sy=X(622),Y(112); lathe('basket',[(1.5,0),(1.6,.12),(2,.3),(2,.42),(1.86,.42),(1.86,.36)],steel,'guts',sx,sy,.2,128); lathe('surround',[(1.86,.36),(1.8,.44),(1.7,.46),(1.6,.42),(1.54,.36),(.7,.2),(.62,.2)],cone,'guts',sx,sy,.2,128); lathe('dust',[(.68,.2),(.6,.31),(.42,.38),(.2,.41),(.02,.42)],black,'guts',sx,sy,.2,96)
def wire(P,m,part,r=.055):
    c=bpy.data.curves.new('w','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=5; s=c.splines.new('BEZIER'); s.bezier_points.add(len(P)-1)
    for q,p in zip(s.bezier_points,P): q.co=p; q.handle_left_type=q.handle_right_type='AUTO'
    c.materials.append(m); o=bpy.data.objects.new('w',c); C.objects.link(o); o.parent=G[part]
for k,m in((0,redw),(1,black)):
    wire([(X(330)+k*.22,Y(98),.45),(X(338)+k*.22,Y(78),.5),(X(372),Y(58)-k*.16,.5),(X(440),Y(60)-k*.16,.5)],m,'guts'); wire([(sx-1.7,sy-.9-k*.3,.45),(sx-2.4,sy-1.3-k*.2,.5),(X(505),Y(150)-k*.2,.5)],m,'guts',.045)
solid('plug',[(rrect(X(452),Y(63),.7,.55,.05),.36,.64)],white,'guts',bev=.03); solid('plug2',[(rrect(X(496),Y(154),.6,.5,.05),.36,.6)],white,'guts',bev=.03)
# board
PZ=.78; o=solid('pcb',[(rrect(0,0,17.3,10.3,.45,12),PZ,PZ+.1)],pcb,'board'); cut(o,[(circ(x,y,.11,24),0,2) for x,y in[(X(x),Y(y)) for x,y in((24,24),(696,24),(24,416),(696,416))]]+[(circ(X(647),Y(102),1.35,64),0,2)])
T=PZ+.1; chips=[]
def chip(px,py,w,h,t=.14,pins=0):
    solid('ic',[(rrect(X(px),Y(py),w,h,.03,3),T+.02,T+t)],black,'board',bev=.02,seg=2)
    if pins:
        P=[]
        for k in range(pins):
            f=(k-(pins-1)/2)*(w*.86/(pins-1))
            for s in(-1,1): P+=[([(X(px)+f-.025,Y(py)+s*(w/2+.12)-.12),(X(px)+f+.025,Y(py)+s*(w/2+.12)-.12),(X(px)+f+.025,Y(py)+s*(w/2+.12)+.12),(X(px)+f-.025,Y(py)+s*(w/2+.12)+.12)],T,T+.05),([(X(px)+s*(w/2+.12)-.12,Y(py)+f-.025),(X(px)+s*(w/2+.12)+.12,Y(py)+f-.025),(X(px)+s*(w/2+.12)+.12,Y(py)+f+.025),(X(px)+s*(w/2+.12)-.12,Y(py)+f+.025)],T,T+.05)]
        solid('pins',P,steel,'board',smooth=False)
for i in range(4): # the four knobs sit on real encoders
    x,y=X(NX(i)+28),Y(100); solid('pot',[(rrect(x,y,1.1,1.1,.08,4),T,T+.34)],steel,'board',bev=.03); lathe('shaft',[(.34,0),(.34,.1),(.26,.12),(.26,.22),(.15,.22),(.15,.72)],steel,'board',x,y,T+.34,40)
    chip(NX(i)+28,166,.34,.26,.09)
chip(300,182,.9,.9,.13,8); chip(560,182,.62,.62,.12,6)
import random; random.seed(4)
R=[];E=[]
for k in range(46):
    px=random.choice([random.uniform(288,560),random.uniform(20,700)]); py=random.choice([18,196,302,306,424,196]); x,y=X(px),Y(py); v=random.random()<.5; w,h=(.2,.1) if v else (.1,.2)
    R.append((rrect(x,y,w*.6 if v else w,h if v else h*.6,.01,2),T,T+.08)); E.append((rrect(x,y,w,h,.01,2),T,T+.075))
solid('r',R,cer,'board',smooth=False); solid('e',E,steel,'board',smooth=False)
o=solid('usb',[(rrect(X(600),5.02,.9,.7,.03),T-.02,T+.3)],steel,'board',bev=.12,seg=5)
solid('lcdframe',[(rrect(X(148),Y(102),6.5,4.2,.12),T,T+.36)],black,'board',bev=.03); LCD=solid('lcd',[(rrect(X(148),Y(102),6.2,3.9,.1),T+.3,T+.4)],lit,'board',bev=.02)
# keys on their silicone mat
o=solid('mat',[(rrect(0,Y(304),17,5.3,.25),T+.03,T+.08)],sil,'keys',bev=.015,seg=2)
for i,(x,y) in enumerate(CELLS): lathe('dome',[(.72,0),(.5,.12),(.42,.14),(.3,.14)],sil,'keys',X(x+36),Y(y+44),T+.07,48)
CAPS=[]
for i,(x,y) in enumerate(CELLS):
    bm=bmesh.new(); cx,cy=X(x+36),Y(y+44); W,H=1.78,2.18; rings=[]
    for dz,ins,rad in((0,.0,.24),(.3,.0,.24),(.45,.015,.24),(.50,.045,.225),(.525,.10,.19),(.52,.18,.15),(.505,.38,.12),(.495,.62,.08)): rings.append([bm.verts.new((px,py,T+.2+dz)) for px,py in rrect(cx,cy,W-2*ins,H-2*ins,rad,10)])
    for a,b in zip(rings,rings[1:]):
        n=len(a)
        for k in range(n): bm.faces.new((a[k],a[(k+1)%n],b[(k+1)%n],b[k]))
    bm.faces.new(rings[-1]); bm.faces.new(rings[0][::-1]); o=add('key',bm,go if i==15 else cap,'keys'); CAPS.append(o)
# lid
LZ=.74; TOP=1.5; o=solid('lid',[(FULL,LZ,TOP)],case,'lid'); cut(o,[(rrect(0,0,17.5,10.5,.52,16),0,TOP-.2)])
H=[(rrect(X(x+36),Y(y+44),1.94,2.34,.3,8),0,3) for x,y in CELLS]+[(rrect(X(148),Y(102),6,3.7,.28,8),0,3)]+[(circ(X(NX(i)+28),Y(100),.4,40),0,3) for i in range(4)]+[(circ(X(612+a*14),Y(46+b*14),.088,20),0,3) for a in range(6) for b in range(9)]
cut(o,H); b=o.modifiers.new('b','BEVEL'); b.width=.055; b.segments=4; b.limit_method='ANGLE'; b.angle_limit=math.radians(60); b.use_clamp_overlap=True
# knobs: turned, fluted, with a line milled in
KN=[]
for i in range(4):
    x,y=X(NX(i)+28),Y(100); o=lathe('knob',[(.68,.0),(.7,.03),(.7,.80),(.67,.87),(.6,.90)],knob,'knobs',x,y,TOP+.04,192,.035,(1,2)); t=lathe('top',[(.6,.90),(.585,.93),(.55,.935),(.0001,.92)],knobt,'knobs',x,y,TOP+.04,96)
    p=solid('mark',[(rrect(0,.36,.085,.4,.04,4),.9,.955)],white,'knobs'); p.location=(x,y,TOP+.04); p.rotation_euler[2]=-math.radians(TURN[i]*270-135); KN.append(p)
# ---------- studio
fl=bpy.data.meshes.new('f'); fl.from_pydata([(-90,-90,-.1),(90,-90,-.1),(90,90,-.1),(-90,90,-.1)],[],[(0,1,2,3)]); fo=bpy.data.objects.new('f',fl); C.objects.link(fo); fo.is_shadow_catcher=True
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.97,.97,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.6
def area(loc,to,sz,e,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=sz; l.energy=e; l.color=col; o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-24,16,30),(0,0,3),(16,16),9000,(1,.96,.9)); area((26,18,16),(0,0,4),(4,26),3600,(.9,.95,1)); area((6,-34,14),(0,0,4),(26,5),1500)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); C.objects.link(cam); S.camera=cam; cam.data.lens=110; cam.data.sensor_width=36; cam.data.clip_end=500
ss=lambda a,b,v:(lambda k:k*k*(3-2*k))(min(1,max(0,(v-a)/(b-a)))); mix=lambda a,b,k:a+(b-a)*k
OUT=dict(knobs=15.2,lid=12.4,keys=9.6,board=6.5,guts=3.3,base=0)
def pose(t):
    """0 hero, .4 fully open, .6 still open but turned, 1 from above"""
    o=ss(.04,.40,t)*(1-ss(.62,.88,t)); f=ss(.66,1,t)
    for i,(n,z) in enumerate(OUT.items()):
        G[n].location.z=z*o
    az=math.radians(mix(mix(-58,-38,ss(0,.62,t)),-90,f)); el=math.radians(mix(mix(38,25,o),89.9,f)); d=mix(mix(72,93,o),61.5,f); tg=Vector((0,0,mix(mix(.6,7.9,o),1.5,f)))
    cam.location=tg+Vector((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el)))*d; cam.rotation_euler=(tg-cam.location).to_track_quat('-Z','Y').to_euler(); bpy.context.view_layer.update()
R=S.render; R.engine='CYCLES'; R.film_transparent=True; R.image_settings.file_format='PNG'; R.image_settings.color_mode='RGBA'; R.use_persistent_data=True
cy=S.cycles; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_use_gpu=True; cy.max_bounces=6; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.03
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',d.type=='METAL') for d in pr.devices]; cy.device='GPU'
S.view_settings.view_transform='Khronos PBR Neutral'; S.view_settings.exposure=-.12
def size(w,h,s): R.resolution_x,R.resolution_y=w,h; R.resolution_percentage=100; cy.samples=s
def shoot(p): R.filepath=p; bpy.ops.render.render(write_still=True)
def at(v): q=w2c(S,cam,Vector(v)); return [round(q.x,4),round(1-q.y,4)]
import time
if A[0]=='test':
    size(640,560,32)
    for t in A[1:]: t0=time.time(); pose(float(t)); shoot(f'{D}/out/t{t}.png'); print('TIME',t,round(time.time()-t0,1),flush=True)
exec(open(f'{D}/more.py').read()) if os.path.exists(f'{D}/more.py') else None
