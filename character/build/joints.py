"""Writes ../joints.json: rotation limits in degrees, glTF axes (X = character's left, Y = up, Z = forward).
Right-hand rule. A-pose is 0/0/0."""
import json, pathlib
both = {
    'spine':    dict(x=[-20,45],  y=[-35,35], z=[-25,25], note='+x bend forward, y twist, z lean'),
    'neck':     dict(x=[-25,30],  y=[-40,40], z=[-20,20], note='+x nod forward, y turn, z tilt'),
    'head':     dict(x=[-30,25],  y=[-40,40], z=[-20,20], note='+x chin down, y turn, z tilt'),
}
# left side; the right side mirrors y and z
side = {
    'upperArm': dict(x=[-150,50], y=[-70,70], z=[-25,110], note='-x swing forward, z raise sideways'),
    'foreArm':  dict(x=[-140,0],  y=[-80,80], z=[0,0],     note='elbow: bends forward only (-x), y forearm roll'),
    'hand':     dict(x=[-25,25],  y=[0,0],    z=[-60,70],  note='wrist: z flex, x side bend'),
    'thigh':    dict(x=[-110,30], y=[-40,40], z=[-20,45],  note='-x leg forward, z leg out'),
    'shin':     dict(x=[0,135],   y=[0,0],    z=[0,0],     note='knee: bends backward only (+x)'),
    'foot':     dict(x=[-20,45],  y=[-10,10], z=[-15,15],  note='ankle: +x toes down'),
}
rules = dict(both)
for name, r in side.items():
    rules[name+'_L'] = r
    rules[name+'_R'] = dict(r, y=[-r['y'][1] or 0, -r['y'][0] or 0], z=[-r['z'][1] or 0, -r['z'][0] or 0])
out = pathlib.Path(__file__).resolve().parent.parent/'joints.json'
out.write_text('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in rules.items()) + '\n}\n')
