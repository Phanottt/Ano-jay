"""tp_mats: more detailed materials for props and environments (same rules as tp_lib: Mix by index, snow settles on ledges)."""
import bpy

from tp_lib import (PAL, hexc, NT, principled, finish_snow, mat_new, painted_metal, weathered_wood, simple_mat)


def stone_mat(name="Stone", snow=0.5, moss=0.25, base="#7B8088", dark="#454A52", cell=6.0):
    """Cut/field stone: per-stone tone (voronoi cells), dark mortar lines, chips, damp moss in crevices, snow on tops."""
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    wo = nt.warp(o, 0.12, 2.0)
    cellc = nt.voronoi(cell, "F1", "Color", vec=wo)
    sepc = nt.node("ShaderNodeSeparateColor")
    nt.link(cellc, sepc.inputs["Color"])
    n1 = nt.noise(3.0, 8.0, 0.6, vec=o)
    n2 = nt.noise(60.0, 5.0, 0.55, vec=o)
    tone = nt.math("ADD", nt.math("MULTIPLY", sepc.outputs["Red"], 0.6), nt.math("MULTIPLY", n1, 0.4))
    col = nt.mix(nt.rng(tone, 0.2, 0.8, 0.0, 1.0), hexc(dark), hexc(base))
    warm = nt.rng(sepc.outputs["Green"], 0.6, 1.0, 0.0, 0.35)
    col = nt.mix(warm, col, hexc("#8A8272"))
    col = nt.mul_col(col, nt.mix(nt.rng(n2, 0.3, 0.7, 0.0, 1.0), hexc("#9AA0A8"), (1.15, 1.15, 1.15)), 1.0)
    edge = nt.rng(nt.voronoi(cell, "DISTANCE_TO_EDGE", "Distance", vec=wo), 0.0, 0.04, 1.0, 0.0)
    col = nt.mix(nt.math("MULTIPLY", edge, 0.8), col, hexc("#15181D"))
    cav = nt.cavity(0.08)
    col = nt.mul_col(col, nt.mix(cav, (1, 1, 1), hexc("#2A2D33")), 1.0)
    if moss:
        mm = nt.math("MULTIPLY", nt.rng(nt.noise(5.0, 8.0, 0.65, vec=o), 0.5, 0.68, 0.0, 1.0), nt.math("ADD", 0.15, cav), clamp=True)
        col = nt.mix(nt.math("MULTIPLY", mm, moss), col, hexc("#2F4535"))
    r = nt.rng(n2, 0.3, 0.7, 0.72, 0.95)
    col, r, _ = finish_snow(nt, col, r, snow, 6.0, o)
    h = nt.math("ADD", nt.math("MULTIPLY", n1, 0.5), nt.math("ADD", nt.math("MULTIPLY", n2, 0.25), nt.math("MULTIPLY", edge, -0.8)))
    principled(nt, col, r, 0.0, nt.bump(h, 0.8, 0.012))
    return m


def rock_mat(name="Rock", snow=0.6, moss=0.35):
    """Boulder: strata streaks, cracks, lichen-moss in crevices, snow on up-facing surfaces."""
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    wo = nt.warp(o, 0.25, 1.4, 4.0)
    strata = nt.noise(3.0, 6.0, 0.55, vec=nt.mapping(wo, (1.0, 1.0, 3.5)))
    col = nt.mix(nt.rng(strata, 0.3, 0.7, 0.0, 1.0), hexc("#3E434C"), hexc("#7D838D"))
    n2 = nt.noise(45.0, 6.0, 0.6, vec=o)
    col = nt.mul_col(col, nt.mix(nt.rng(n2, 0.3, 0.7, 0.0, 1.0), hexc("#8C929B"), (1.2, 1.2, 1.2)), 1.0)
    cr = nt.math("MULTIPLY", nt.rng(nt.voronoi(1.1, "DISTANCE_TO_EDGE", "Distance", vec=wo), 0.0, 0.010, 1.0, 0.0), nt.rng(nt.noise(2.0, 3.0, 0.5, vec=o), 0.5, 0.62, 0.0, 1.0))
    col = nt.mix(nt.math("MULTIPLY", cr, 0.9), col, hexc("#14171C"))
    cav = nt.cavity(0.2)
    col = nt.mul_col(col, nt.mix(cav, (1, 1, 1), hexc("#2B2F36")), 1.0)
    if moss:
        mm = nt.math("MULTIPLY", nt.rng(nt.noise(4.0, 8.0, 0.65, vec=o), 0.48, 0.66, 0.0, 1.0), nt.math("ADD", 0.1, cav), clamp=True)
        col = nt.mix(nt.math("MULTIPLY", mm, moss), col, hexc("#2C4132"))
    r = nt.rng(n2, 0.3, 0.7, 0.75, 0.96)
    col, r, _ = finish_snow(nt, col, r, snow, 5.0, o)
    h = nt.math("ADD", nt.math("MULTIPLY", strata, 0.4), nt.math("ADD", nt.math("MULTIPLY", n2, 0.35), nt.math("MULTIPLY", cr, -0.9)))
    principled(nt, col, r, 0.0, nt.bump(h, 1.0, 0.03))
    return m


def burlap_mat(name="Burlap", base="#8B8670", dark="#4F4A3C"):
    """Coarse woven sack cloth: two crossed thread bands, fuzz, stains, dirt in folds."""
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    wa = nt.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="X")
    wa.inputs["Scale"].default_value = 120.0
    wa.inputs["Distortion"].default_value = 1.2
    nt.link(nt.warp(o, 0.02, 40.0), wa.inputs["Vector"])
    wb = nt.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Y")
    wb.inputs["Scale"].default_value = 120.0
    wb.inputs["Distortion"].default_value = 1.2
    nt.link(nt.warp(o, 0.02, 40.0), wb.inputs["Vector"])
    weave = nt.math("ADD", wa.outputs["Fac"], wb.outputs["Fac"])
    n1 = nt.noise(6.0, 6.0, 0.55, vec=o)
    col = nt.mix(nt.rng(nt.math("ADD", nt.math("MULTIPLY", weave, 0.35), nt.math("MULTIPLY", n1, 0.65)), 0.25, 0.85, 0.0, 1.0),
                 hexc(dark), hexc(base))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.08), (1, 1, 1), hexc("#3B3629")), 1.0)
    stain = nt.rng(nt.noise(2.0, 4.0, 0.6, vec=o), 0.55, 0.7, 0.0, 0.6)
    col = nt.mix(stain, col, hexc("#2F2A20"))
    principled(nt, col, 0.95, 0.0, nt.bump(weave, 0.7, 0.004))
    return m


def hay_mat(name="Hay"):
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    n = nt.noise(5.0, 4.0, 0.5, vec=o)
    g = nt.noise(90.0, 3.0, 0.5, vec=o)
    col = nt.mix(nt.rng(nt.math("ADD", nt.math("MULTIPLY", n, 0.6), nt.math("MULTIPLY", g, 0.4)), 0.25, 0.8, 0.0, 1.0),
                 hexc("#5E5A3F"), hexc("#A29A6A"))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.15), (1, 1, 1), hexc("#3A3626")), 1.0)
    principled(nt, col, 0.7, 0.0)
    return m


def wax_mat(name="Wax", color="#E8E1CC"):
    m = mat_new(name)
    nt = NT(m)
    b = principled(nt, hexc(color), 0.35, 0.0)
    b.inputs["Subsurface Weight"].default_value = 0.85
    b.inputs["Subsurface Radius"].default_value = (1.0, 0.75, 0.45)
    b.inputs["Subsurface Scale"].default_value = 0.012
    b.inputs["Specular IOR Level"].default_value = 0.55
    return m


def paper_mat(name="Newsprint", ink=True):
    """Aged newsprint: yellowed, foxing, fold creases, and lines of 'type' (banded, noisy) so it reads as printed."""
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    sep = nt.node("ShaderNodeSeparateXYZ")
    nt.link(o, sep.inputs["Vector"])
    base = nt.mix(nt.rng(nt.noise(4.0, 6.0, 0.6, vec=o), 0.3, 0.7, 0.0, 1.0), hexc("#B9AE92"), hexc("#D7CDB1"))
    col = nt.mix(nt.rng(nt.noise(18.0, 4.0, 0.7, vec=o), 0.6, 0.75, 0.0, 0.7), base, hexc("#7C6A48"))     # foxing
    if ink:                                              # lines of tiny type in columns, broken into words; headline band at the top
        rows = nt.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Y")
        rows.inputs["Scale"].default_value = 85.0
        rows.inputs["Distortion"].default_value = 0.0
        nt.link(o, rows.inputs["Vector"])
        words = nt.rng(nt.noise(260.0, 2.0, 0.5, vec=nt.mapping(o, (1.0, 0.05, 1.0))), 0.42, 0.52, 0.0, 1.0)
        gutter = nt.rng(nt.math("ABSOLUTE", nt.math("SUBTRACT", nt.math("MODULO", nt.math("ADD", sep.outputs["X"], 0.5), 0.13), 0.065)), 0.0, 0.006, 0.0, 1.0)
        blk = nt.math("MULTIPLY", nt.math("MULTIPLY", nt.rng(rows.outputs["Fac"], 0.5, 0.65, 0.0, 1.0), words), gutter)
        col = nt.mix(nt.math("MULTIPLY", blk, 0.55), col, hexc("#1B1913"))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.04), (1, 1, 1), hexc("#6B5C42")), 1.0)
    principled(nt, col, 0.85, 0.0, nt.bump(nt.noise(300.0, 3.0, 0.5, vec=o), 0.25, 0.002))
    return m


def log_mat(name="Log", snow=0.0, bark="#3A3A3F", wood="#8B7B62", axis="z", moss=0.0):
    """Cut log: bark on the sides (deep furrows), growth rings + radial checks on the end grain, snow on top."""
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    geo = nt.node("ShaderNodeNewGeometry")
    # end grain test uses the OBJECT-space axis: ask the object normal via a vector transform
    tn = nt.node("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="OBJECT")
    nt.link(geo.outputs["Normal"], tn.inputs["Vector"])
    sep = nt.node("ShaderNodeSeparateXYZ")
    nt.link(tn.outputs["Vector"], sep.inputs["Vector"])
    ax = {"x": sep.outputs["X"], "y": sep.outputs["Y"], "z": sep.outputs["Z"]}[axis]
    cap = nt.rng(nt.math("ABSOLUTE", ax), 0.75, 0.95, 0.0, 1.0)
    # rings: distance from the axis, warped
    flat = {"x": (0.0, 1.0, 1.0), "y": (1.0, 0.0, 1.0), "z": (1.0, 1.0, 0.0)}[axis]
    wv = nt.mapping(nt.warp(o, 0.05, 6.0, 3.0), tuple(f * 18.0 for f in flat))
    ring = nt.node("ShaderNodeTexWave", wave_type="RINGS", rings_direction="SPHERICAL")
    ring.inputs["Scale"].default_value = 1.0
    ring.inputs["Distortion"].default_value = 1.5
    ring.inputs["Detail"].default_value = 3.0
    nt.link(wv, ring.inputs["Vector"])
    rings = ring.outputs["Fac"]
    wood_col = nt.mix(nt.rng(rings, 0.2, 0.8, 0.0, 1.0), hexc(wood, 0.55), hexc(wood))
    ck = nt.rng(nt.voronoi(5.0, "DISTANCE_TO_EDGE", "Distance", vec=nt.mapping(o, tuple(f * 1.0 for f in flat))), 0.0, 0.02, 1.0, 0.0)
    wood_col = nt.mix(nt.math("MULTIPLY", ck, 0.8), wood_col, hexc("#241C12"))
    st = {"x": (0.05, 1, 1), "y": (1, 0.05, 1), "z": (1, 1, 0.05)}[axis]
    furrow = nt.noise(1.0, 6.0, 0.6, vec=nt.mapping(nt.warp(o, 0.2, 4.0), tuple(s * 14.0 for s in st)), distortion=0.5)
    bark_col = nt.mix(nt.rng(furrow, 0.3, 0.7, 0.0, 1.0), hexc("#17181C"), hexc(bark))
    if moss:
        bark_col = nt.mix(nt.math("MULTIPLY", nt.rng(nt.noise(6.0, 6.0, 0.6, vec=o), 0.5, 0.68, 0.0, 1.0), moss), bark_col, hexc("#2F4535"))
    col = nt.mix(cap, bark_col, wood_col)
    col = nt.mul_col(col, nt.mix(nt.cavity(0.05), (1, 1, 1), hexc("#25201A")), 1.0)
    r = nt.rng(cap, 0, 1, 0.9, 0.7)
    col, r, _ = finish_snow(nt, col, r, snow, 9.0, o)
    h = nt.math("ADD", nt.math("MULTIPLY", furrow, 1.0 - 0.0), nt.math("MULTIPLY", ck, -0.6))
    principled(nt, col, r, 0.0, nt.bump(h, 0.9, 0.012))
    return m


def rope_mat(name="Rope", color="#8A7B5F"):
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    f = nt.noise(60.0, 5.0, 0.6, vec=o)
    col = nt.mix(nt.rng(f, 0.3, 0.7, 0.0, 1.0), hexc("#4B4030"), hexc(color))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.02), (1, 1, 1), hexc("#2A241A")), 1.0)
    principled(nt, col, 0.92, 0.0, nt.bump(f, 0.8, 0.002))
    return m


def enamel_mat(name="Enamel", color="#C9D2DC", rim="#1B2A44", wear=0.9):
    """Chipped enamelware: glossy coat, dark iron showing at the rim and chips, rust bloom."""
    return painted_metal(name, paint=color, wear=wear, rust=0.35, rough=0.22)
