import os, sys
import bpy

# Junta secuencias de fotogramas (0000.jpg, 0001.jpg…) una al lado de otra en un mp4, cada una con su rótulo
# blender -b --factory-startup -P tools/video.py -- salida.mp4 fps carpeta rótulo [carpeta rótulo…]
args = sys.argv[sys.argv.index("--") + 1:]
out, fps, pairs = args[0], int(args[1]), list(zip(args[2::2], args[3::2]))
scene = bpy.context.scene
editor = scene.sequence_editor_create()
frames = [sorted(f for f in os.listdir(folder) if f.endswith(".jpg")) for folder, _ in pairs]
first = bpy.data.images.load(os.path.join(pairs[0][0], frames[0][0]))
width, height = first.size
length = max(len(f) for f in frames)

for i, ((folder, label), names) in enumerate(zip(pairs, frames)):
    strip = editor.strips.new_image(f"tira{i}", os.path.join(folder, names[0]), channel=i * 2 + 1, frame_start=1, fit_method="ORIGINAL")
    for name in names[1:]:
        strip.elements.append(name)
    strip.transform.offset_x = (i - (len(pairs) - 1) / 2) * width
    text = editor.strips.new_effect(f"rótulo{i}", "TEXT", channel=i * 2 + 2, frame_start=1, length=length)
    text.text = label
    text.font_size = height // 16
    text.location = ((i + 0.5) / len(pairs), 0.93)
    text.use_box = True
    text.box_color = (0, 0, 0, 0.6)
    text.box_margin = 0.01

scene.render.resolution_x = width * len(pairs)
scene.render.resolution_y = height
scene.render.resolution_percentage = 100
# Los fotogramas ya vienen con su color: sin esto Blender les pasa su curva de tono y salen lavados
scene.view_settings.view_transform = "Standard"
scene.render.fps = fps
scene.frame_start, scene.frame_end = 1, length
scene.render.image_settings.media_type = "VIDEO"
scene.render.image_settings.file_format = "FFMPEG"
scene.render.ffmpeg.format = "MPEG4"
scene.render.ffmpeg.codec = "H264"
scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
scene.render.filepath = out
bpy.ops.render.render(animation=True)
