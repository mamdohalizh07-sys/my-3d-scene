import bpy,math,os,sys
from math import radians as rad, pi
from mathutils import Vector,Matrix
HERE=os.getcwd()
def start():
    MC.clear();bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene
C=lambda:bpy.context.scene.collection
def img(p,nc=False):
    i=bpy.data.images.load(os.path.join(HERE,p),check_existing=True)
    if nc:i.colorspace_settings.name='Non-Color'
    return i
MC={}
PRE={'ivory':((.75,.68,.52),.35,0),'blk':((.01,.01,.01),.6,0),'pipe':((.35,.35,.36),.4,.8),'page':((.75,.66,.48),.8,0),'kp':((.06,.06,.065),.4,.7)}
def mat(name,col=(.5,.5,.5),rough=.5,metal=0,tex=None,scale=1,tint=None,emit=None,es=1,rot=0,picture=None,bump=.6,coat=0,sat=1,box=True):
    if name in MC:return MC[name]
    if len(col)==0:col,rough,metal=PRE[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Coat Weight'].default_value=coat
    def tx(p,nc):
        t=n.new('ShaderNodeTexImage');t.image=img(p,nc)
        if box:
            t.projection='BOX';t.projection_blend=.1;l.new(mp.outputs[0],t.inputs[0])
        else:
            l.new(uv.outputs['UV'],t.inputs[0])
        return t
    if tex or picture:
        uv=n.new('ShaderNodeTexCoord')
        if box:
            mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(scale,)*3;mp.inputs['Rotation'].default_value=rot if isinstance(rot,tuple) else (0,0,rot)
            l.new(uv.outputs['Object'],mp.inputs[0])
    if picture:
        t=tx(picture,False);o=t.outputs[0];l.new(o,b.inputs['Base Color'])
        if emit: l.new(o,b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=es
    elif tex:
        t=tx(f't/{tex}/Diffuse.jpg',False);o=t.outputs[0]
        if sat!=1:
            h=n.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=sat;l.new(o,h.inputs['Color']);o=h.outputs[0]
        if tint:
            x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;l.new(o,x.inputs[6]);x.inputs[7].default_value=(*tint,1);o=x.outputs[2]
        l.new(o,b.inputs['Base Color'])
        r=tx(f't/{tex}/Rough.jpg',True);l.new(r.outputs[0],b.inputs['Roughness'])
        g=tx(f't/{tex}/nor_gl.jpg',True);bw=n.new('ShaderNodeBump');bw.inputs['Strength'].default_value=bump*.4;bw.inputs['Distance'].default_value=.01;l.new(t.outputs[0],bw.inputs['Height']);l.new(bw.outputs[0],b.inputs['Normal'])
        n.remove(g)
    if emit and not picture:
        b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=es
    MC[name]=m;return m
def box(name,c,s,m,bev=.004,rot=0,parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.name=name;o.scale=s;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler[2]=rot;o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=2
    return o
def cyl(name,c,r,h,m,axis='Z',r2=None,v=48,bev=.002):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=h,location=c);o=bpy.context.object;o.name=name
    if axis=='X':o.rotation_euler[1]=pi/2
    if axis=='Y':o.rotation_euler[0]=pi/2
    o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=2;b.limit_method='ANGLE'
    bpy.ops.object.shade_smooth_by_angle(angle=.6);return o
def sph(c,r,m,sc=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=c,segments=32,ring_count=16);o=bpy.context.object;o.scale=sc;o.data.materials.append(m);bpy.ops.object.shade_smooth();return o
def tor(c,R,r,m,axis='Z'):
    bpy.ops.mesh.primitive_torus_add(location=c,major_radius=R,minor_radius=r,major_segments=64);o=bpy.context.object;o.data.materials.append(m);bpy.ops.object.shade_smooth()
    if axis=='X':o.rotation_euler[1]=pi/2
    if axis=='Y':o.rotation_euler[0]=pi/2
    return o
def quad(name,pts,m):
    me=bpy.data.meshes.new(name);me.from_pydata(pts,[],[(0,1,2,3)]);uv=me.uv_layers.new()
    for i,u in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[i].uv=u
    o=bpy.data.objects.new(name,me);me.materials.append(m);C().objects.link(o);return o
def group(name,obs,loc=(0,0,0),rz=0,s=1):
    e=bpy.data.objects.new(name,None);C().objects.link(e)
    for o in obs:
        if o.parent is None:o.parent=e
    e.location=loc;e.rotation_euler[2]=rz;e.scale=(s,)*3;return e
def ph(n,loc,rz=0,s=1,keep=None,drop=None,shift=(0,0,0)):
    with bpy.data.libraries.load(os.path.join(HERE,f'm/{n}/{n}.blend')) as (a,b):b.objects=a.objects
    obs=[]
    for o in b.objects:
        if o is None:continue
        bad=o.type in('CAMERA','LIGHT') or o.name.startswith(('wdg','WGT','Sphere_stash')) or (keep and not keep(o.name)) or (drop and drop(o.name))
        if bad:bpy.data.objects.remove(o);continue
        C().objects.link(o);obs.append(o)
    for o in obs:
        if o.parent is None:o.location=o.location+Vector(shift)
    g=group(n,obs,loc,rz,s);return g,obs
def light(kind,loc,e,col,size=.1,rot=None,target=None,sy=None,spot=None):
    d=bpy.data.lights.new('L',kind);d.energy=e;d.color=col
    if kind=='AREA':
        d.size=size
        if sy:d.shape='RECTANGLE';d.size_y=sy
    else:d.shadow_soft_size=size
    if spot:d.spot_size=spot;d.spot_blend=.6
    o=bpy.data.objects.new('L',d);o.location=loc;C().objects.link(o)
    if target is not None:o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if rot:o.rotation_euler=rot
    o.visible_camera=False
    return o
def text(s,c,size,m,rot=(pi/2,0,0),ex=.006):
    d=bpy.data.curves.new('t','FONT');d.body=s;d.size=size;d.extrude=ex;d.align_x='CENTER';d.align_y='CENTER';d.bevel_depth=.001
    d.font=bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',check_existing=True) if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf') else d.font
    o=bpy.data.objects.new('t',d);o.location=c;o.rotation_euler=rot;d.materials.append(m);C().objects.link(o);return o
BR=lambda:mat('brass',(.62,.42,.17),.28,1)
WOOD=lambda:mat('dwood',tex='dark_wooden_planks',scale=.7,tint=(.42,.2,.11),rot=(0,pi/2,0),bump=.4)
def door(cx,y,front=-1,num=None,ang=0,mail=False):
    """door leaf; front=-1 faces -Y"""
    w=mat('doorw',tex='dark_wooden_planks',scale=.5,tint=(.5,.2,.1),rot=(0,pi/2,0),bump=.3);obs=[]
    obs.append(box('leaf',(0.47,0,1.05),(.94,.05,2.1),w))
    for x in(.26,.68):
        for z,h in((.45,.6),(1.05,.36),(1.65,.62)):
            for f in(-1,1):
                obs.append(box('p',(x,f*.03,z),(.32,.02,h),w,.012));obs.append(box('p',(x,f*.042,z),(.24,.014,h-.09),w,.007))
    for f in(-1,1):
        obs.append(box('pl',(.87,f*.03,1.02),(.05,.008,.2),BR()));obs.append(cyl('kn',(.87,f*.06,1.05),.011,.07,BR(),'Y'));obs.append(box('hn',(.82,f*.092,1.05),(.13,.016,.02),BR(),.006))
        obs.append(cyl('kh',(.87,f*.034,.97),.008,.006,mat('blk',(.01,.01,.01),.6),'Y'));obs.append(cyl('pe',(.47,f*.05,1.55),.012,.012,BR(),'Y'))
    if num:obs.append(text(num,(.47,front*.054,1.68),.13,BR()))
    e=group('door',obs,(cx-.47,y,0),ang);return e
def rotary(loc,rz,s=1):
    bk=mat('bake',(.012,.011,.012),.12,0,coat=.6);obs=[]
    # body
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,.055));b=bpy.context.object;me=b.data
    for v in me.vertices:
        x,y,z=v.co;top=z>0
        v.co=Vector((x*(.15 if top else .22),(y*(.1 if top else .2))+(.03 if top else 0),z*.11))
    b.data.materials.append(bk);q=b.modifiers.new('b','BEVEL');q.width=.022;q.segments=6;bpy.ops.object.shade_smooth();obs.append(b)
    for x in(-.055,.055):
        obs.append(box('cr',(x,.03,.125),(.022,.06,.04),bk,.008))
    # handset
    obs.append(cyl('hs',(0,.03,.165),.014,.17,bk,'X',bev=.004))
    for x in(-.1,.1):
        obs.append(sph((x,.03,.158),.034,bk,(1,1,.85)));obs.append(cyl('ear',(x,.03,.135),.031,.03,bk,'Z',.026,bev=.006))
    # dial on sloping front
    n=Vector((0,-.11,.08)).normalized();ctr=Vector((0,-.043,.066))
    D=[]
    D.append(cyl('d0',(0,0,.0),.058,.012,mat('ivory',(.75,.68,.52),.35)));D.append(tor((0,0,.008),.056,.004,BR()))
    d=cyl('d1',(0,0,.012),.05,.004,mat('chrome',(.55,.55,.55),.18,1));D.append(d);cut=[]
    for i in range(10):
        a=rad(60-i*30);h=cyl('h',(.037*math.cos(a),.037*math.sin(a),.0148),.0085,.002,mat('ivory',()),bev=0);D.append(h)
        D.append(tor((.037*math.cos(a),.037*math.sin(a),.0155),.0088,.0011,BR()))
        D.append(text(str((i+1)%10),(.037*math.cos(a),.037*math.sin(a),.0165),.011,mat('blk',()),(0,0,0),.0003))
    D.append(cyl('dc',(0,0,.016),.018,.006,mat('red',(.35,.02,.02),.3)))
    g=group('dial',D,ctr);g.rotation_euler=n.to_track_quat('Z','Y').to_euler();obs.append(g)
    return group('phone',obs,loc,rz,s)
def safe(loc,rz,opened):
    g=mat('safeg',tex='green_metal_rust',scale=1.6,tint=(.5,.55,.5),bump=.3);dk=mat('safei',(.05,.05,.05),.5,.6);st=mat('steel',(.55,.55,.56),.25,1);obs=[]
    W,D,H,t=.72,.6,.8,.06
    for c,s in(((0,0,t/2),(W,D,t)),((0,0,H-t/2),(W,D,t)),((-W/2+t/2,0,H/2),(t,D,H)),((W/2-t/2,0,H/2),(t,D,H)),((0,D/2-.02,H/2),(W,.04,H))):obs.append(box('s',c,s,g,.01))
    obs.append(box('sh',(0,.02,.42),(W-2*t,D-.12,.015),dk,.002))
    d=[]
    w,h=W-2*t-.01,H-2*t-.01
    d.append(box('dr',(w/2,0,h/2),(w,.07,h),g,.012));d.append(box('dr2',(w/2,-.038,h/2),(w-.12,.01,h-.12),g,.005))
    d.append(box('din',(w/2,.045,h/2),(w-.05,.03,h-.05),st,.01))
    for k in range(3):d.append(cyl('bolt',(w-.02,.045,.15+k*.18),.016,.07,st,'X'))
    # wheel handle
    cx,cz=w*.5,h*.33;d.append(cyl('hub',(cx,-.075,cz),.026,.07,BR(),'Y'))
    for k in range(5):
        a=k*2*pi/5+.3;o=cyl('sp',(cx+.05*math.cos(a),-.1,cz+.05*math.sin(a)),.008,.1,BR());o.rotation_euler=(0,pi/2-a,0);d.append(o);d.append(sph((cx+.105*math.cos(a),-.1,cz+.105*math.sin(a)),.014,BR()))
    # 4 number drums
    d.append(box('win',(cx,-.05,h*.68),(.3,.03,.1),BR(),.006))
    for k in range(4):
        d.append(cyl('dm',(cx-.099+k*.066,-.055,h*.68),.034,.05,mat('ivory',()),'X'));d.append(text('0',(cx-.099+k*.066,-.0895,h*.68),.045,mat('blk',()),ex=.0004))
    q=quad('pq',[(cx-.12,-.0445,h*.82),(cx+.12,-.0445,h*.82),(cx+.12,-.0445,h*.82+.08),(cx-.12,-.0445,h*.82+.08)],mat('plq',picture='gen/plaque.png',box=False,rough=.3,metal=.6));d.append(q)
    for z in(.12,h-.12):d.append(cyl('hg',(-.012,-.03,z),.014,.09,st))
    dg=group('sdoor',d,(-W/2+t+.005,-D/2+.035,t+.005),rad(-112) if opened else 0);obs.append(dg)
    if opened:
        obs.append(box('ledger',(-.02,-.05,.45),(.28,.36,.045),mat('lth',tex='brown_leather',scale=3,tint=(.5,.16,.12)),.006,.15));obs.append(box('pg',(-.018,-.052,.45),(.272,.352,.036),mat('page',(.75,.66,.48),.8),.001,.15))
        obs.append(box('cash',(.05,0,.085),(.2,.26,.05),mat('page',()),.003,-.2));obs.append(light('POINT',(0,-.15,.68),1.6,(1,.75,.45),.03))
    return group('safe',obs,loc,rz)
def curtain(x0,x1,y,z0,z1,m):
    N=90;vs=[];fs=[]
    for j in(0,1,2,3,4,5,6):
        z=z0+(z1-z0)*j/6
        for i in range(N+1):
            u=i/N;vs.append((x0+(x1-x0)*u,y+.045*math.sin(u*38+.4*math.sin(j))*(1-.35*j/6)+.012*math.sin(u*91),z))
    for j in range(6):
        for i in range(N):a=j*(N+1)+i;fs.append((a,a+1,a+N+2,a+N+1))
    me=bpy.data.meshes.new('cu');me.from_pydata(vs,[],fs);o=bpy.data.objects.new('cu',me);C().objects.link(o);me.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    return o
X,Y,Z=2.6,3.0,2.9
MOONS=['m3','m5','m1','m4','m2']; MY=[-1.75+i*.68 for i in range(5)]
def build(mode='lit',safe_open=False,door_open=False,niche=False,drawer=False,panel_open=True):
    S=start();lit=mode=='lit'
    wm=mat('wall',picture='gen/wall.png',scale=1.25,rough=.75);  # damask * grime
    nt=wm.node_tree;b=nt.nodes['Principled BSDF'];src=b.inputs['Base Color'].links[0].from_socket
    mp=[n for n in nt.nodes if n.type=='MAPPING'][0]
    g=nt.nodes.new('ShaderNodeTexImage');g.image=img('t/worn_plaster_wall/Diffuse.jpg');g.projection='BOX';mp2=nt.nodes.new('ShaderNodeMapping');mp2.inputs['Scale'].default_value=(.42,)*3;nt.links.new([n for n in nt.nodes if n.type=='TEX_COORD'][0].outputs['Object'],mp2.inputs[0]);nt.links.new(mp2.outputs[0],g.inputs[0])
    nz=nt.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=1.1;nz.inputs['Detail'].default_value=9;nt.links.new(mp2.outputs[0],nz.inputs[0]);cr=nt.nodes.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].position=.6;cr.color_ramp.elements[1].position=.66;nt.links.new(nz.outputs[0],cr.inputs[0])
    mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';nt.links.new(cr.outputs[0],mx.inputs[0]);nt.links.new(src,mx.inputs[6]);nt.links.new(g.outputs[0],mx.inputs[7])
    # stains
    n2=nt.nodes.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=2;n2.inputs['Detail'].default_value=6;nt.links.new(mp2.outputs[0],n2.inputs[0]);c2=nt.nodes.new('ShaderNodeValToRGB');c2.color_ramp.elements[0].position=.3;c2.color_ramp.elements[0].color=(.3,.25,.2,1);c2.color_ramp.elements[1].position=.6;nt.links.new(n2.outputs[0],c2.inputs[0]);c2.color_ramp.elements[1].color=(.7,.62,.6,1)
    m3=nt.nodes.new('ShaderNodeMix');m3.data_type='RGBA';m3.blend_type='MULTIPLY';m3.inputs[0].default_value=1;nt.links.new(mx.outputs[2],m3.inputs[6]);nt.links.new(c2.outputs[0],m3.inputs[7]);nt.links.new(m3.outputs[2],b.inputs['Base Color'])
    bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.25;bp.inputs['Distance'].default_value=.01;nt.links.new(cr.outputs[0],bp.inputs['Height']);bp.invert=True;nt.links.new(bp.outputs[0],b.inputs['Normal'])
    fl=mat('floor',tex='herringbone_parquet',scale=.55,tint=(.42,.27,.19),bump=.5);ce=mat('ceil',tex='worn_plaster_wall',scale=.33,tint=(.62,.55,.47),sat=.5);wd=WOOD()
    box('floor',(0,0,-.05),(2*X+.4,2*Y+.4,.1),fl,0);box('ceil',(0,0,Z+.05),(2*X+.4,2*Y+.4,.1),ce,0)
    DX=-.4
    # north wall w/ door opening
    a,bb=DX-.52,DX+.52
    box('n1',((-X-.2+a)/2,Y+.1,Z/2),(a+X+.2,.2,Z),wm,0);box('n2',((X+.2+bb)/2,Y+.1,Z/2),(X+.2-bb,.2,Z),wm,0);box('n3',(DX,Y+.1,(Z+2.13)/2),(1.04,.2,Z-2.13),wm,0)
    box('e',(X+.1,0,Z/2),(.2,2*Y,Z),wm,0);box('w',(-X-.1,0,Z/2),(.2,2*Y,Z),wm,0)
    # south with window
    wx0,wx1,wz0,wz1=-2.05,-.85,.95,2.35
    box('s1',((-X-.2+wx0)/2,-Y-.1,Z/2),(wx0+X+.2,.2,Z),wm,0);box('s2',((X+.2+wx1)/2,-Y-.1,Z/2),(X+.2-wx1,.2,Z),wm,0);box('s3',((wx0+wx1)/2,-Y-.1,wz0/2),(wx1-wx0,.2,wz0),wm,0);box('s4',((wx0+wx1)/2,-Y-.1,(Z+wz1)/2),(wx1-wx0,.2,Z-wz1),wm,0)
    sk=mat('sky',picture='gen/sky.png',box=False,emit=True,es=.5 if lit else 1.1);quad('sky',[(wx1+.3,-Y-.35,wz0-.2),(wx0-.3,-Y-.35,wz0-.2),(wx0-.3,-Y-.35,wz1+.2),(wx1+.3,-Y-.35,wz1+.2)],sk)
    for x in(wx0+.03,(wx0+wx1)/2,wx1-.03):box('wf',(x,-Y-.06,(wz0+wz1)/2),(.05,.06,wz1-wz0),wd)
    for z in(wz0+.03,1.75,wz1-.03):box('wf',((wx0+wx1)/2,-Y-.06,z),(wx1-wx0,.055,.05),wd)
    box('sill',((wx0+wx1)/2,-Y+.03,wz0-.02),(1.4,.16,.04),wd)
    cm=mat('curt',(.13,.012,.014),.85);curtain(-2.45,-1.85,-Y+.13,.05,2.55,cm);curtain(-1.02,-.5,-Y+.13,.05,2.55,cm);cyl('rod',(-1.45,-Y+.13,2.56),.016,2.15,BR(),'X')
    for x in(-2.54,-.36):sph((x,-Y+.13,2.56),.03,BR())
    # wainscot + mouldings
    def wains(p0,p1,ax,s):
        L=p1-p0;c=(p0+p1)/2;k=max(1,round(L/.55))
        def B(u,o,z,su,so,sz,bv=.006):
            if ax=='x':box('wn',(u,s*(Y-o),z),(su,so,sz),wd,bv)
            else:box('wn',(s*(X-o),u,z),(so,su,sz),wd,bv)
        B(c,.01,.45,L,.02,.9,0);B(c,.022,.92,L,.045,.045);B(c,.018,.08,L,.036,.16)
        for i in range(k):
            u=p0+(i+.5)*L/k;q=L/k-.12;B(u,.024,.5,q,.012,.56,.005);B(u,.032,.5,q-.09,.01,.47,.004)
    wains(-X,a-.07,'x',1);wains(bb+.07,X,'x',1);wains(-X,X,'x',-1);wains(-Y,Y,'y',1);wains(-Y,Y,'y',-1)
    for z,q in((Z-.04,.09),(Z-.11,.05)):
        for s in(1,-1):box('cr',(0,s*(Y-q/2),z),(2*X,q,.07),wd,.015);box('cr',(s*(X-q/2),0,z),(q,2*Y,.07),wd,.015)
    # door frame
    for x in(DX-.55,DX+.55):box('df',(x,Y-.02,1.08),(.12,.1,2.16),wd,.012)
    box('df',(DX,Y-.02,2.18),(1.26,.12,.12),wd,.012)
    door(DX,Y+.03,-1,ang=rad(-75) if False else (rad(68) if door_open else 0))
    if door_open:
        box('cf',(DX,Y+1.6,-.05),(3,3,.1),mat('carp',(.2,.02,.02),.9),0);box('cw',(DX,Y+2.6,1.5),(4,.1,3),mat('cwall',(.4,.3,.2),.8),0);light('AREA',(DX,Y+1.5,2.6),50,(1,.8,.55),1.2,target=(DX,Y,.6));light('AREA',(DX,Y+.9,1.3),30,(1,.82,.58),.8,target=(DX,0,.8),sy=1.8)
    # keypad
    kp=mat('kp',(.06,.06,.065),.4,.7);box('kp',(.42,Y-.018,1.32),(.15,.036,.24),kp,.01);box('ks',(.42,Y-.038,1.4),(.115,.006,.045),mat('kscr',(.01,.01,.01),.2,emit=(.9,.02,.01),es=.7 if lit else .15),.002)
    for r in range(4):
        for c in range(3):box('k',(.42+(c-1)*.036,Y-.04,1.345-r*.034),(.028,.01,.026),mat('kb',(.45,.43,.4),.5),.003)
    # emergency lamp over door
    cyl('em',(DX,Y-.05,2.42),.05,.07,mat('kp',()),'Y');sph((DX,Y-.095,2.42),.045,mat('emr',(.5,.02,.02),.3,emit=(1,.04,.02),es=1.2 if lit else 14))
    # panel (open door)
    pg,po=ph('power_box_01',(1.25,Y-.115,1.52),0,.95)
    cyl('cd',(1.25,Y-.03,2.35),.018,.95,mat('pipe',(.35,.35,.36),.4,.8));cyl('cd',(1.1,Y-.03,2.35),.012,.95,mat('pipe',()))
    # clock
    cg,co=ph('vintage_grandfather_clock_01',(-1.62,Y-.27,0),0)
    for o in co:
        if 'Hand' in o.name:o.rotation_euler[1]=rad(55 if 'Hour' in o.name else 200)
    # west wall: moons, safe, bookshelf
    for i,(m,y) in enumerate(zip(MOONS,MY)):
        g,obs=ph('fancy_picture_frame_02',(-X+.0,y,1.62),pi/2,.86)
        if niche and m=='m4':
            g.rotation_euler[2]=pi/2;g.location=(-X+.42,y-.27,1.62);g.rotation_euler[2]=rad(172)
            box('nh',(-X+.006,y,1.62),(.012,.34,.42),mat('hole',(.004,.004,.004),1),0);box('nf',(-X+.012,y,1.41),(.02,.36,.02),wd,.003)
            ph('small_plastic_torch',(-X+.06,y,1.445),.6,1)
        for o in obs:
            if 'canvas' in o.name:
                me=o.data;o.data=me=me.copy();me.materials.clear();me.materials.append(mat('mo'+m,picture=f'gen/{m}.png',box=False,rough=.45))
                vs=[v.co for v in me.vertices];lo=[min(v[k] for v in vs) for k in(0,2)];hi=[max(v[k] for v in vs) for k in(0,2)]
                uv=me.uv_layers.active
                for l in me.loops:
                    v=me.vertices[l.vertex_index].co;uv.data[l.index].uv=((v.x-lo[0])/(hi[0]-lo[0]),(v.z-lo[1])/(hi[1]-lo[1]))
        light('SPOT',(-X+.5,y,2.55),14,(1,.75,.45),.03,target=(-X,y,1.55),spot=rad(60)) if lit else 0
    box('plinth',(-X+.36,-.4,.12),(.72,.86,.24),wd,.01);safe((-X+.36,-.4,.24),pi/2,safe_open)
    ph('wooden_bookshelf_worn',(-X+.33,2.05,0),pi/2,.92)
    for r,z in enumerate((.33,.63,.92,1.2,1.5)):
        for k,(n,sh) in enumerate((('book_encyclopedia_set_01',0),)):
            for j in range(2 if r%2 else 1):
                g,obs=ph(n,(-X+.42,1.53+j*.5+r*.05,z*.92+.02),pi/2,.8)
    # east wall: desk
    dg,dobs=ph('metal_office_desk',(X-.52,.75,0),-pi/2)
    if drawer:
        for o in dobs:
            if o.name.startswith('metal_office_desk_drawer_01') or o.name.startswith('metal_office_desk_drawer_04'):pass
    DZ=.79
    lg,_=ph('desk_lamp_arm_01',(X-.35,1.55,DZ),rad(-55),.62)
    rotary((X-.5,.12,DZ+.0),-pi/2,1.15)
    ph('vintage_radio_transceiver',(X-.42,.82,DZ),-pi/2,1.0,drop=lambda n:'antenna' in n or 'cable' in n or 'plug' in n or 'morse' in n)
    q=quad('letter',[(X-.7,1.34,DZ+.003),(X-.7,1.08,DZ+.003),(X-.38,1.1,DZ+.003),(X-.38,1.36,DZ+.003)],mat('letter',picture='gen/letter.png',box=False,rough=.8))
    ph('ornate_mirror_01',(X,.75,1.75),-pi/2,1.15)
    ph('painted_wooden_chair_01',(X-1.35,1.0,0),rad(115));
    for m in bpy.data.materials:
        if m.name.startswith('painted_wooden_chair'):
            nt=m.node_tree;b=nt.nodes.get('Principled BSDF')
            if b and b.inputs['Base Color'].links:
                s=b.inputs['Base Color'].links[0].from_socket;x=nt.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;nt.links.new(s,x.inputs[6]);x.inputs[7].default_value=(.16,.07,.04,1);nt.links.new(x.outputs[2],b.inputs['Base Color'])
    # TV corner SE-E
    ph('ClassicConsole_01',(X-.33,-1.15,0),-pi/2,.75);ph('Television_01',(X-.36,-1.15,.71),rad(-90),.95)
    # bed
    ph('GothicBed_01',(1.05,-Y+1.08,0),pi)
    ph('ClassicNightstand_01',(-.05,-Y+.27,0),pi,.95)
    ph('vintage_oil_lamp',(-.12,-Y+.28,.665),0,.62);
    quad('news',[(.2,-Y+.38,.668),(-.02,-Y+.42,.668),(-.0,-Y+.2,.668),(.22,-Y+.18,.668)],mat('letter',picture='gen/letter.png',box=False,rough=.8))
    cyl('fz',(.06,-Y+.44,.678),.012,.07,mat('ivory',()),'X');
    for x in(.03,.09):cyl('fc',(x,-Y+.44,.678),.0128,.014,BR(),'X')
    sg,so=ph('vintage_suitcase',(0,0,0),rad(195),1,keep=lambda n:'_01_' in n);bpy.context.view_layer.update()
    pp=[o.matrix_world@Vector(c) for o in so if o.type=='MESH' for c in o.bound_box];mc=[(min(p[k] for p in pp)+max(p[k] for p in pp))/2 for k in(0,1)];sg.location=(1.1-mc[0],-.58-mc[1],0)
    quad('rug',[(-1.15,-1.45,.006),(1.15,-1.45,.006),(1.15,1.95,.006),(-1.15,1.95,.006)],mat('rug',picture='gen/rug.png',box=False,rough=.95))
    ph('Chandelier_01',(0,.1,Z),.3,1.05);
    W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.05,.08,.14,1);W.node_tree.nodes['Background'].inputs[1].default_value=.03
    warm=(1,.7,.43)
    light('AREA',((wx0+wx1)/2,-Y+.02,1.7),22 if lit else 40,(.35,.55,1),1.1,target=((wx0+wx1)/2+.6,0,.4),sy=1.3)
    if lit:
        for k in range(6):
            t=k*pi/3+.3;light('POINT',(.29*math.cos(t),.1+.29*math.sin(t),Z-.86),24,warm,.12)
        light('AREA',(0,.1,Z-.9),36,warm,.8,target=(0,.1,0));light('SPOT',(X-.62,1.28,DZ+.42),30,(1,.7,.4),.05,target=(X-.6,.9,DZ),spot=rad(120))
        light('POINT',(-.12,-Y+.3,.93),7,(1,.55,.22),.05)
        light('POINT',(X-.75,-1.15,1.0),1.5,(.4,.6,1),.15)
    else:
        light('POINT',(DX,Y-.2,2.4),16,(1,.05,.02),.05);light('POINT',(X-.8,-1.15,1.0),2,(.35,.55,1),.15)
    return S
def setup(S,w,h,spp):
    S.render.engine='CYCLES';c=S.cycles;c.samples=spp;c.use_denoising=True;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.max_bounces=6;c.diffuse_bounces=3;c.glossy_bounces=3;c.sample_clamp_indirect=4;c.caustics_reflective=c.caustics_refractive=False
    S.render.resolution_x=w;S.render.resolution_y=h;S.render.use_persistent_data=True;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
    S.render.image_settings.file_format='PNG'
def cam(S,loc,target,fov,dof=None):
    d=bpy.data.cameras.new('c');d.sensor_fit='VERTICAL';d.angle=rad(fov);d.clip_start=.02;o=bpy.data.objects.new('c',d);C().objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.camera=o
    if dof:d.dof.use_dof=True;d.dof.focus_distance=(Vector(target)-Vector(loc)).length;d.dof.aperture_fstop=dof
    return o
def shot(S,name):
    S.render.filepath=os.path.join(HERE,'r',name+'.png');bpy.ops.render.render(write_still=True)
E=(0,0,1.5)
FACES={'n':(0,1,0),'e':(1,0,0),'s':(0,-1,0),'w':(-1,0,0),'u':(0,0,1),'d':(0,0,-1)}
def face(S,f):
    o=cam(S,E,(0,1,1.5),90);v=Vector(FACES[f])
    if f=='u':o.rotation_euler=(pi,0,0)   # looking up, top of image = -Y(south)
    elif f=='d':o.rotation_euler=(0,0,0) # looking down, top = +Y
    else:o.rotation_euler=v.to_track_quat('-Z','Y').to_euler()

def hall(variant):
    S=build.__globals__['start']();global MC
    b=mat('wall',picture='gen/wall.png',scale=1.25,rough=.7).node_tree;p=b.nodes['Principled BSDF'];src=p.inputs['Base Color'].links[0].from_socket
    n=b.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.5;n.inputs['Detail'].default_value=8;r=b.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[0].color=(.25,.2,.18,1);r.color_ramp.elements[1].position=.65;r.color_ramp.elements[1].color=(.8,.72,.7,1);x=b.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1
    b.links.new(n.outputs[0],r.inputs[0]);b.links.new(src,x.inputs[6]);b.links.new(r.outputs[0],x.inputs[7]);b.links.new(x.outputs[2],p.inputs['Base Color'])
    w=MC['wall'];wd=WOOD();ce=mat('ceil',tex='worn_plaster_wall',scale=.33,tint=(.55,.48,.42),sat=.5);L=10
    box('f',(0,-L/2,-.05),(2.2,L+.4,.1),mat('floor',tex='herringbone_parquet',scale=.55,tint=(.36,.22,.15)),0);box('c',(0,-L/2,2.75),(2.2,L+.4,.1),ce,0)
    has=variant!='gone'
    for s in(-1,1):
        box('w',(s*1.1,-L/2,1.35),(.2,L+.4,2.7),w,0);box('wn',(s*.99,-L/2,.46),(.03,L,.92),wd,0);box('wr',(s*.975,-L/2,.94),(.06,L,.05),wd);box('sk',(s*.98,-L/2,.08),(.05,L,.16),wd)
        for k in range(14):box('wp',(s*.965,-.45-k*.72,.52),(.025,.56,.55),wd,.01)
        for k,y in enumerate((-1.6,-4.3,-7)):
            y2=y;num=[['403','401','399'],['405','402','400']][s>0][k]
            box('fr',(s*.965,y2,1.08),(.09,1.18,2.2),wd,.012);door(0,0,-1,num);e=[o for o in bpy.data.objects if o.name.startswith('door') and o.type=='EMPTY'][-1]
        ys=0
    es=[o for o in bpy.data.objects if o.name.startswith('door') and o.type=='EMPTY'];i=0
    for s in(-1,1):
        for y in(-1.6,-4.3,-7):
            e=es[i];i+=1;e.rotation_euler[2]=rad(90 if s<0 else -90);e.location=(s*.915,y-.47 if s<0 else y+.47,0)
    if has:
        box('e1',(-.8,.1,1.35),(.56,.2,2.7),w,0);box('e2',(.8,.1,1.35),(.56,.2,2.7),w,0);box('e3',(0,.1,2.42),(1.04,.2,.58),w,0)
        for x_ in(-.55,.55):box('df',(x_,-.02,1.08),(.12,.1,2.16),wd,.012)
        box('df',(0,-.02,2.18),(1.26,.12,.12),wd,.012);door(0,.03,-1,'404',ang=rad(62) if variant=='open' else 0)
        for s in(-1,1):box('wn',(s*.8,-.01,.46),(.4,.03,.92),wd)
    else:
        box('e1',(0,.1,1.35),(2.2,.2,2.7),w,0);box('wn',(0,-.01,.46),(2.2,.03,.92),wd,0);box('wr',(0,-.025,.94),(2.2,.06,.05),wd)
        for x_ in(-.6,0,.6):box('wp',(x_,-.03,.52),(.46,.025,.55),wd,.01)
    for y in(0,-3.3,-6.6):quad('run',[(-.55,y-3.3,.005),(.55,y-3.3,.005),(.55,y,.005),(-.55,y,.005)],mat('rug',picture='gen/rug.png',box=False,rough=.95))
    dim={'title':1.8,'gone':6,'open':2}[variant]
    for y in(-3,-5.7,-8.4):
        for s in(-1,1):
            cyl('sc',(s*.985,y,1.62),.045,.03,BR(),'X');cyl('sa',(s*.94,y,1.64),.01,.1,BR(),'X');cyl('sh',(s*.89,y,1.72),.065,.13,mat('shade',(.8,.6,.35),.7,emit=(1,.55,.22),es=min(3*dim,5)),r2=.04);light('POINT',(s*.8,y,1.76),14*dim,(1,.62,.32),.05)
    if variant=='title':
        box('back',(0,.14,1.05),(1.2,.03,2.2),mat('hole',(.001,.001,.001),1),0)
        light('AREA',(0,-.12,.03),3,(1,.05,.02),.9,rot=(rad(90),0,0),sy=.03);light('SPOT',(0,-1.0,2.6),45,(1,.1,.06),.08,target=(0,0,1.3),spot=rad(75));sph((0,-.07,2.38),.045,mat('emr',(.5,.02,.02),.3,emit=(1,.03,.01),es=10));light('POINT',(0,-.2,2.38),7,(1,.05,.02),.04)
    if variant=='open':
        box('bk',(0,2.6,1.35),(4,.1,3),mat('glow',(.9,.7,.4),1,emit=(1,.62,.25),es=2.2),0);light('AREA',(0,1.9,1.4),170,(1,.78,.48),1.3,target=(0,-3,.5),sy=2);box('f2',(0,1.4,-.05),(2.2,2.8,.1),MC['floor'],0)
    W=bpy.data.worlds.new('w');S.world=W
    return S
