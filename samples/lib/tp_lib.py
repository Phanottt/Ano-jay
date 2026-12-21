"""tp_lib: small reusable toolkit for detailed (non-flat) Blender/Cycles assets.

Run scripts that import this with the bpy Python module (see samples/README.md).
Everything is deterministic (seeded) so a re-run gives the same picture.

Design rules that keep it "less buggy":
  * Mix nodes are always addressed by socket INDEX (the node has hidden duplicate sockets, name lookups can link the wrong one).
  * Hard-surface parts are smooth-shaded + a Bevel modifier (no sharp CG edges) and use the shader edge-wear / cavity helpers.
  * Glass lets shadow rays through (no black shadows, no caustic fireflies from small lights).
  * Colours come from the project palette (sRGB hex -> linear).
"""
import math
import random

import bpy  # bpy must load before bmesh
import bmesh
from mathutils import Vector

# --------------------------------------------------------------------------- palette (hinterkaifeck/src/hk/palette.ts)
PAL = dict(
    navy="#13213C", navyDeep="#111C32", ink="#0B1320", snow="#EEF3F7", snowMid="#E3EAF2", snowShade="#DCE5EE",
    snowField="#BBC7D8", slate="#5A6B7F", amber="#F2B24C", moon="#DCE5EE", pine="#131F39", pineShade="#0E1A30",
    wall="#3D4A5B", wallShade="#2C3848", roof="#2A3A54", door="#1E2B3E", timberOut="#5E6A78", timberOutShade="#434E5C",
    plaster="#7D8794", plasterShade="#5E6773", glassNight="#2B3F62", glassDark="#1A2538",
)


def _s2l(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexc(h, k=1.0):
    n = int(h[1:], 16)
    return tuple(min(1.0, _s2l(v / 255.0) * k) for v in ((n >> 16) & 255, (n >> 8) & 255, n & 255))


def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


# --------------------------------------------------------------------------- node helpers
class NT:
    """Tiny wrapper so material code reads top-down."""

    def __init__(self, mat):
        self.mat = mat
        mat.use_nodes = True
        self.n = mat.node_tree.nodes
        self.l = mat.node_tree.links

    def node(self, kind, **props):
        nd = self.n.new(kind)
        for k, v in props.items():
            setattr(nd, k, v)
        return nd

    def link(self, out, inp):
        self.l.new(out, inp)

    def val(self, v):
        nd = self.node("ShaderNodeValue")
        nd.outputs[0].default_value = v
        return nd.outputs[0]

    def noise(self, scale=5.0, detail=6.0, rough=0.55, vec=None, distortion=0.0, w=0.0):
        nd = self.node("ShaderNodeTexNoise")
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Detail"].default_value = detail
        nd.inputs["Roughness"].default_value = rough
        nd.inputs["Distortion"].default_value = distortion
        if vec is not None:
            self.link(vec, nd.inputs["Vector"])
        return nd.outputs["Factor"]

    def voronoi(self, scale=5.0, feature="F1", out="Distance", vec=None, rand=1.0):
        nd = self.node("ShaderNodeTexVoronoi", feature=feature)
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Randomness"].default_value = rand
        if vec is not None:
            self.link(vec, nd.inputs["Vector"])
        return nd.outputs[out]

    def coords(self, kind="Object"):
        return self.node("ShaderNodeTexCoord").outputs[kind]

    def warp(self, vec, amount=0.3, scale=2.0, detail=3.0):
        """Domain-warp a vector with noise so patterns stop looking geometric."""
        nd = self.node("ShaderNodeTexNoise")
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Detail"].default_value = detail
        self.link(vec, nd.inputs["Vector"])
        sub = self.node("ShaderNodeVectorMath", operation="SUBTRACT")
        self.link(nd.outputs["Color"], sub.inputs[0])
        sub.inputs[1].default_value = (0.5, 0.5, 0.5)
        sc = self.node("ShaderNodeVectorMath", operation="SCALE")
        self.link(sub.outputs["Vector"], sc.inputs[0])
        sc.inputs["Scale"].default_value = amount * 2.0
        add = self.node("ShaderNodeVectorMath", operation="ADD")
        self.link(vec, add.inputs[0])
        self.link(sc.outputs["Vector"], add.inputs[1])
        return add.outputs["Vector"]

    def mapping(self, vec, scale=(1, 1, 1), loc=(0, 0, 0)):
        nd = self.node("ShaderNodeMapping")
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Location"].default_value = loc
        self.link(vec, nd.inputs["Vector"])
        return nd.outputs["Vector"]

    def math(self, op, a, b=None, clamp=False):
        nd = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                self.link(v, nd.inputs[i])
        return nd.outputs[0]

    def rng(self, v, lo, hi, a, b, clamp=True):
        """Map Range: v in [lo, hi] -> [a, b]."""
        nd = self.node("ShaderNodeMapRange")
        nd.clamp = clamp
        if isinstance(v, (int, float)):
            nd.inputs["Value"].default_value = v
        else:
            self.link(v, nd.inputs["Value"])
        nd.inputs["From Min"].default_value = lo
        nd.inputs["From Max"].default_value = hi
        nd.inputs["To Min"].default_value = a
        nd.inputs["To Max"].default_value = b
        return nd.outputs["Result"]

    def ramp(self, fac, stops, interp="LINEAR"):
        nd = self.node("ShaderNodeValToRGB")
        nd.color_ramp.interpolation = interp
        els = nd.color_ramp.elements
        while len(els) < len(stops):
            els.new(0.5)
        for e, (pos, col) in zip(els, stops):
            e.position = pos
            e.color = (*col, 1.0)
        self.link(fac, nd.inputs["Factor"])
        return nd.outputs["Color"]

    def mix(self, fac, a, b):
        """Colour mix, by socket index (0 = factor, 6 = A, 7 = B, output 2)."""
        nd = self.node("ShaderNodeMix", data_type="RGBA")
        for idx, v in ((0, fac), (6, a), (7, b)):
            if isinstance(v, (int, float)):
                nd.inputs[idx].default_value = v
            elif isinstance(v, tuple):
                nd.inputs[idx].default_value = (*v, 1.0) if len(v) == 3 else v
            else:
                self.link(v, nd.inputs[idx])
        return nd.outputs[2]

    def mul_col(self, a, b, fac=1.0):
        nd = self.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
        nd.inputs[0].default_value = fac
        for idx, v in ((6, a), (7, b)):
            if isinstance(v, tuple):
                nd.inputs[idx].default_value = (*v, 1.0)
            else:
                self.link(v, nd.inputs[idx])
        return nd.outputs[2]

    def edge_mask(self, radius=0.006, lo=0.82, samples=6):
        """1 on convex edges (worn), 0 on flat faces; uses Bevel normal vs true normal."""
        bev = self.node("ShaderNodeBevel", samples=samples)
        bev.inputs["Radius"].default_value = radius
        geo = self.node("ShaderNodeNewGeometry")
        dot = self.node("ShaderNodeVectorMath", operation="DOT_PRODUCT")
        self.link(bev.outputs["Normal"], dot.inputs[0])
        self.link(geo.outputs["Normal"], dot.inputs[1])
        return self.rng(dot.outputs["Value"], 1.0, lo, 0.0, 1.0)

    def cavity(self, dist=0.03, samples=8):
        """1 deep in crevices, 0 on open surface."""
        ao = self.node("ShaderNodeAmbientOcclusion", samples=samples)
        ao.inputs["Distance"].default_value = dist
        return self.math("SUBTRACT", 1.0, ao.outputs["AO"])

    def bump(self, height, strength=0.3, dist=0.01, normal=None):
        nd = self.node("ShaderNodeBump")
        nd.inputs["Strength"].default_value = strength
        nd.inputs["Distance"].default_value = dist
        self.link(height, nd.inputs["Height"])
        if normal is not None:
            self.link(normal, nd.inputs["Normal"])
        return nd.outputs["Normal"]

    def snow_mask(self, amount=1.0, scale=7.0, vec=None):
        """Snow settles on up-facing surfaces (world normal Z), broken up by noise."""
        geo = self.node("ShaderNodeNewGeometry")
        sep = self.node("ShaderNodeSeparateXYZ")
        self.link(geo.outputs["Normal"], sep.inputs["Vector"])
        nz = sep.outputs["Z"]
        n1 = self.noise(scale, 8.0, 0.6, vec=vec)
        t = self.math("ADD", nz, self.math("MULTIPLY", self.math("SUBTRACT", n1, 0.5), 0.9))
        m = self.rng(t, 0.62 - 0.35 * amount, 0.85 - 0.3 * amount, 0.0, 1.0)
        return m


def principled(nt, color, rough=0.6, metal=0.0, normal=None, **inputs):
    b = nt.n.get("Principled BSDF")
    for k, v in (("Base Color", color), ("Roughness", rough), ("Metallic", metal)):
        if isinstance(v, (int, float)):
            b.inputs[k].default_value = v
        elif isinstance(v, tuple):
            b.inputs[k].default_value = (*v, 1.0)
        else:
            nt.link(v, b.inputs[k])
    if normal is not None:
        nt.link(normal, b.inputs["Normal"])
    for k, v in inputs.items():
        k = k.replace("_", " ")
        if isinstance(v, (int, float)):
            b.inputs[k].default_value = v
        elif isinstance(v, tuple):
            b.inputs[k].default_value = (*v, 1.0)
        else:
            nt.link(v, b.inputs[k])
    return b


def finish_snow(nt, color, rough, snow, snow_scale=7.0, vec=None):
    """Overlay snow on the colour/roughness sockets. Returns (colour, rough, mask)."""
    if not snow:
        return color, rough, None
    m = nt.snow_mask(snow, snow_scale, vec)
    sc = nt.mix(nt.noise(40.0, 4.0, 0.5, vec=vec), hexc(PAL["snowMid"]), hexc(PAL["snow"]))
    color = nt.mix(m, color, sc)
    rough = nt.math("ADD", nt.math("MULTIPLY", rough, nt.math("SUBTRACT", 1.0, m)), nt.math("MULTIPLY", m, 0.7))
    return color, rough, m


# --------------------------------------------------------------------------- materials
def mat_new(name):
    return bpy.data.materials.new(name)


def painted_metal(name, paint="#1B2A44", wear=0.6, rust=0.4, snow=0.0, rough=0.5):
    """Painted sheet steel: chipped on edges and by noise, rust at chips, grime in crevices, dents."""
    m = mat_new(name)
    nt = NT(m)
    obj = nt.coords("Object")
    edge = nt.edge_mask(0.005, 0.8)
    chips_n = nt.noise(14.0, 9.0, 0.7, vec=obj)
    chip_noise = nt.rng(chips_n, 0.50 - 0.1 * wear, 0.58 - 0.1 * wear, 0.0, 1.0)
    chip = nt.math("MAXIMUM", nt.math("MULTIPLY", edge, nt.rng(chips_n, 0.35, 0.6, 0.35, 1.0)), chip_noise, clamp=True)
    chip = nt.math("MULTIPLY", chip, wear * 1.4 if wear < 0.7 else 1.0, clamp=True)
    rust_n = nt.noise(7.0, 8.0, 0.65, vec=obj)
    rust_m = nt.math("MULTIPLY", nt.rng(rust_n, 0.45, 0.62, 0.0, 1.0), rust, clamp=True)
    bare = nt.mix(nt.rng(nt.noise(30.0, 4.0, 0.5, vec=obj), 0.3, 0.7, 0.0, 1.0), hexc("#5A5D63"), hexc("#7B7E84"))
    steel = nt.mix(rust_m, bare, hexc("#4A2412"))
    col = nt.mix(chip, hexc(paint), steel)
    grime = nt.cavity(0.04)
    col = nt.mul_col(col, nt.mix(grime, (1, 1, 1), hexc("#2A2420")), 1.0)
    metal = nt.math("MULTIPLY", chip, nt.math("SUBTRACT", 1.0, rust_m), clamp=True)
    r = nt.math("ADD", nt.math("MULTIPLY", nt.rng(chip, 0, 1, rough, 0.36), 1.0),
                nt.math("MULTIPLY", nt.rng(nt.noise(60.0, 5.0, 0.6, vec=obj), 0.3, 0.7, -0.08, 0.1), 1.0))
    col, r, sm = finish_snow(nt, col, r, snow, 9.0, obj)
    dents = nt.noise(5.0, 5.0, 0.55, vec=obj)
    scratches = nt.noise(180.0, 3.0, 0.5, vec=nt.mapping(obj, (1.0, 1.0, 0.08)))
    nrm = nt.bump(nt.math("ADD", nt.math("MULTIPLY", dents, 0.6), nt.math("MULTIPLY", scratches, 0.25)), 0.35, 0.01)
    principled(nt, col, r, metal, nrm)
    return m


def weathered_wood(name, base=PAL["timberOut"], dark=PAL["timberOutShade"], axis="z", snow=0.0, wear=0.6,
                   scale=1.0, moss=0.0, plank_w=0.0, plank_x0=0.0, obj_tint=0.0):
    """Silver-grey weathered timber: stretched grain, cracks, knots, worn edges, dirt in cavities, optional snow."""
    m = mat_new(name)
    nt = NT(m)
    obj = nt.coords("Object")
    sc = {"x": (0.05, 1, 1), "y": (1, 0.05, 1), "z": (1, 1, 0.05)}[axis]
    gv = nt.mapping(obj, tuple(s * 22.0 * scale for s in sc))
    g1 = nt.noise(1.0, 6.0, 0.62, vec=gv, distortion=0.6)
    gv2 = nt.mapping(obj, tuple(s * 90.0 * scale for s in sc))
    g2 = nt.noise(1.0, 3.0, 0.5, vec=gv2)
    grain = nt.math("ADD", nt.math("MULTIPLY", g1, 0.7), nt.math("MULTIPLY", g2, 0.3))
    col = nt.mix(nt.rng(grain, 0.3, 0.75, 0.0, 1.0), hexc(dark), hexc(base))
    if plank_w:                                         # every plank gets its own tone (white noise on the plank index)
        sx = nt.node("ShaderNodeSeparateXYZ")
        nt.link(obj, sx.inputs["Vector"])
        pid = nt.math("FLOOR", nt.math("DIVIDE", nt.math("SUBTRACT", sx.outputs["X"], plank_x0), plank_w))
        wn = nt.node("ShaderNodeTexWhiteNoise", noise_dimensions="1D")
        nt.link(pid, wn.inputs["W"])
        col = nt.mul_col(col, nt.mix(wn.outputs["Value"], hexc("#8FA0B8"), hexc("#B5A590")), 1.0)
    if obj_tint:                                        # every object using this material gets its own tone
        oi = nt.node("ShaderNodeObjectInfo")
        lo, hi = 1.0 - obj_tint, 1.0 + obj_tint
        col = nt.mul_col(col, nt.mix(oi.outputs["Random"], (lo, lo, lo), (hi, hi, hi)), 1.0)
    # cracks along the grain
    crack_v = nt.mapping(obj, tuple(s * 9.0 * scale for s in sc))
    cr = nt.voronoi(1.0, "DISTANCE_TO_EDGE", "Distance", vec=nt.mapping(crack_v, (1, 1, 1)), rand=1.0)
    crack = nt.rng(cr, 0.0, 0.035, 1.0, 0.0)
    crack = nt.math("MULTIPLY", crack, nt.rng(nt.noise(3.0, 2.0, 0.5, vec=obj), 0.45, 0.6, 0.0, 1.0))
    col = nt.mix(crack, col, hexc(PAL["ink"], 1.2))
    # knots
    kn = nt.voronoi(4.0 * scale, "F1", "Distance", vec=nt.mapping(obj, (1, 1, 1)))
    knot = nt.rng(kn, 0.0, 0.16, 1.0, 0.0)
    col = nt.mix(nt.math("MULTIPLY", knot, 0.6), col, hexc(dark, 0.45))
    # lightly worn (pale) edges, dirt in crevices
    edge = nt.edge_mask(0.006, 0.84)
    col = nt.mix(nt.math("MULTIPLY", edge, 0.45 * wear), col, hexc(base, 1.8))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.05), (1, 1, 1), hexc("#25282E")), 1.0)
    if moss:
        mg = nt.noise(6.0, 8.0, 0.65, vec=obj)
        mm = nt.math("MULTIPLY", nt.rng(mg, 0.5, 0.68, 0.0, 1.0), nt.math("ADD", 0.25, nt.cavity(0.08)), clamp=True)
        col = nt.mix(nt.math("MULTIPLY", mm, moss), col, hexc("#2F4535"))
    r = nt.rng(nt.noise(11.0, 4.0, 0.5, vec=obj), 0.3, 0.7, 0.62, 0.9)
    col, r, sm = finish_snow(nt, col, r, snow, 8.0, obj)
    h = nt.math("SUBTRACT", nt.math("ADD", nt.math("MULTIPLY", grain, 0.5), nt.math("MULTIPLY", crack, -1.2)), 0.0)
    nrm = nt.bump(h, 0.55, 0.01)
    principled(nt, col, r, 0.0, nrm)
    return m


def plaster(name, base=PAL["plaster"], dark=PAL["plasterShade"], under="#4A443E", peel=0.06, snow=0.0, damp=0.5):
    """Lime plaster with real surface: trowel undulation + sand grain, irregular (domain-warped) cracks plus hairlines,
    rain streaks running down from ledges, damp stains rising from the ground, small peeled patches showing the substrate."""
    m = mat_new(name)
    nt = NT(m)
    obj = nt.coords("Object")
    wobj = nt.warp(obj, 0.35, 1.3, 4.0)
    n1 = nt.noise(2.6, 8.0, 0.6, vec=wobj)
    n2 = nt.noise(30.0, 5.0, 0.55, vec=obj)
    grain = nt.noise(260.0, 2.0, 0.6, vec=obj)
    col = nt.mix(nt.rng(nt.math("ADD", nt.math("MULTIPLY", n1, 0.65), nt.math("MULTIPLY", n2, 0.35)), 0.3, 0.7, 0.0, 1.0),
                 hexc(dark), hexc(base))
    # lime-wash tone patches (a touch warmer) and sand speckle
    warm = nt.rng(nt.noise(1.1, 4.0, 0.5, vec=obj), 0.45, 0.65, 0.0, 0.5)
    col = nt.mix(warm, col, hexc("#8F8A80"))
    col = nt.mul_col(col, nt.mix(nt.rng(grain, 0.35, 0.7, 0.0, 1.0), hexc("#8A8F99"), (1.15, 1.15, 1.15)), 1.0)
    # rain streaks: vertical, stretched noise, strongest under the eave / lintels
    sep = nt.node("ShaderNodeSeparateXYZ")
    nt.link(obj, sep.inputs["Vector"])
    zco = sep.outputs["Z"]
    streak = nt.noise(5.0, 6.0, 0.6, vec=nt.mapping(wobj, (6.0, 1.0, 0.18)))
    streak_m = nt.math("MULTIPLY", nt.rng(streak, 0.45, 0.62, 0.0, 1.0), nt.rng(zco, 0.6, 2.9, 0.15, 1.0), clamp=True)
    col = nt.mix(nt.math("MULTIPLY", streak_m, 0.55), col, hexc("#222A35"))
    dampm = nt.math("MULTIPLY", nt.rng(zco, -1.0, 0.45, 1.0, 0.0), nt.rng(nt.noise(3.5, 6.0, 0.6, vec=wobj), 0.35, 0.65, 0.3, 1.0))
    col = nt.mix(nt.math("MULTIPLY", dampm, damp), col, hexc("#27303C"))
    # cracks: warped voronoi edges (irregular) + fine hairlines
    cr = nt.voronoi(1.6, "DISTANCE_TO_EDGE", "Distance", vec=nt.warp(obj, 0.45, 2.4, 5.0), rand=1.0)
    crack = nt.math("MULTIPLY", nt.rng(cr, 0.0, 0.010, 1.0, 0.0), nt.rng(nt.noise(1.9, 3.0, 0.5, vec=obj), 0.5, 0.6, 0.0, 1.0))
    hair = nt.voronoi(11.0, "DISTANCE_TO_EDGE", "Distance", vec=nt.warp(obj, 0.2, 6.0, 4.0))
    hairm = nt.math("MULTIPLY", nt.rng(hair, 0.0, 0.004, 1.0, 0.0), nt.rng(nt.noise(4.0, 3.0, 0.5, vec=obj), 0.55, 0.62, 0.0, 0.6))
    col = nt.mix(nt.math("MAXIMUM", crack, hairm), col, hexc("#161A21"))
    # peeled patches
    pn = nt.noise(2.2, 7.0, 0.62, vec=wobj)
    peel_m = nt.rng(pn, 0.64 - 0.3 * peel, 0.655 - 0.3 * peel, 0.0, 1.0)
    brick = nt.mix(nt.rng(nt.voronoi(16.0, "F1", "Distance", vec=obj), 0, 0.5, 0, 1), hexc("#5B3A30"), hexc(under))
    col = nt.mix(peel_m, col, brick)
    r = nt.rng(n2, 0.3, 0.7, 0.78, 0.97)
    col, r, sm = finish_snow(nt, col, r, snow, 6.0, obj)
    # relief: undulation + medium + grain, cracks cut in, peeled areas step down
    big = nt.math("MULTIPLY", n1, 0.9)
    h = nt.math("ADD", nt.math("ADD", big, nt.math("MULTIPLY", n2, 0.35)),
                nt.math("ADD", nt.math("MULTIPLY", grain, 0.12), nt.math("ADD", nt.math("MULTIPLY", peel_m, -1.2),
                                                                       nt.math("MULTIPLY", nt.math("MAXIMUM", crack, hairm), -1.0))))
    nrm = nt.bump(h, 0.9, 0.02)
    principled(nt, col, r, 0.0, nrm)
    return m


def glass_mat(name, tint="#DDE6EE", rough=0.04, ior=1.45, dirt=0.35, soot=0.0):
    """Glass that lets shadow rays through (soft light, no caustic noise). dirt = smudges, soot = dark top gradient."""
    m = mat_new(name)
    nt = NT(m)
    for nd in list(nt.n):
        if nd.type == "OUTPUT_MATERIAL":
            out = nd
        elif nd.type == "BSDF_PRINCIPLED":
            nt.n.remove(nd)
    obj = nt.coords("Object")
    smudge = nt.noise(14.0, 6.0, 0.6, vec=obj)
    r = nt.math("ADD", rough, nt.math("MULTIPLY", nt.rng(smudge, 0.4, 0.7, 0.0, 1.0), dirt * 0.25))
    pr = nt.node("ShaderNodeBsdfPrincipled")
    col = hexc(tint)
    if soot:
        gz = nt.node("ShaderNodeSeparateXYZ")
        nt.link(obj, gz.inputs["Vector"])
        sm = nt.math("MULTIPLY", nt.rng(gz.outputs["Z"], 0.15, 0.205, 0.0, 1.0), soot)
        col = nt.mix(sm, col, hexc("#2B2520"))
    if isinstance(col, tuple):
        pr.inputs["Base Color"].default_value = (*col, 1.0)
    else:
        nt.link(col, pr.inputs["Base Color"])
    nt.link(r, pr.inputs["Roughness"])
    pr.inputs["Transmission Weight"].default_value = 1.0
    pr.inputs["IOR"].default_value = ior
    nt.link(nt.bump(smudge, 0.04, 0.003), pr.inputs["Normal"])
    tr = nt.node("ShaderNodeBsdfTransparent")
    lp = nt.node("ShaderNodeLightPath")
    mx = nt.node("ShaderNodeMixShader")
    nt.link(lp.outputs["Is Shadow Ray"], mx.inputs[0])
    nt.link(pr.outputs["BSDF"], mx.inputs[1])
    nt.link(tr.outputs["BSDF"], mx.inputs[2])
    nt.link(mx.outputs["Shader"], out.inputs["Surface"])
    return m


def emission_mat(name, color=PAL["amber"], strength=8.0, edge=None, core=None, gradient_z=None):
    """Emissive surface (noise-free: no stochastic transparency).
    edge: float 0..1 -> emission falls to that fraction at grazing angles (soft flame edge).
    core: hex -> colour blends toward it where the surface faces the camera (hot centre).
    gradient_z=(z0, z1, col_bottom, col_top): colour by object-space Z."""
    m = mat_new(name)
    nt = NT(m)
    for nd in list(nt.n):
        if nd.type == "BSDF_PRINCIPLED":
            nt.n.remove(nd)
        elif nd.type == "OUTPUT_MATERIAL":
            out = nd
    col = hexc(color)
    if gradient_z:
        z0, z1, cb, ct = gradient_z
        sep = nt.node("ShaderNodeSeparateXYZ")
        nt.link(nt.coords("Object"), sep.inputs["Vector"])
        col = nt.mix(nt.rng(sep.outputs["Z"], z0, z1, 0.0, 1.0), hexc(cb), hexc(ct))
    lw = nt.node("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    if core:
        col = nt.mix(nt.rng(lw.outputs["Facing"], 0.35, 1.0, 0.0, 1.0), col, hexc(core))
    em = nt.node("ShaderNodeEmission")
    if isinstance(col, tuple):
        em.inputs["Color"].default_value = (*col, 1.0)
    else:
        nt.link(col, em.inputs["Color"])
    if edge is not None:
        nt.link(nt.math("MULTIPLY", nt.rng(lw.outputs["Facing"], 0.0, 0.85, edge, 1.0), strength), em.inputs["Strength"])
    else:
        em.inputs["Strength"].default_value = strength
    nt.link(em.outputs["Emission"], out.inputs["Surface"])
    return m


def simple_mat(name, color, rough=0.6, metal=0.0):
    m = mat_new(name)
    nt = NT(m)
    principled(nt, hexc(color) if isinstance(color, str) else color, rough, metal)
    return m


# --------------------------------------------------------------------------- geometry helpers
def obj_from_bm(name, bm, mat=None, collection=None, smooth=True, bevel=None, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if mat is not None:
        me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    (collection or bpy.context.scene.collection).objects.link(ob)
    if bevel:
        b = ob.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = 2
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(35)
    if parent is not None:
        ob.parent = parent
        ob.matrix_parent_inverse = parent.matrix_world.inverted()
    return ob


def lathe(profile, segs=48, close_loop=False, bm=None, offset=(0, 0, 0), jitter=0.0, rng=None):
    """Revolve (r, z) points about Z. Points with r ~ 0 collapse to one vertex (poles). close_loop joins last -> first."""
    own = bm is None
    bm = bm or bmesh.new()
    rings = []
    for (r, z) in profile:
        if r < 1e-7:
            v = bm.verts.new((offset[0], offset[1], z + offset[2]))
            rings.append([v] * segs)
        else:
            ring = []
            for j in range(segs):
                a = 2 * math.pi * j / segs
                rr = r * (1 + (rng.uniform(-jitter, jitter) if (jitter and rng) else 0.0))
                ring.append(bm.verts.new((offset[0] + rr * math.cos(a), offset[1] + rr * math.sin(a), z + offset[2])))
            rings.append(ring)
    n = len(rings)
    pairs = [(i, i + 1) for i in range(n - 1)] + ([(n - 1, 0)] if close_loop else [])
    for (i, k) in pairs:
        for j in range(segs):
            j2 = (j + 1) % segs
            vs = [rings[i][j], rings[i][j2], rings[k][j2], rings[k][j]]
            uniq = []
            for v in vs:
                if v not in uniq:
                    uniq.append(v)
            if len(uniq) >= 3:
                try:
                    bm.faces.new(uniq)
                except ValueError:
                    pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm if not own else bm


def box_bm(bm, c, s, rot_z=0.0):
    r = bmesh.ops.create_cube(bm, size=1.0)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    for v in r["verts"]:
        x, y, z = v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]
        v.co = Vector((c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, c[2] + z))
    return r


def tube_curve(name, pts, radius, mat, collection=None, parent=None, resolution=3, cyclic=False):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = 3
    cu.resolution_u = resolution
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (c[0], c[1], c[2], 1.0)
    sp.use_cyclic_u = cyclic
    cu.materials.append(mat)
    ob = bpy.data.objects.new(name, cu)
    (collection or bpy.context.scene.collection).objects.link(ob)
    if parent is not None:
        ob.parent = parent
        ob.matrix_parent_inverse = parent.matrix_world.inverted()
    return ob


def empty(name, loc=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None)
    ob.location = loc
    bpy.context.scene.collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
        ob.matrix_parent_inverse = parent.matrix_world.inverted()
    return ob


# --------------------------------------------------------------------------- lights, world, camera, render
def sun(name, direction_from, energy, color, angle_deg=0.5):
    li = bpy.data.lights.new(name, "SUN")
    li.energy = energy
    li.color = color
    li.angle = math.radians(angle_deg)
    ob = bpy.data.objects.new(name, li)
    d = Vector(direction_from).normalized()
    ob.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def point(name, loc, energy, color, radius=0.02, parent=None):
    li = bpy.data.lights.new(name, "POINT")
    li.energy = energy
    li.color = color
    li.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, li)
    ob.location = loc
    bpy.context.scene.collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
        ob.matrix_parent_inverse = parent.matrix_world.inverted()
    return ob


def area(name, loc, target, energy, color, size=2.0):
    li = bpy.data.lights.new(name, "AREA")
    li.energy = energy
    li.color = color
    li.size = size
    ob = bpy.data.objects.new(name, li)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def night_world(top="#0B1320", horizon="#22345A", strength=1.0, stars=True):
    """Sky gradient + stars. (Do NOT put fog on the world: an infinite volume hides the whole sky; use fog_box.)"""
    w = bpy.data.worlds.new("Night")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = NT(w)
    nt.n.clear()
    out = nt.node("ShaderNodeOutputWorld")
    bg = nt.node("ShaderNodeBackground")
    tc = nt.node("ShaderNodeTexCoord")
    nrm = nt.node("ShaderNodeVectorMath", operation="NORMALIZE")      # world coords = view direction
    nt.link(tc.outputs["Object"], nrm.inputs[0])
    sep = nt.node("ShaderNodeSeparateXYZ")
    nt.link(nrm.outputs["Vector"], sep.inputs["Vector"])
    # elevation 0 at horizon -> 1 at zenith
    t = nt.rng(sep.outputs["Z"], 0.0, 0.9, 0.0, 1.0)
    col = nt.mix(nt.math("POWER", t, 0.6), hexc(horizon), hexc(top))
    if stars:
        gen = nrm.outputs["Vector"]
        v = nt.voronoi(520.0, "F1", "Distance", vec=gen, rand=1.0)
        st = nt.rng(v, 0.0, 0.035, 1.0, 0.0)
        st = nt.math("MULTIPLY", st, nt.rng(nt.noise(40.0, 2.0, 0.5, vec=gen), 0.4, 0.8, 0.2, 1.0))
        st = nt.math("MULTIPLY", st, nt.rng(sep.outputs["Z"], 0.12, 0.4, 0.0, 1.0))
        add = nt.node("ShaderNodeMix", data_type="RGBA", blend_type="ADD")
        add.inputs[0].default_value = 1.0
        nt.link(col, add.inputs[6])
        nt.link(nt.mix(st, (0.0, 0.0, 0.0), (4.0, 4.5, 5.5)), add.inputs[7])
        col = add.outputs[2]
    nt.link(col, bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    nt.link(bg.outputs["Background"], out.inputs["Surface"])
    return w


def fog_box(center=(0, 100, 25), size=(240, 300, 60), density=0.010, color="#7F96BA", aniso=0.45, patchy=0.6, scale=0.03, name="Fog"):
    """Finite scattering-fog volume (a closed box). Patchy: density varies with 3D noise. Camera may be inside it."""
    m = mat_new(name)
    nt = NT(m)
    for nd in list(nt.n):
        if nd.type == "BSDF_PRINCIPLED":
            nt.n.remove(nd)
        elif nd.type == "OUTPUT_MATERIAL":
            out = nd
    vs = nt.node("ShaderNodeVolumeScatter")
    vs.inputs["Color"].default_value = (*hexc(color), 1.0)
    vs.inputs["Anisotropy"].default_value = aniso
    if patchy:
        n = nt.noise(scale, 5.0, 0.55, vec=nt.coords("Object"))
        dens = nt.math("MULTIPLY", nt.rng(n, 0.3, 0.7, 1.0 - patchy, 1.0 + patchy), density)
        nt.link(dens, vs.inputs["Density"])
    else:
        vs.inputs["Density"].default_value = density
    nt.link(vs.outputs["Volume"], out.inputs["Volume"])
    bm = bmesh.new()
    box_bm(bm, center, size)
    ob = obj_from_bm(name, bm, m, smooth=False)
    ob.visible_shadow = False
    return ob


def camera(loc, target, lens=35.0, dof=None, shift_y=0.0, clip=(0.05, 2000)):
    cam = bpy.data.cameras.new("Cam")
    cam.sensor_fit = "HORIZONTAL"
    cam.sensor_width = 36.0
    cam.lens = lens
    cam.shift_y = shift_y
    cam.clip_start, cam.clip_end = clip
    ob = bpy.data.objects.new("Cam", cam)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    if dof:
        cam.dof.use_dof = True
        cam.dof.focus_distance = dof[0]
        cam.dof.aperture_fstop = dof[1]
    return ob


def setup_render(w, h, samples=128, transparent=False, exposure=0.0, look="AgX - Medium High Contrast", denoise=True,
                 threshold=0.02, max_bounces=6):
    sc = bpy.context.scene
    r = sc.render
    r.engine = "CYCLES"
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA" if transparent else "RGB"
    r.image_settings.color_depth = "8"
    r.film_transparent = transparent
    cy = sc.cycles
    cy.device = "CPU"
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = threshold
    cy.use_denoising = denoise
    try:
        cy.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    cy.max_bounces = max_bounces
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 4
    cy.transmission_bounces = 6
    cy.transparent_max_bounces = 12
    cy.volume_bounces = 1
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.sample_clamp_indirect = 8.0
    if transparent:
        cy.film_transparent_glass = True
        cy.film_transparent_roughness = 0.12
    sc.view_settings.exposure = exposure
    try:
        sc.view_settings.look = look
    except Exception:
        pass
    return sc


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
