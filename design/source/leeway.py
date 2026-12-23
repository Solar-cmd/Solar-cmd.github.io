# Leeway's pictures: slim wing blades, repeated. blender -b --factory-startup -P leeway.py -- WIDTH SAMPLES scene…
import bpy, sys, math, time
from mathutils import Vector as V, Matrix as M
CROP = None
W, N, *SC = sys.argv[sys.argv.index('--') + 1:]; W = int(W); N = int(N)
if SC[0].startswith('@'): CROP = [float(v) for v in SC.pop(0)[1:].split(',')] # @left,bottom,right,top: only that part, at full size
def lerp(a, b, t): return a + (b - a) * t
def smooth(a, b, x): x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)

def blade(L, c, t, bend=0., taper=1., name='blade', nz=96, np=46):
    """an aerofoil section, chord along x, thickness along y, length along z, ends and both edges rounded"""
    pts = []
    for k in range(np):
        u = .5 - .5 * math.cos(math.pi * k / (np - 1)); th = 2.969 * math.sqrt(u) - 1.26 * u - 3.516 * u * u + 2.843 * u ** 3 - 1.02 * u ** 4
        e = max(0, (u - .98) / .02); pts.append((u - .5, max(th * .5, .15 * smooth(.2, .6, u)) * math.sqrt(max(0, 1 - e * e)) + .002))
    ring = [(x, y) for x, y in pts] + [(x, -y) for x, y in reversed(pts)]
    vs, fs, n = [], [], len(ring)
    for i in range(nz + 1):
        s = i / nz; s = lerp(s, .5 - .5 * math.cos(math.pi * s), .92); e = min(s, 1 - s) * L; r = c * .32; q = math.sqrt(max(0.0004, 1 - (1 - min(1, e / r)) ** 2)); w = c * lerp(1, taper, s) * lerp(.35, 1, q)
        z = (s - .5) * L; off = bend * (1 - (2 * s - 1) ** 2)
        for x, y in ring: vs.append((x * w, y * t * q + off, z))
    for i in range(nz):
        for j in range(n): a = i * n + j; b = i * n + (j + 1) % n; fs.append((a, b, b + n, a + n))
    fs.append(tuple(range(n))[::-1]); fs.append(tuple(range(nz * n, nz * n + n)))
    m = bpy.data.meshes.new(name); m.from_pydata(vs, [], fs); m.update()
    for p in m.polygons: p.use_smooth = True
    return m
def put(mesh, mat, x, axis_z, axis_x):
    z = axis_z.normalized(); xx = (axis_x - z * axis_x.dot(z)).normalized(); y = z.cross(xx)
    o = bpy.data.objects.new('b', mesh); o.matrix_world = M(((xx.x, y.x, z.x, x.x), (xx.y, y.y, z.y, x.y), (xx.z, y.z, z.z, x.z), (0, 0, 0, 1))); bpy.context.collection.objects.link(o)
    if not mesh.materials: mesh.materials.append(mat)
    return o
def cloth(name, col, through, glow=.4, rough=.38):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; n = t.nodes; p = n['Principled BSDF']; out = n['Material Output']
    p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Coat Weight'].default_value = .25; p.inputs['Coat Roughness'].default_value = .18
    # a very fine weave, only felt in the highlights
    tc = n.new('ShaderNodeTexCoord'); wv = n.new('ShaderNodeTexWave'); wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = 14; bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.
    t.links.new(tc.outputs['Object'], wv.inputs['Vector']); t.links.new(wv.outputs['Fac'], bp.inputs['Height']); t.links.new(bp.outputs['Normal'], p.inputs['Normal'])
    tr = n.new('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value = (*through, 1); mx = n.new('ShaderNodeMixShader'); mx.inputs['Fac'].default_value = glow
    t.links.new(p.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs['Surface']); return m
def light(loc, at, size, power, col, sy=None, shape='RECTANGLE'):
    d = bpy.data.lights.new('l', 'AREA'); d.energy = power; d.color = col; d.shape = shape; d.size = size; d.size_y = sy or size; o = bpy.data.objects.new('l', d); o.location = loc; o.rotation_euler = (V(at) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); o.visible_camera = False; return o
def world(low, high, amb, angle=0., a=0., b=1.):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; n = t.nodes; bg = n['Background']; out = n['World Output']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, angle); sp = n.new('ShaderNodeSeparateXYZ'); r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHERSTEP'; r.inputs[1].default_value = a; r.inputs[2].default_value = b
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs[6].default_value = (*low, 1); mix.inputs[7].default_value = (*high, 1)
    t.links.new(tc.outputs['Window'], mp.inputs['Vector']); t.links.new(mp.outputs[0], sp.inputs[0]); t.links.new(sp.outputs['Y'], r.inputs[0]); t.links.new(r.outputs[0], mix.inputs['Factor'])
    b2 = n.new('ShaderNodeBackground'); t.links.new(mix.outputs[2], b2.inputs['Color']); bg.inputs['Color'].default_value = (*amb, 1); lp = n.new('ShaderNodeLightPath'); mx = n.new('ShaderNodeMixShader')
    t.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); t.links.new(bg.outputs[0], mx.inputs[1]); t.links.new(b2.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs['Surface'])
def camera(loc, at, lens, f=None, focus=None, roll=0.):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); o.location = loc; o.rotation_euler = ((V(at) - V(loc)).to_track_quat('-Z', 'Y') @ __import__('mathutils').Quaternion((0, 0, 1), roll)).to_euler(); c.lens = lens; bpy.context.collection.objects.link(o); bpy.context.scene.camera = o
    if f: c.dof.use_dof = True; c.dof.aperture_fstop = f; c.dof.focus_distance = (V(focus) - V(loc)).length
CREAM, WARM = (.80, .74, .62), (1., .50, .16)
def path(n, P, D, roll, size, chord, mat, thick=.075, bend=.35):
    for i in range(n):
        q = i / (n - 1); d = D(q).normalized(); up = V((-.35, 0, 1)); up = (up - d * up.dot(d)).normalized(); side = d.cross(up); ph = roll(q); ax = up * math.cos(ph) + side * math.sin(ph); out = side * math.cos(ph) - up * math.sin(ph)
        put(blade(round(size(q), 3), chord, thick, bend, name=f'p{i}'), mat, P(q), ax, d * .8 + out * .75)
def curve(ax, ay, az, bz, fz, pz, dz=0.):
    P = lambda q: V((ax * (2 * q - 1), ay * math.sin((2 * q - 1) * 2.3), az * (2 * q - 1) + bz * math.sin((2 * q - 1) * fz + pz) + dz)); return P, lambda q: P(q + .001) - P(q - .001)

def ribbon():   # one long ribbon of blades that rolls over as it crosses the frame
    P, D = curve(10.2, 2.4, 3.3, 1.25, 3.0, .5, -1.5)
    path(118, P, D, lambda q: -.5 + 3.75 * smooth(.16, .96, q), lambda q: 3.0 + 3.1 * smooth(0, .75, q), .84, cloth('c', CREAM, WARM, .45), .07, .4)
    world((.46, .27, .155), (.018, .038, .062), (.06, .10, .16), .35, -.12, .98); light((10, 7, 3), (2, 0, 0), 6, 3400, (1, .66, .34)); light((-11, -3.5, 5), (-3, 0, -2), 2.2, 1500, (1, .82, .60)); light((-3, -9, 9), (0, 0, 0), 5, 420, (.62, .80, 1)); light((6, -10, 1), (4, 0, 0), 2.5, 560, (1, .86, .68)); camera((0, -17, .6), (-.5, 0, .7), 38)
def shell():    # a shell of blades on a pale ground
    mat = cloth('c', CREAM, WARM, .42); n = 104
    for i in range(n):
        q = i / n; a = q * math.pi * 4.4; r = .5 + 3.6 * q ** 1.25; c = V((math.cos(a), 0, math.sin(a))); p = c * (r + .9 + 1.5 * q) + V((0, 3.2 - 5.2 * q, 0)); me = blade(round(2.2 + 3.6 * q, 2), .5 + .75 * q, .07 + .05 * q, .3 + .5 * q, .8, name=f's{i}')
        tan = V((-math.sin(a), 0, math.cos(a))); put(me, mat, p, c + V((0, -.45, 0)) + tan * .5, tan * .75 + V((0, .66, 0)))
    world((.60, .46, .32), (.72, .63, .50), (.34, .33, .31), .3, .0, 1.); light((1.2, 8, .5), (0, 0, 0), 5, 2400, (1, .66, .32)); light((-8, -8, 8), (0, 0, 0), 5, 900, (.80, .90, 1)); light((9, -7, 3), (0, 0, 0), 3, 700, (1, .88, .72)); camera((-1.2, -14.5, .6), (-1.0, 0, -.3), 40)
def wall():     # a wall of tall blades, each turned a little further than the last
    mat = cloth('c', CREAM, WARM, .42); me = blade(17, .92, .09, .5)
    for i in range(92):
        a = (i - 46) * .25; th = .30 + 1.25 * math.sin(i * .075 - 1.5); put(me, mat, V((a, 2.0 * math.sin(i * .062 + .3), 0)), V((.42, .10 * math.sin(i * .1), 1)), V((math.cos(th), math.sin(th), 0)))
    world((.10, .06, .04), (.02, .032, .05), (.05, .08, .13)); light((9, 7, 3), (1, 0, 0), 5, 3600, (1, .62, .28), 12); light((7, -9, 8), (3, 0, 0), 2.5, 700, (1, .88, .72)); light((-9, -6, 5), (-3, 0, 0), 5, 320, (.55, .76, 1)); camera((1.7, -11.5, -1.6), (1.5, 0, .4), 34)
def field():    # rows of upright blades that all feel the same gust, seen from above
    mat = cloth('c', (.36, .47, .53), (.5, .72, .8), .25, .42); me = blade(1.5, .98, .15, 0., .74, nz=48)
    for r in range(34):
        for c in range(44):
            x = (c - 21.5) * .74 + (r % 2) * .37; y = (r - 12) * .82; th = .55 + 1.25 * math.sin(x * .24 + y * .17) + .45 * math.sin(y * .36 - x * .12 + 1); put(me, mat, V((x, y, 0)), V((.10 * math.cos(th), .10 * math.sin(th), 1)), V((math.cos(th), math.sin(th), 0)))
    g = bpy.data.meshes.new('g'); g.from_pydata([(-60, -60, -.8), (60, -60, -.8), (60, 90, -.8), (-60, 90, -.8)], [], [(0, 1, 2, 3)]); m = cloth('g', (.05, .10, .13), (0, 0, 0), 0., .6); put(g, m, V((0, 0, 0)), V((0, 0, 1)), V((1, 0, 0)))
    world((.05, .10, .13), (.05, .10, .13), (.10, .17, .23)); light((16, 12, 5), (0, 2, 0), 5, 7000, (1, .66, .34)); light((-12, -4, 14), (0, 2, 0), 8, 1500, (.62, .85, 1)); camera((-1.5, -11.5, 12.5), (0, 1.6, 0), 42)
def night():    # the ribbon again, rolling away in blue
    P, D = curve(9.5, 3.4, -2.2, 1.5, 3.3, .2, -.6)
    path(112, P, D, lambda q: 2.9 - 3.9 * smooth(.05, .9, q), lambda q: 4.8 - 1.2 * q, .84, cloth('c', (.42, .52, .60), (.50, .64, .78), .26), .07, .5)
    world((.10, .13, .19), (.012, .022, .040), (.09, .15, .24), -.25, .0, .9); light((-5, 8, -2), (0, 0, 0), 8, 420, (.62, .78, 1)); light((7, -9, 8), (0, 0, 0), 5, 1100, (.60, .80, 1)); camera((0, -15, .8), (-1.4, 0, .3), 38)
def macro():    # three blades, very near
    mat = cloth('c', CREAM, WARM, .30)
    for i in range(9): put(blade(15, 2.7, .30, .5, name=f'm{i}', nz=220), mat, V((i * 1.02 - 3.6, i * .55 - 1.2, 0)), V((.55, 0, 1)), V((.62, .78, 0)))
    world((.02, .035, .055), (.05, .085, .12), (.10, .16, .23)); light((7, 6, 5), (0, 0, 0), 3, 1900, (1, .64, .32), 10); light((-6, -8, 6), (0, 0, 0), 4, 420, (.72, .86, 1)); camera((-1.4, -9, .6), (.3, 0, .2), 42)

# the homepage form: the same three bent wings, flowing into one another, as the first drawing of it. Solved on a grid, then skinned.
import numpy as np
def rot(x, y, a): c, s = np.cos(a), np.sin(a); return c * x + s * y, c * y - s * x
def wing(x, y, z, H, ch):
    v = np.clip(y / H, 0, 1); sc = 1 - .28 * v * v; px, pz = x / sc, z / sc; px = px + .056 * pz * pz / ch; r1, r2, h = .17 * ch, .030 * ch, .80 * ch; b = (r1 - r2) / h; a = math.sqrt(1 - b * b); ax = np.abs(px); k = -b * ax + a * pz
    d = np.where(k < 0, np.hypot(ax, pz) - r1, np.where(k > a * h, np.hypot(ax, pz - h) - r2, ax * a + pz * b - r1)) * sc
    w, e = d + .16, y - H + .16; return np.minimum(np.maximum(w, e), 0) + np.hypot(np.maximum(w, 0), np.maximum(e, 0)) - .16, pz / ch
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6 # curves in and out evenly, so highlights don't kink
def three(x, y, z):
    qx, qy = rot(x + 4.4, y - 4.6, 2.38); qx = qx + .028 * qy * qy - .25 * qy; qx, qz = rot(qx, z - .8, .5 + .05 * qy); a, ca = wing(qx, qy, qz, 15., 3.6)
    qx, qy = rot(x + 2.9, y + 2.6, 1.22); qx = qx - .036 * qy * qy + .12 * qy; qx, qz = rot(qx, z + 1.2, -.75 + .06 * qy); b, cb = wing(qx, qy, qz, 16., 4.2)
    qx, qy = rot(x - .4, y + 1.2, .86); qx = qx + .02 * qy * qy; qx, qz = rot(qx, z + .6, -1.); c, cc = wing(qx, qy, qz, 14., 3.)
    m = np.minimum(np.minimum(a, b), c); wa, wb, wc = (np.exp(-(q - m) * 2.6) for q in (a, b, c)); t = wa + wb + wc; return smin(smin(a, b, 4.6), c, 4.2), (wa * ca + wb * cb + wc * cc) / t, np.clip((np.maximum(np.maximum(wa, wb), wc) / t - .80) / .19, 0, 1)
def form(step):
    import openvdb as vdb
    lo, hi = np.array((-12., -9., -8.)), np.array((12., 11., 8.)); n = ((hi - lo) / step).astype(int); g = np.empty(n, np.float32); y, z = np.meshgrid(lo[1] + np.arange(n[1]) * step, lo[2] + np.arange(n[2]) * step, indexing='ij')
    for i in range(n[0]): g[i] = three(np.full_like(y, lo[0] + i * step), y, z)[0]
    f = vdb.FloatGrid(.3); f.copyFromArray(np.clip(g, -.3, .3)); del g; vs, qs = f.convertToQuads(0.); p = (vs * step + lo).astype(np.float64); e = .003; tri = np.concatenate([qs[:, (0, 1, 2)], qs[:, (0, 2, 3)]]).astype(np.int64)
    def grad(p): return np.stack([three(*(p + d).T)[0] - three(*(p - d).T)[0] for d in np.eye(3) * e], 1) / (2 * e)
    def settle(p):  # onto the exact surface, with its exact direction there
        for _ in range(4): q = grad(p); p = p - (three(*p.T)[0] / np.maximum((q * q).sum(1), .2))[:, None] * q
        q = grad(p); return p, q / np.linalg.norm(q, axis=1)[:, None]
    p, nrm = settle(p)
    for turn_ in range(6):  # split every edge along which the surface turns more than a few degrees, until none does
        ed = np.sort(np.concatenate([tri[:, (0, 1)], tri[:, (1, 2)], tri[:, (2, 0)]]), 1); key, inv = np.unique(ed[:, 0] * len(p) + ed[:, 1], return_inverse=True); a, b = key // len(p), key % len(p); cut = ((nrm[a] * nrm[b]).sum(1) < math.cos(math.radians(3.))) & (np.linalg.norm(p[a] - p[b], axis=1) > .003)
        if not cut.any(): break
        mid = np.full(len(key), -1); mid[cut] = len(p) + np.arange(cut.sum()); q, m2 = settle((p[a[cut]] + p[b[cut]]) / 2); p = np.concatenate([p, q]); nrm = np.concatenate([nrm, m2]); M3 = mid[inv].reshape(3, -1).T; F = M3 >= 0; k = F.sum(1); out = [tri[k == 0]]
        def turned(sel, first): r_ = (np.arange(3)[None] + first[:, None]) % 3; return np.take_along_axis(tri[sel], r_, 1), np.take_along_axis(M3[sel], r_, 1)
        t, m = turned(k == 1, F[k == 1].argmax(1)); out += [np.stack([t[:, 0], m[:, 0], t[:, 2]], 1), np.stack([m[:, 0], t[:, 1], t[:, 2]], 1)]
        t, m = turned(k == 2, ((~F[k == 2]).argmax(1) + 1) % 3); out += [np.stack([m[:, 0], t[:, 1], m[:, 1]], 1), np.stack([t[:, 0], m[:, 0], m[:, 1]], 1), np.stack([t[:, 0], m[:, 1], t[:, 2]], 1)]
        t, m = tri[k == 3], M3[k == 3]; out += [np.stack([t[:, 0], m[:, 0], m[:, 2]], 1), np.stack([m[:, 0], t[:, 1], m[:, 1]], 1), np.stack([m[:, 2], m[:, 1], t[:, 2]], 1), m]; tri = np.concatenate(out)
    p = p * (-1., 1., 1.); nrm = nrm * (-1., 1., 1.); face = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]]); bad = (face * nrm[tri[:, 0]]).sum(1) < 0; tri[bad] = tri[bad][:, ::-1]
    m = bpy.data.meshes.new('form'); n = len(tri); m.vertices.add(len(p)); m.vertices.foreach_set('co', p.astype(np.float32).ravel()); m.loops.add(n * 3); m.loops.foreach_set('vertex_index', tri.astype(np.int32).ravel()); m.polygons.add(n); m.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32)); m.update(calc_edges=True); m.polygons.foreach_set('use_smooth', np.ones(n, bool)); m.normals_split_custom_set_from_vertices(nrm.astype(np.float32)); print('FORM', len(p), 'points,', turn_, 'rounds', flush=True); return m
def hero():
    m = cloth('c', (.52, .43, .34), WARM, 0., .30); t = m.node_tree; n = t.nodes; p = n['Principled BSDF']; bp = next(q for q in n if q.type == 'BUMP'); p.inputs['Coat Weight'].default_value = .4; p.inputs['Coat Roughness'].default_value = .34; p.inputs['Roughness'].default_value = .42
    me = form(FINE); me.materials.append(m); o = bpy.data.objects.new('form', me); bpy.context.collection.objects.link(o)
    world((.50, .33, .21), (.040, .070, .110), (.045, .070, .105), .06, -.15, .95)
    def soft(*a): light(*a, shape='ELLIPSE')
    soft((30, 17, -2), (1, 0, 0), 21, 8000, (1, .68, .38)); soft((-2, 12, -7), (0, 2, 0), 10, 2300, (1, .78, .54)); soft((8, -9, 3.5), (1, -1, 0), 8, 1000, (1, .56, .26)); soft((-11, 2, 6), (0, 0, 0), 10, 360, (.50, .74, 1))
    loc, at = V((-1.4, -1.5, 9.2)), V((-1.5, 1., 0)); w = (at - loc).normalized(); u = w.cross(V((0, 1, 0))).normalized(); v = u.cross(w); c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); o.matrix_world = M(((u.x, v.x, -w.x, loc.x), (u.y, v.y, -w.y, loc.y), (u.z, v.z, -w.z, loc.z), (0, 0, 0, 1))); c.sensor_fit = 'VERTICAL'; c.angle = 2 * math.atan(1 / 1.75); bpy.context.collection.objects.link(o); bpy.context.scene.camera = o
FINE = .04 if W > 1500 else .06

SCENES = {k: v for k, v in list(globals().items()) if callable(v) and k in ('ribbon', 'wall', 'shell', 'field', 'night', 'macro', 'hero')}
for k in SC:
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    s.cycles.device = 'GPU'; s.cycles.samples = N; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .01; s.cycles.use_denoising = True; s.cycles.max_bounces = 7; s.cycles.use_auto_tile = True; s.cycles.tile_size = 512
    s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = .1; s.render.resolution_x = W; s.render.resolution_y = int(W * .64); s.render.threads_mode = 'FIXED'; s.render.threads = 4
    if CROP: s.render.use_border = s.render.use_crop_to_border = True; s.render.border_min_x, s.render.border_min_y, s.render.border_max_x, s.render.border_max_y = CROP
    SCENES[k](); s.render.filepath = f'{__file__.rsplit("/", 1)[0]}/{k}{"-crop" if CROP else ""}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print('DONE', k, round(time.time() - t, 1), 's', flush=True)
