"""Adds the joint rules to the worker in Blender (4.x / 5.x).
Use: File > Import > glTF 2.0 > model/worker.glb, then open this file in the Text Editor and press Run."""
import bpy, math

arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and 'foreArm_L' in o.data.bones)
bpy.context.view_layer.objects.active = arm
rules = {b.name: b['limits'].to_dict() for b in arm.data.bones if 'limits' in b}   # stored inside the GLB
assert rules, 'no limits found: import with "Custom Properties" enabled'

# Point every bone straight up with no roll, so its local X/Y/Z equal the model's glTF X/Y/Z.
# This changes only how the bones are drawn and oriented, not the mesh.
bpy.ops.object.mode_set(mode='EDIT')
for b in arm.data.edit_bones: b.use_connect = False
for b in arm.data.edit_bones:
    b.tail = (b.head.x, b.head.y, b.head.z + 0.08); b.roll = 0
bpy.ops.object.mode_set(mode='OBJECT')

for name, r in rules.items():
    pb = arm.pose.bones[name]
    pb.rotation_mode = 'ZYX'                       # same order as glTF viewers' "XYZ"
    c = pb.constraints.get('Joint rule') or pb.constraints.new('LIMIT_ROTATION')
    c.name, c.owner_space = 'Joint rule', 'LOCAL'
    for i, axis in enumerate('xyz'):
        lo, hi = r[axis]
        setattr(c, 'use_limit_'+axis, True)
        setattr(c, 'min_'+axis, math.radians(lo)); setattr(c, 'max_'+axis, math.radians(hi))
        pb.lock_rotation[i] = lo == hi == 0
        setattr(pb, 'lock_ik_'+axis, lo == hi == 0)
        setattr(pb, 'use_ik_limit_'+axis, True)
        setattr(pb, 'ik_min_'+axis, math.radians(max(lo, -180))); setattr(pb, 'ik_max_'+axis, math.radians(min(hi, 180)))
    pb.lock_location = (True, True, True)
print('joint rules applied to', len(rules), 'bones')
