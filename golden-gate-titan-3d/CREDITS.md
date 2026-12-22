# Models and textures

- Cars: seven generic low-poly cars by Daniel Zhabotinsky (Sketchfab, via Objaverse), CC-BY 4.0. Repainted; maker's badges and bonnet ornaments removed.
- Titan's legs: "Realistic male" from Blender Studio's Human Base Meshes, CC0.
- Hands: MakeHuman / MPFB base mesh and default rig, CC0. Skin: "Aksel" by Mindfront, CC0.
- Asphalt, concrete, debris, leather, rust and denim textures: Poly Haven, CC0.
- Bridge, car interior, rubble and dust: made for this film, in code.
- ammo.js: zlib licence. three.js: MIT. Remotion: free for individuals and companies of up to three people; larger companies need a licence.

## Where the raw files came from (only needed to rebuild the packed models; put them in `assets/cache/`)
- `cars/<first 8 of the id>.glb`: huggingface.co/datasets/allenai/objaverse, ids starting e2678da9, 5c17c582, 8509a7f8, aa0becb6, 22015d18, 6c48c94b, 892b2684.
- `human_base_meshes_bundle.blend`: download.blender.org/demo/asset-bundles/human-base-meshes, v1.4.1.
- `base.obj`, `rig.default.json`, `weights.default.json`: the MPFB 2.0.18 add-on, extensions.blender.org. `Aksel_Skin_*.png`: files.makehumancommunity.org, pack skins02.
- `tex/`: polyhaven.com asphalt_02 (2k), cracked_concrete, concrete_debris, brown_leather, rust_coarse_01, denim_fabric (1k): diff, nor_gl, rough.
