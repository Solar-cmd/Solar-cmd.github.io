# The turntable on Runout's page: 24 small grey pictures as the camera moves round and the arm tracks in.
# They are only ever read as brightness, one cell of type to a few pixels, so they are tiny.
#   Blender -b --factory-startup -P runout_deck.py -- <out folder> [frame]
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
out, only = a[0], int(a[1]) if len(a) > 1 else None
S = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
S.render.engine = "CYCLES"; S.cycles.samples = 24; S.cycles.use_denoising = True
S.render.threads_mode = "FIXED"; S.render.threads = 3
S.render.resolution_x, S.render.resolution_y = 240, 200
S.view_settings.view_transform = "Standard"
S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "BW"
S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True
S.world.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)

# nothing is lit: each part gives off the brightness it should have as type, so the disc, label and arm stay apart at any angle
def glow(name, value, edge=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    e, o = n.new("ShaderNodeEmission"), n.new("ShaderNodeOutputMaterial"); l.new(e.outputs[0], o.inputs[0]); e.inputs[0].default_value = (*[value] * 3, 1)
    if edge: # darker where it turns away, so tubes look round
        w, r = n.new("ShaderNodeLayerWeight"), n.new("ShaderNodeMapRange"); w.inputs[0].default_value = .5
        r.inputs[3].default_value = value; r.inputs[4].default_value = edge; l.new(w.outputs["Facing"], r.inputs[0]); l.new(r.outputs[0], e.inputs[1]); e.inputs[0].default_value = (1, 1, 1, 1)
    return m
def groove():
    m = glow("wax", 1); n, l = m.node_tree.nodes, m.node_tree.links; e = next(x for x in n if x.type == "EMISSION")
    def op(kind, *v):
        q = n.new("ShaderNodeMath"); q.operation = kind
        for i, x in enumerate(v): (l.new(x, q.inputs[i]) if hasattr(x, "links") else setattr(q.inputs[i], "default_value", x))
        return q.outputs[0]
    g, x = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeSeparateXYZ"); l.new(g.outputs["Position"], x.inputs[0])
    turn = n.new("ShaderNodeValue"); turn.name = "turn"
    ang, rad = op("ARCTAN2", x.outputs[1], x.outputs[0]), op("SQRT", op("ADD", op("MULTIPLY", x.outputs[0], x.outputs[0]), op("MULTIPLY", x.outputs[1], x.outputs[1])))
    shine = op("POWER", op("ABSOLUTE", op("COSINE", op("SUBTRACT", ang, turn.outputs[0]))), 16) # two opposite wedges of light, as on real vinyl
    rings = op("ADD", op("MULTIPLY", op("SINE", op("MULTIPLY", rad, 95)), .035), .13)
    v = op("ADD", rings, op("MULTIPLY", shine, .42))
    l.new(op("MULTIPLY", v, op("SUBTRACT", 1, op("MULTIPLY", op("LESS_THAN", x.outputs[2], .029), .85))), e.inputs[1])
    return m
wax, paper, metal, dark, ink = groove(), glow("paper", .82), glow("metal", 1, .35), glow("dark", 0), glow("ink", .02)
rim = glow("rim", .7)
def lathe(name, pts, m, steps=160):
    me = bpy.data.meshes.new(name); vs, fs = [], []
    for i in range(steps):
        t = i / steps * math.tau
        vs += [(r * math.cos(t), r * math.sin(t), z) for r, z in pts]
    n = len(pts)
    for i in range(steps):
        for j in range(n - 1):
            p, q = i * n + j, ((i + 1) % steps) * n + j
            fs.append((p, q, q + 1, p + 1))
    me.from_pydata(vs, [], fs); me.materials.append(m); o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    return o
# the record, with a gap between songs every so often
pts, r = [(.36, .03)], .40
for w in (.13, .11, .15, .12, .07):
    pts += [(r, .034), (r + w, .034), (r + w + .004, .024), (r + w + .014, .024)]; r += w + .018
pts += [(1.0, .036)]
rec = lathe("record", pts, wax)
lab = lathe("label", [(.018, .037), (.355, .037), (.36, .03)], paper)
for ang, x, w, h in ((0, .2, .2, .035), (0, .2, .13, .02), (math.pi, .2, .16, .03)):
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object
    o.scale = (w, h, 1); d = x + (.05 if w == .13 else 0)
    o.location = (0, d if not ang else -d, .039); o.data.materials.append(ink); o.parent = lab
pin = lathe("pin", [(.0, .11), (.012, .1), (.016, .03)], metal, 24)
lathe("rim", [(1.0, .037), (1.022, .02), (1.0, 0)], rim)
plat = lathe("platter", [(1.0, -.01), (1.06, -.02), (1.07, -.05), (1.07, -.1), (1.05, -.12)], glow("side", .16))
for i in range(90): # the dots round the platter's edge
    t = i / 90 * math.tau
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=.02, location=(1.072 * math.cos(t), 1.072 * math.sin(t), -.07)); bpy.context.object.data.materials.append(metal)
# the arm: a pivot, an S-shaped tube, a head and a needle
piv = Vector((1.3, .62, 0)); arm = bpy.data.objects.new("arm", None); S.collection.objects.link(arm); arm.location = piv
L = 1.36
cu = bpy.data.curves.new("tube", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = .034; cu.bevel_resolution = 6; sp = cu.splines.new("BEZIER")
P = [(.36, 0, .2), (0, 0, .2), (-.45, .06, .195), (-.92, -.05, .17), (-L + .16, -.02, .13)]
sp.bezier_points.add(len(P) - 1)
for b, q in zip(sp.bezier_points, P): b.co = q; b.handle_left_type = b.handle_right_type = "AUTO"
tube = bpy.data.objects.new("tube", cu); S.collection.objects.link(tube); tube.data.materials.append(metal); tube.parent = arm
def box(name, loc, size, m, rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = size; o.location = loc; o.rotation_euler[2] = rot
    o.data.materials.append(m); o.parent = arm; b = o.modifiers.new("b", "BEVEL"); b.width = .014; b.segments = 3; return o
box("head", (-L + .06, -.035, .118), (.25, .12, .03), metal, .2); box("cart", (-L + .03, -.04, .08), (.15, .085, .05), paper, .2); box("lift", (-L - .085, -.11, .13), (.02, .1, .014), metal, .5)
bpy.ops.mesh.primitive_cone_add(radius1=.012, radius2=.001, depth=.04, location=(-L - .02, -.05, .045), rotation=(math.pi, 0, 0)); bpy.context.object.data.materials.append(metal); bpy.context.object.parent = arm
bpy.ops.mesh.primitive_cylinder_add(radius=.1, depth=.2, location=(.36, 0, .2), rotation=(0, math.pi / 2, 0), vertices=48); bpy.context.object.data.materials.append(metal); bpy.context.object.parent = arm
bpy.ops.mesh.primitive_cylinder_add(radius=.13, depth=.3, location=(*piv.xy, .06), vertices=48); bpy.context.object.data.materials.append(metal)
bpy.ops.mesh.primitive_plane_add(size=9, location=(0, 0, -.13)); bpy.context.object.data.materials.append(dark)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(cam); S.camera = cam; cam.data.lens = 50
N = 24
for f in range(N) if only is None else [only]:
    k = f / (N - 1); t = math.radians(-78 + 50 * k); d = 3.35 - .5 * k
    cam.location = (d * math.cos(t) * .86, d * math.sin(t) * .86, 1.75 - .55 * k)
    cam.rotation_euler = (Vector((.2, .08, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    rec.rotation_euler[2] = lab.rotation_euler[2] = -k * math.tau * 1.5
    arm.rotation_euler[2] = math.radians(66 - 21 * k)
    wax.node_tree.nodes["turn"].outputs[0].default_value = t + math.radians(-34 + 50 * k)
    S.render.filepath = f"{out}/deck{f:02d}.png"; bpy.ops.render.render(write_still=True)
