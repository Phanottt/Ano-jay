# Models and textures

- Cars: seven generic low-poly cars by Daniel Zhabotinsky (Sketchfab, via Objaverse), CC-BY 4.0. Repainted; maker's badges and bonnet ornaments removed.
- Titan's legs: "Realistic male" from Blender Studio's Human Base Meshes, CC0.
- Hands: MakeHuman / MPFB base mesh and default rig, CC0. Skin: "Aksel" by Mindfront, CC0.
- Asphalt, concrete, debris, leather, rust and denim textures: Poly Haven, CC0.
- Sound: recordings from freesound.org, all CC0 (except the voice below), numbers 17804, 51097, 54086, 76804, 117611, 119464, 132929, 149966, 154753, 165808, 177556, 179341, 185474, 222517, 222521, 237375, 238289, 244310, 245660, 262538, 262912, 321482, 329516, 335102, 336023, 349188, 380651, 459981, 496836, 522223, 543675, 575262, 587443, 587928, 592388, 608957, 648786, 655368, 658646, 835102, 845932, 876698, 878048, 879260 and, for the jets, the water and the titan's cry, 69572, 189446, 210428, 260640, 275990, 437973, 442773, 442879 (freesound.org/s/<number>). The sub-bass and the clock's heartbeat are synthesized. The titan's cry is invented: a synthetic throat over slowed-down and distorted lion, elephant, pig and human recordings.
- The driver's line "How long is this gonna take?": "how_long.wav" by shawshank73 (freesound.org/s/96825), CC-BY 3.0, shortened and given a small room. This credit must go with the film. The breath: 799579 by randbsoundbites, CC0.
- Runners (people test only): MakeHuman / MPFB base mesh, rig weights and body targets, CC0; clothes and run cycle made for this film.
- Bridge, car interior, rubble, dust, jets, missiles, smoke and water: made for this film, in code.
- ammo.js: zlib licence. three.js: MIT. Remotion: free for individuals and companies of up to three people; larger companies need a licence.

## Where the raw files came from (only needed to rebuild the packed models; put them in `assets/cache/`)
- `cars/<first 8 of the id>.glb`: huggingface.co/datasets/allenai/objaverse, ids starting e2678da9, 5c17c582, 8509a7f8, aa0becb6, 22015d18, 6c48c94b, 892b2684.
- `human_base_meshes_bundle.blend`: download.blender.org/demo/asset-bundles/human-base-meshes, v1.4.1.
- `base.obj`, `rig.default.json`, `weights.default.json`: the MPFB 2.0.18 add-on, extensions.blender.org. `Aksel_Skin_*.png`: files.makehumancommunity.org, pack skins02.
- `tex/`: polyhaven.com asphalt_02 (2k), cracked_concrete, concrete_debris, brown_leather, rust_coarse_01, denim_fabric (1k): diff, nor_gl, rough.
