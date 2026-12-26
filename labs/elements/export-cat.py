"""Blender --background --factory-startup --disable-autoexec MannyAnimations.blend --python export-cat.py"""
import bpy
arm=bpy.data.objects['Armature']
import json
from pathlib import Path
arm.animation_data.use_tweak_mode=False
arm.animation_data.use_nla=False
scene=bpy.context.scene
names=['Hips','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','Spine','Spine2','Neck','Head','LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftToeBase','RightToeBase','RightHandIndex1','RightHandPinky1','RightHandThumb2']
parts=['mixamorig:'+k for k in names]
def pack(m):return [list(row) for row in m]
out={'bind':[pack(arm.data.bones[k].matrix_local) for k in parts]}
for name in ('LiteAtk1','LiteATK2','HeavyATK1','HeavyATK2','ThrustATK1','ThrustATK2','Lite-Idle-loop'):
 a=bpy.data.actions[name]
 arm.animation_data.action=a
 arm.animation_data.action_slot=a.slots[0]
 track=out[name]=[]
 for f in range(int(a.frame_range[0]*2),int(a.frame_range[1]*2)+1):
  scene.frame_set(f//2,subframe=(f%2)*.5)
  track.append([pack(arm.matrix_world@arm.pose.bones[k].matrix) for k in parts])
 print(name,len(track))
Path(__file__).resolve().with_name('dojo-local').joinpath('cat-motion.json').write_text(json.dumps(out),encoding='utf8')
