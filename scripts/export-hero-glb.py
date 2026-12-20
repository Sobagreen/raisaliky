"""Bake multi-slot Blender NLA clips to independent tracks for glTF export.

Usage: blender --background --python scripts/export-hero-glb.py -- <scene-stem>
The source .blend is opened but never saved. Output goes to public/models.
"""
import bpy,sys,os
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
model = args[0] if args else 'mantis_king'
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'jungle_chess_output' / (model + '.blend')))
rigs=[o for o in bpy.data.collections['00 | CONTROLS AND RIGS'].objects if o.animation_data and o.animation_data.nla_tracks]
ctrl=next(o for o in bpy.data.collections['00 | CONTROLS AND RIGS'].objects if o.name.startswith('CTRL') and 'clip' in o)
names=['0 | Idle','1 | Victory','2 | Defeat','3 | Special']; frames=list(range(1,122,5)); data={}
for i,name in enumerate(names):
 ctrl['clip']=i;ctrl.update_tag();bpy.context.view_layer.update()
 for f in frames:
  bpy.context.scene.frame_set(f);bpy.context.view_layer.update()
  for o in rigs:data[(i,f,o.name)]=(o.location.copy(),o.rotation_euler.copy(),o.scale.copy())
print('BAKED',len(rigs),flush=True)
for o in rigs:
 o.animation_data_clear();o.animation_data_create()
 for i,name in enumerate(names):
  a=bpy.data.actions.new(o.name+' / '+name)
  o.animation_data.action=a
  for f in frames:
   loc,rot,scale=data[(i,f,o.name)];o.location=loc;o.rotation_euler=rot;o.scale=scale
   for path in ('location','rotation_euler','scale'):o.keyframe_insert(data_path=path,frame=f)
  slot=o.animation_data.action_slot;o.animation_data.action=None
  track=o.animation_data.nla_tracks.new();track.name=name
  strip=track.strips.new(name,1,a);strip.name=name;strip.action_slot=slot
bpy.ops.object.select_all(action='DESELECT')
for name in ('00 | CONTROLS AND RIGS','02 | FULL BODY CHARACTER'):
 for o in bpy.data.collections[name].objects:
  if not o.name.startswith('CTRL'):o.select_set(True)
bpy.context.scene.frame_set(1)
target=str(ROOT / 'public' / 'models' / (model + '.glb'))
os.makedirs(os.path.dirname(target), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=target,export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_nla_strips=True,export_anim_scene_split_object=False,export_frame_range=False,export_force_sampling=True,export_optimize_animation_size=True,export_yup=True,export_apply=False,export_extras=True)
print('EXPORTED',target,os.path.getsize(target),flush=True)
