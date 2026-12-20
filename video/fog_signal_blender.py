"""Fog-signal railway scene built and rendered in Blender (Cycles) with real 3D gravel.

Every ballast stone is an actual faceted rock mesh, scattered by Geometry Nodes
(~ hundreds of thousands of instances) so stones cast shadows on and occlude each other.

Run with the bpy Python module:
    python fog_signal_blender.py <out.png> [width height samples]
"""
import math
import random
import sys

import bpy  # noqa: I001  (bpy must load before bmesh)
import bmesh
from mathutils import Vector

OUT = sys.argv[1]
RW = int(sys.argv[2]) if len(sys.argv) > 2 else 1080
RH = int(sys.argv[3]) if len(sys.argv) > 3 else 1920
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 128

CAMX, CAMH = -0.6, 1.1          # same viewpoint as the 2D still
TIE_TOP = 0.08
PLATE = 0.015
RAIL_BASE = TIE_TOP + PLATE
RAIL_H = 0.15
RAIL_X = (-0.7175, 0.7175)
TRAIN_Y = 75.0
LEN = 95.0

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rnd = random.Random(7)


# ------------------------------------------------------------------ materials
def nodes_mat(name):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    return m, m.node_tree.nodes, m.node_tree.links


def principled(name, color, rough=0.6, metal=0.0, emit=None, emit_strength=0.0):
    m, n, l = nodes_mat(name)
    b = n.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = emit_strength
    return m


def rock_material():
    m, n, l = nodes_mat("Rock")
    b = n.get("Principled BSDF")
    info = n.new("ShaderNodeObjectInfo")
    ramp = n.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (0.22, 0.22, 0.23, 1)
    els[1].position, els[1].color = 1.0, (0.80, 0.77, 0.72, 1)
    for pos, col in ((0.15, (0.45, 0.43, 0.40, 1)), (0.3, (0.58, 0.48, 0.38, 1)),
                     (0.45, (0.62, 0.62, 0.62, 1)), (0.6, (0.55, 0.45, 0.40, 1)),
                     (0.72, (0.35, 0.35, 0.36, 1)), (0.85, (0.68, 0.64, 0.58, 1))):
        e = els.new(pos)
        e.color = col
    ramp.color_ramp.interpolation = "CONSTANT"
    l.new(info.outputs["Random"], ramp.inputs["Fac"])
    # speckled grain inside each stone
    tc = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9.0
    noise.inputs["Detail"].default_value = 12.0
    noise.inputs["Roughness"].default_value = 0.7
    l.new(tc.outputs["Object"], noise.inputs["Vector"])
    vor = n.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 60.0
    l.new(tc.outputs["Object"], vor.inputs["Vector"])
    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.55
    l.new(ramp.outputs["Color"], mix.inputs["A"])
    gr = n.new("ShaderNodeValToRGB")
    gr.color_ramp.elements[0].color = (0.55, 0.55, 0.55, 1)
    gr.color_ramp.elements[1].color = (1.25, 1.22, 1.18, 1)
    l.new(noise.outputs["Fac"], gr.inputs["Fac"])
    l.new(gr.outputs["Color"], mix.inputs["B"])
    spk = n.new("ShaderNodeMix")
    spk.data_type = "RGBA"
    spk.blend_type = "MIX"
    lt = n.new("ShaderNodeMath")
    lt.operation = "LESS_THAN"
    lt.inputs[1].default_value = 0.08
    l.new(vor.outputs["Distance"], lt.inputs[0])
    l.new(lt.outputs[0], spk.inputs["Factor"])
    l.new(mix.outputs["Result"], spk.inputs["A"])
    spk.inputs["B"].default_value = (0.08, 0.08, 0.08, 1)
    l.new(spk.outputs["Result"], b.inputs["Base Color"])
    # roughness variation (some stones damp with dew)
    rr = n.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.38
    rr.inputs["To Max"].default_value = 0.85
    l.new(noise.outputs["Fac"], rr.inputs["Value"])
    l.new(rr.outputs["Result"], b.inputs["Roughness"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.45
    bump.inputs["Distance"].default_value = 0.02
    n2 = n.new("ShaderNodeTexNoise")
    n2.inputs["Scale"].default_value = 30.0
    n2.inputs["Detail"].default_value = 15.0
    l.new(tc.outputs["Object"], n2.inputs["Vector"])
    l.new(n2.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def wood_material():
    m, n, l = nodes_mat("Wood")
    b = n.get("Principled BSDF")
    tc = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 6.0, 6.0)
    l.new(tc.outputs["Object"], mp.inputs["Vector"])
    wave = n.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 3.0
    wave.inputs["Distortion"].default_value = 9.0
    wave.inputs["Detail"].default_value = 6.0
    l.new(mp.outputs["Vector"], wave.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.07, 0.045, 0.03, 1)
    ramp.color_ramp.elements[1].color = (0.25, 0.16, 0.10, 1)
    l.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    l.new(wave.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def rail_material():
    m, n, l = nodes_mat("Rail")
    b = n.get("Principled BSDF")
    geo = n.new("ShaderNodeNewGeometry")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(geo.outputs["Position"], sep.inputs["Vector"])
    gt = n.new("ShaderNodeMath")
    gt.operation = "GREATER_THAN"
    gt.inputs[1].default_value = RAIL_BASE + RAIL_H - 0.012
    l.new(sep.outputs["Z"], gt.inputs[0])
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 18.0
    noise.inputs["Detail"].default_value = 10.0
    rust = n.new("ShaderNodeValToRGB")
    rust.color_ramp.elements[0].color = (0.10, 0.05, 0.03, 1)
    rust.color_ramp.elements[1].color = (0.30, 0.13, 0.06, 1)
    l.new(noise.outputs["Fac"], rust.inputs["Fac"])
    col = n.new("ShaderNodeMix")
    col.data_type = "RGBA"
    l.new(gt.outputs[0], col.inputs["Factor"])
    l.new(rust.outputs["Color"], col.inputs["A"])
    col.inputs["B"].default_value = (0.78, 0.79, 0.82, 1)
    l.new(col.outputs["Result"], b.inputs["Base Color"])
    met = n.new("ShaderNodeMapRange")
    met.inputs["To Min"].default_value = 0.2
    met.inputs["To Max"].default_value = 1.0
    l.new(gt.outputs[0], met.inputs["Value"])
    l.new(met.outputs["Result"], b.inputs["Metallic"])
    rough = n.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.8
    rough.inputs["To Max"].default_value = 0.22
    l.new(gt.outputs[0], rough.inputs["Value"])
    l.new(rough.outputs["Result"], b.inputs["Roughness"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    l.new(noise.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def dirt_material():
    m, n, l = nodes_mat("Dirt")
    b = n.get("Principled BSDF")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 4.0
    noise.inputs["Detail"].default_value = 14.0
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.035, 0.035, 0.025, 1)
    ramp.color_ramp.elements[1].color = (0.11, 0.10, 0.07, 1)
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.95
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.5
    l.new(noise.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


M_ROCK = rock_material()
M_WOOD = wood_material()
M_RAIL = rail_material()
M_DIRT = dirt_material()
M_BALLAST = principled("BallastBed", (0.05, 0.05, 0.05), 0.95)
M_IRON = principled("Iron", (0.09, 0.06, 0.05), 0.7, 0.6)
M_RED = principled("SignalRed", (0.55, 0.02, 0.02), 0.35)
M_LABEL = principled("Label", (0.85, 0.65, 0.12), 0.4)
M_YEL = principled("CrateYellow", (0.85, 0.55, 0.03), 0.55)
M_BLACK = principled("Black", (0.01, 0.01, 0.01), 0.6)
M_PINE = principled("Pine", (0.010, 0.022, 0.020), 0.9)
M_BARK = principled("Bark", (0.03, 0.02, 0.015), 0.9)
M_TRAIN = principled("Train", (0.03, 0.035, 0.045), 0.5, 0.4)
M_LAMP = principled("Lamp", (1, 1, 1), 0.2, emit=(1.0, 0.9, 0.7), emit_strength=400.0)


def obj_from_bm(name, bm, mat, smooth=False, link=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    if link:
        scene.collection.objects.link(ob)
    return ob


def add_box(bm, cx, cy, cz, sx, sy, sz):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r["verts"]:
        v.co.x = cx + v.co.x * sx
        v.co.y = cy + v.co.y * sy
        v.co.z = cz + v.co.z * sz


# ------------------------------------------------------------------ rocks (real faceted meshes)
rock_coll = bpy.data.collections.new("RockShapes")
for k in range(14):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    sx, sy, sz = 1.0, rnd.uniform(0.65, 1.0), rnd.uniform(0.45, 0.75)
    planes = []
    for _ in range(rnd.randint(13, 19)):
        nv = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1) * 0.8)).normalized()
        planes.append((nv, rnd.uniform(0.42, 0.72)))
    for v in bm.verts:
        p = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
        for nv, dd in planes:           # chop flat facets like crushed rock
            s = p.dot(nv)
            if s > dd:
                p -= nv * (s - dd)
        p *= 1 + rnd.uniform(-0.025, 0.025)
        v.co = p
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.004)
    rock = obj_from_bm(f"rock{k}", bm, M_ROCK, smooth=False, link=False)
    rock_coll.objects.link(rock)


def rnd_node(ng, dtype, lo, hi, seed):
    nd = ng.nodes.new("FunctionNodeRandomValue")
    nd.data_type = dtype
    want = {"FLOAT_VECTOR": "VECTOR", "FLOAT": "VALUE", "INT": "INT"}[dtype]
    mins = [s for s in nd.inputs if s.name == "Min" and s.type == want and s.enabled]
    maxs = [s for s in nd.inputs if s.name == "Max" and s.type == want and s.enabled]
    if not mins:
        mins = [s for s in nd.inputs if s.name == "Min" and s.type == want]
        maxs = [s for s in nd.inputs if s.name == "Max" and s.type == want]
    mins[0].default_value = lo
    maxs[0].default_value = hi
    nd.inputs["Seed"].default_value = seed
    out = [s for s in nd.outputs if s.type == want and (s.enabled or True)][0]
    return out


def scatter(name, emitter, layers):
    """layers: list of (density, scale_lo, scale_hi, z_lo, z_hi, seed)"""
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
    ng.interface.new_socket(name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    gin = ng.nodes.new("NodeGroupInput")
    gout = ng.nodes.new("NodeGroupOutput")
    join = ng.nodes.new("GeometryNodeJoinGeometry")
    ci = ng.nodes.new("GeometryNodeCollectionInfo")
    ci.inputs["Collection"].default_value = rock_coll
    ci.inputs["Separate Children"].default_value = True
    ci.inputs["Reset Children"].default_value = True
    for (dens, slo, shi, zlo, zhi, seed) in layers:
        dist = ng.nodes.new("GeometryNodeDistributePointsOnFaces")
        dist.inputs["Density"].default_value = dens
        dist.inputs["Seed"].default_value = seed
        ng.links.new(gin.outputs[0], dist.inputs["Mesh"])
        sp = ng.nodes.new("GeometryNodeSetPosition")
        ng.links.new(dist.outputs["Points"], sp.inputs["Geometry"])
        ng.links.new(rnd_node(ng, "FLOAT_VECTOR", (0, 0, zlo), (0, 0, zhi), seed + 1), sp.inputs["Offset"])
        iop = ng.nodes.new("GeometryNodeInstanceOnPoints")
        ng.links.new(sp.outputs["Geometry"], iop.inputs["Points"])
        ng.links.new(ci.outputs[0], iop.inputs["Instance"])
        iop.inputs["Pick Instance"].default_value = True
        ng.links.new(rnd_node(ng, "INT", 0, 13, seed + 2), iop.inputs["Instance Index"])
        ng.links.new(rnd_node(ng, "FLOAT_VECTOR", (-0.45, -0.45, 0), (0.45, 0.45, 6.283), seed + 3),
                     iop.inputs["Rotation"])
        ng.links.new(rnd_node(ng, "FLOAT", slo, shi, seed + 4), iop.inputs["Scale"])
        ng.links.new(iop.outputs["Instances"], join.inputs["Geometry"])
    ng.links.new(join.outputs[0], gout.inputs[0])
    mod = emitter.modifiers.new(name, "NODES")
    mod.node_group = ng
    return emitter


def prism(name, profile, y0, y1, mat, link=True):
    bm = bmesh.new()
    vs0 = [bm.verts.new((x, y0, z)) for x, z in profile]
    vs1 = [bm.verts.new((x, y1, z)) for x, z in profile]
    n = len(profile)
    bm.faces.new(vs0[::-1])
    bm.faces.new(vs1)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vs0[i], vs0[j], vs1[j], vs1[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm, mat, link=link)


# ------------------------------------------------------------------ ground, ballast, gravel
gbm = bmesh.new()
bmesh.ops.create_grid(gbm, x_segments=1, y_segments=1, size=1.0)
for v in gbm.verts:
    v.co.x *= 40
    v.co.y = v.co.y * 100 + 95
    v.co.z = -0.3
obj_from_bm("Ground", gbm, M_DIRT)

bed = [(-2.4, -0.3), (2.4, -0.3), (1.65, -0.02), (-1.65, -0.02)]
prism("BallastBed", bed, -1.0, LEN, M_BALLAST)

# emitters (only their scattered rocks render): top of bed, shoulders, tops of sleepers
top = prism("GravelTop", [(-1.7, -0.05), (1.7, -0.05), (1.7, -0.02), (-1.7, -0.02)], 0.4, 32.0, M_BALLAST)
far = prism("GravelFar", [(-1.7, -0.05), (1.7, -0.05), (1.7, -0.02), (-1.7, -0.02)], 32.0, LEN, M_BALLAST)
shoulder = prism("GravelShoulder", [(-2.45, -0.32), (-1.62, -0.04), (-1.62, -0.03), (-2.45, -0.31)], 0.4, 40.0, M_BALLAST)
shoulder_r = prism("GravelShoulderR", [(1.62, -0.04), (2.45, -0.32), (2.45, -0.31), (1.62, -0.03)], 0.4, 40.0, M_BALLAST)
verge = prism("Verge", [(-6.0, -0.3), (-2.4, -0.3), (-2.4, -0.29), (-6.0, -0.29)], 0.4, 30.0, M_BALLAST)

scatter("TopRocks", top, [
    (560, 0.042, 0.068, 0.0, 0.025, 1),     # main ballast stones
    (700, 0.026, 0.042, 0.02, 0.05, 11),    # second layer piled on top
    (2600, 0.008, 0.018, 0.0, 0.03, 21),    # chips and fines in the gaps
])
scatter("FarRocks", far, [(700, 0.035, 0.055, 0.0, 0.03, 31)])
scatter("ShoulderRocks", shoulder, [(1100, 0.028, 0.05, 0.0, 0.03, 41), (2000, 0.008, 0.016, 0, 0.02, 51)])
scatter("ShoulderRocksR", shoulder_r, [(1100, 0.028, 0.05, 0.0, 0.03, 61)])
scatter("VergePebbles", verge, [(60, 0.012, 0.04, 0.0, 0.0, 71)])

# ------------------------------------------------------------------ sleepers, plates, spikes, rails
tbm = bmesh.new()
pbm = bmesh.new()
tie_tops = bmesh.new()
y = 0.3
i = 0
while y < LEN:
    jx = rnd.uniform(-0.04, 0.04)
    add_box(tbm, jx, y, TIE_TOP - 0.08, 2.6, 0.24, 0.16)
    if y < 30:
        add_box(tie_tops, jx, y, TIE_TOP + 0.002, 2.5, 0.2, 0.002)
    for xr in RAIL_X:
        add_box(pbm, xr, y, TIE_TOP + PLATE / 2, 0.34, 0.19, PLATE)
        for sx in (-0.1, 0.1):
            for sy in (-0.06, 0.06):
                add_box(pbm, xr + sx, y + sy, TIE_TOP + PLATE + 0.012, 0.022, 0.022, 0.024)
    y += 0.65
    i += 1
ties = obj_from_bm("Sleepers", tbm, M_WOOD)
obj_from_bm("Plates", pbm, M_IRON)
tt = obj_from_bm("TieTopEmitter", tie_tops, M_BALLAST)
scatter("TieStones", tt, [(25, 0.012, 0.035, 0.0, 0.0, 81)])

prof = [(-0.075, 0), (0.075, 0), (0.075, 0.018), (0.022, 0.03), (0.016, 0.115), (0.034, 0.125),
        (0.036, 0.15), (-0.036, 0.15), (-0.034, 0.125), (-0.016, 0.115), (-0.022, 0.03), (-0.075, 0.018)]
for xr in RAIL_X:
    r = prism(f"Rail{xr:+.1f}", [(xr + x, RAIL_BASE + z) for x, z in prof], -1.0, LEN, M_RAIL)
    bev = r.modifiers.new("bevel", "BEVEL")
    bev.width = 0.004
    bev.segments = 2

# ------------------------------------------------------------------ fog signals on the rail + crate
sig = bmesh.new()
for yb in (4.8, 5.4, 6.0):
    xr = RAIL_X[0]
    zt = RAIL_BASE + RAIL_H
    res = bmesh.ops.create_cone(sig, cap_ends=True, segments=32, radius1=0.05, radius2=0.05, depth=0.032)
    for v in res["verts"]:
        v.co += Vector((xr, yb, zt + 0.016))
    for sx in (-0.042, 0.042):
        add_box(sig, xr + sx, yb, zt - 0.03, 0.006, 0.022, 0.07)
    add_box(sig, xr, yb, zt + 0.001, 0.09, 0.022, 0.004)
obj_from_bm("FogSignals", sig, M_RED, smooth=True)
lab = bmesh.new()
for yb in (4.8, 5.4, 6.0):
    res = bmesh.ops.create_cone(lab, cap_ends=True, segments=32, radius1=0.028, radius2=0.028, depth=0.002)
    for v in res["verts"]:
        v.co += Vector((RAIL_X[0], yb, RAIL_BASE + RAIL_H + 0.033))
obj_from_bm("SignalLabels", lab, M_LABEL)

cb = bmesh.new()
add_box(cb, -3.2, 7.2, 0.4 - 0.3, 0.8, 0.8, 0.8)
crate = obj_from_bm("Crate", cb, M_YEL)
bv = crate.modifiers.new("bevel", "BEVEL")
bv.width = 0.01
for word, zc, size, mat in (("DANGER", 0.33, 0.15, M_BLACK), ("BOMBS", 0.12, 0.17, M_RED)):
    cu = bpy.data.curves.new(word, "FONT")
    cu.body = word
    cu.size = size
    cu.extrude = 0.004
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    t = bpy.data.objects.new(word, cu)
    t.data.materials.append(mat)
    t.location = (-3.2, 7.2 - 0.405, zc)
    t.rotation_euler = (math.radians(90), 0, 0)
    scene.collection.objects.link(t)
dk = bmesh.new()
for (dx, dy, dz) in ((-0.17, -0.17, 0), (0.17, -0.15, 0), (-0.15, 0.17, 0), (0.16, 0.16, 0), (0.0, 0.0, 0.04)):
    res = bmesh.ops.create_cone(dk, cap_ends=True, segments=32, radius1=0.12, radius2=0.12, depth=0.04)
    for v in res["verts"]:
        v.co += Vector((-3.2 + dx, 7.2 + dy, 0.5 + 0.02 + dz))
obj_from_bm("CrateSignals", dk, M_RED, smooth=True)

# ------------------------------------------------------------------ forest, poles, train
pine_meshes = []
for k in range(4):
    bm = bmesh.new()
    ht = rnd.uniform(9, 14)
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.18, radius2=0.12, depth=2.4)
    for v in res["verts"]:
        v.co.z += 1.2 - 0.3
    tiers = 7
    for j in range(tiers):
        zb = 1.5 + j * (ht - 1.5) / (tiers + 0.2)
        w = ht * 0.36 * (1 - j / (tiers + 0.5))
        d = (ht - 1.5) / (tiers + 0.2) * 1.9
        res = bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=w, radius2=0.0, depth=d)
        for v in res["verts"]:
            v.co.z += zb + d / 2 - 0.3
    me = bpy.data.meshes.new(f"pine{k}")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M_PINE)
    pine_meshes.append(me)
for k in range(260):
    side = -1 if rnd.random() < 0.5 else 1
    yy = 5 + rnd.random() ** 1.5 * 170
    xx = side * (4.8 + rnd.random() * 14 + yy * 0.05)
    ob = bpy.data.objects.new(f"tree{k}", pine_meshes[k % 4])
    ob.location = (xx, yy, 0)
    s = rnd.uniform(0.8, 1.25)
    ob.scale = (s, s, s * rnd.uniform(0.9, 1.15))
    ob.rotation_euler = (0, 0, rnd.uniform(0, 6.28))
    scene.collection.objects.link(ob)

pb = bmesh.new()
for k in range(8):
    yp = 9 + 24 * k
    res = bmesh.ops.create_cone(pb, cap_ends=True, segments=12, radius1=0.13, radius2=0.11, depth=8.6)
    for v in res["verts"]:
        v.co += Vector((3.8, yp, 4.0))
    add_box(pb, 3.8, yp, 7.9, 1.6, 0.12, 0.12)
obj_from_bm("Poles", pb, M_BARK)
for dx in (-0.65, 0.65):
    cu = bpy.data.curves.new(f"wire{dx}", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.008
    spl = cu.splines.new("POLY")
    pts = []
    for k in range(7):
        y0, y1 = 9 + 24 * k, 9 + 24 * (k + 1)
        for s in range(10):
            u = s / 10
            pts.append((3.8 + dx, y0 + (y1 - y0) * u, 8.0 - 0.7 * math.sin(math.pi * u)))
    spl.points.add(len(pts) - 1)
    for p, c in zip(spl.points, pts):
        p.co = (*c, 1)
    w = bpy.data.objects.new(f"wire{dx}", cu)
    w.data.materials.append(M_BLACK)
    scene.collection.objects.link(w)

trb = bmesh.new()
add_box(trb, 0, TRAIN_Y + 8, 2.3, 3.0, 16.0, 4.0)
obj_from_bm("Train", trb, M_TRAIN)
lb = bmesh.new()
for (x, z, r) in ((0, 2.6, 0.26), (-1.05, 1.2, 0.13), (1.05, 1.2, 0.13)):
    res = bmesh.ops.create_cone(lb, cap_ends=True, segments=24, radius1=r, radius2=r, depth=0.05)
    for v in res["verts"]:
        v.co = Vector((v.co.x + x, -v.co.z + TRAIN_Y - 0.03, v.co.y + z))
obj_from_bm("Headlights", lb, M_LAMP)

# ------------------------------------------------------------------ lights, fog, camera
spot = bpy.data.lights.new("Headlight", "SPOT")
spot.energy = 1.6e5
spot.color = (1.0, 0.88, 0.68)
spot.spot_size = math.radians(38)
spot.spot_blend = 0.6
spot.shadow_soft_size = 0.25
so = bpy.data.objects.new("Headlight", spot)
so.location = (0, TRAIN_Y - 0.2, 2.6)
so.rotation_euler = Vector((0, -1, -0.025)).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(so)

lan = bpy.data.lights.new("Lantern", "POINT")
lan.energy = 140
lan.color = (1.0, 0.62, 0.28)
lan.shadow_soft_size = 0.03
lo = bpy.data.objects.new("Lantern", lan)
lo.location = (-1.75, 3.0, 0.22)
scene.collection.objects.link(lo)
lb2 = bmesh.new()
res = bmesh.ops.create_cone(lb2, cap_ends=True, segments=16, radius1=0.07, radius2=0.06, depth=0.04)
for v in res["verts"]:
    v.co += Vector((-1.75, 3.0, 0.02))
res = bmesh.ops.create_cone(lb2, cap_ends=True, segments=16, radius1=0.05, radius2=0.05, depth=0.03)
for v in res["verts"]:
    v.co += Vector((-1.75, 3.0, 0.33))
add_box(lb2, -1.75, 3.0, 0.4, 0.012, 0.09, 0.012)
obj_from_bm("LanternBody", lb2, M_BLACK)
gl = bmesh.new()
res = bmesh.ops.create_cone(gl, cap_ends=True, segments=16, radius1=0.045, radius2=0.045, depth=0.26)
for v in res["verts"]:
    v.co += Vector((-1.75, 3.0, 0.17))
obj_from_bm("LanternGlass", gl, principled("Flame", (1, 0.7, 0.3), 0.3, emit=(1.0, 0.5, 0.15), emit_strength=3.0))
lo.location = (-1.75, 3.0, 0.17)
lan.shadow_soft_size = 0.02

moon = bpy.data.lights.new("Moon", "SUN")
moon.energy = 1.8
moon.color = (0.68, 0.76, 0.95)
moon.angle = math.radians(1.5)
mo = bpy.data.objects.new("Moon", moon)
src = Vector((-0.75, 0.55, 0.32)).normalized()
mo.rotation_euler = (-src).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(mo)

fill = bpy.data.lights.new("Fill", "AREA")
fill.energy = 60
fill.size = 6
fill.color = (0.6, 0.68, 0.85)
fo = bpy.data.objects.new("Fill", fill)
fo.location = (-3.0, -4.0, 5.0)
fo.rotation_euler = Vector((3.0, 8.0, -5.0)).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(fo)

world = bpy.data.worlds.new("Night")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
wn, wl = world.node_tree.nodes, world.node_tree.links
bg = wn.get("Background")
bg.inputs["Color"].default_value = (0.012, 0.016, 0.026, 1)
bg.inputs["Strength"].default_value = 1.0
vol = wn.new("ShaderNodeVolumePrincipled")
vol.inputs["Color"].default_value = (0.42, 0.48, 0.58, 1)
vol.inputs["Density"].default_value = 0.022
vol.inputs["Anisotropy"].default_value = 0.55
wout = wn.get("World Output")
wl.new(vol.outputs["Volume"], wout.inputs["Volume"])

cam = bpy.data.cameras.new("Cam")
cam.sensor_fit = "HORIZONTAL"
cam.sensor_width = 36
cam.lens = 1100 / 1080 * 36
cam.shift_y = -140 / 1920
cam.clip_end = 400
co = bpy.data.objects.new("Cam", cam)
co.location = (CAMX, 0, CAMH)
co.rotation_euler = (math.radians(90), 0, 0)
scene.collection.objects.link(co)
scene.camera = co

r = scene.render
r.engine = "CYCLES"
r.resolution_x, r.resolution_y = RW, RH
r.resolution_percentage = 100
r.image_settings.file_format = "PNG"
r.filepath = OUT
cy = scene.cycles
cy.device = "CPU"
cy.samples = SPP
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.02
cy.use_denoising = True
try:
    cy.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
cy.max_bounces = 4
cy.diffuse_bounces = 2
cy.glossy_bounces = 2
cy.transmission_bounces = 0
cy.volume_bounces = 0
cy.volume_step_rate = 4.0
r.threads_mode = "AUTO"
scene.view_settings.exposure = 1.15
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

bpy.ops.render.render(write_still=True)
print("wrote", OUT)
