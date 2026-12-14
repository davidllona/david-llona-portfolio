import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SOURCE = os.path.join(ROOT, "assets-externos", "navidad")
OUT = os.path.join(ROOT, "public", "models", "living", "navidad")
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
wanted = [a for a in args if a in ("arbol", "trineo", "papa-noel")] or ["arbol", "trineo", "papa-noel"]


def linear(material):
    if material and material.use_nodes:
        for node in material.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                return tuple(node.inputs["Base Color"].default_value[:3])
    return (0.6, 0.6, 0.6)


def triangles(thing):
    return sum(len(p.vertices) - 2 for p in thing.data.polygons)


def select(things):
    bpy.ops.object.select_all(action="DESELECT")
    for thing in things:
        thing.select_set(True)
    bpy.context.view_layer.objects.active = things[0]


def apply_modifiers(thing, keep=()):
    if thing.data.users > 1:
        thing.data = thing.data.copy()
    select([thing])
    for modifier in list(thing.modifiers):
        if modifier.type in keep:
            continue
        if modifier.type in ("SUBSURF", "MULTIRES"):
            thing.modifiers.remove(modifier)
            continue
        if modifier.type == "BEVEL":
            modifier.segments = 1
        try:
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        except RuntimeError:
            thing.modifiers.remove(modifier)


def paint(thing, colours=None):
    mesh = thing.data
    for attribute in list(mesh.color_attributes):
        mesh.color_attributes.remove(attribute)
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    tones = [colours.get(slot.material.name if slot.material else "", None) if colours else None for slot in thing.material_slots] or [None]
    tones = [tone or linear(slot.material) for tone, slot in zip(tones, thing.material_slots)] or [(0.6, 0.6, 0.6)]
    for polygon in mesh.polygons:
        tone = tones[min(polygon.material_index, len(tones) - 1)]
        for loop in polygon.loop_indices:
            layer.data[loop].color = (*tone, 1)


def join(things, label):
    select(things)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(things) > 1:
        bpy.ops.object.join()
    whole = bpy.context.view_layer.objects.active
    whole.name = label
    whole.data.name = label
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return whole


def decimate(thing, budget):
    before = triangles(thing)
    if before <= budget:
        return
    select([thing])
    modifier = thing.modifiers.new("reducir", "DECIMATE")
    modifier.ratio = budget / before
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def flatten(thing, budget):
    select([thing])
    flat = thing.modifiers.new("aplanar", "DECIMATE")
    flat.decimate_type = "DISSOLVE"
    flat.angle_limit = math.radians(2)
    flat.delimit = {"MATERIAL"}
    bpy.ops.object.modifier_apply(modifier=flat.name)
    tri = thing.modifiers.new("triangular", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=tri.name)
    decimate(thing, budget)


def frame(things):
    points = np.array([(o.matrix_world @ Vector(c))[:] for o in things for c in o.bound_box])
    low, high = points.min(axis=0), points.max(axis=0)
    return Vector(((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2])), float(max(high - low))


def normalise(things, centre, side):
    for thing in things:
        for vertex in thing.data.vertices:
            vertex.co = (vertex.co - centre) / side


def export(things, name, uv=False):
    os.makedirs(OUT, exist_ok=True)
    select(things)
    for thing in things:
        thing.data.materials.clear()
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_animations=False, export_materials="NONE", export_normals=False, export_texcoords=uv, export_vertex_color="ACTIVE", export_active_vertex_color_when_no_material=True)
    print(f"[navidad] {name}: {sum(triangles(o) for o in things)} triángulos ({', '.join(f'{o.name} {triangles(o)}' for o in things)}) · {os.path.getsize(path) / 1024:.0f} kB")


def meshes():
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


def ball(centre, radius, material):
    mesh = bpy.data.meshes.new("bola")
    shape = bmesh.new()
    bmesh.ops.create_icosphere(shape, subdivisions=1, radius=radius)
    shape.to_mesh(mesh)
    shape.free()
    mesh.materials.append(material)
    thing = bpy.data.objects.new("bola", mesh)
    bpy.context.scene.collection.objects.link(thing)
    thing.location = centre
    return thing


def phases(things):
    # Cada luz lleva su fase en la u para que parpadeen a destiempo; la estrella, fija, va aparte con u = 2
    for index, thing in enumerate(things):
        layer = thing.data.uv_layers.new(name="UVMap")
        phase = 2.0 if thing.name.startswith("Star") or thing.name.startswith("Cube.009") else (index * 0.618) % 1
        for loop in layer.data:
            loop.uv = (phase, 0)


def tree():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(SOURCE, "cartoon-christmas-tree-with-ornaments", "1 Christmas Tree.blend"))
    for name in ("Cube.004", "Cube.005"):
        bpy.data.objects.remove(bpy.data.objects[name])
    things = meshes()
    for thing in things:
        apply_modifiers(thing)
    centre, side = frame(things)
    lights, body = [], []
    for thing in things:
        if thing.name.startswith("Sphere"):
            box = [thing.matrix_world @ Vector(c) for c in thing.bound_box]
            middle = sum(box, Vector()) / 8
            radius = max((box[6] - box[0])[:]) / 2
            lights.append(ball(middle, radius, thing.material_slots[0].material))
            bpy.data.objects.remove(thing)
        elif thing.name.startswith(("Star", "Cube.009")):
            lights.append(thing)
        else:
            body.append(thing)
    for thing in lights + body:
        paint(thing)
    garland = bpy.data.objects["NurbsPath"]
    decimate(garland, 900)
    phases(lights)
    whole = join(body, "arbol")
    flatten(whole, 3600)
    shine = join(lights, "luces")
    normalise([whole, shine], centre, side)
    export([whole, shine], "arbol", uv=True)


# La nieve del modelo se quita: la pone el sombreado de la temporada, y el patín de la derecha sale del espejo de Cube.022
SLED_SNOW = ("SnowBall.021", "SnowBall.029")
# En el .blend el trineo está posado para la foto, girado 40° y ladeado; se deja recto, con los patines en el suelo
SLED_UPRIGHT = (math.radians(90), 0, 0)


def sled():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(SOURCE, "winter-sled-with-snow", "15. SLED.blend"))
    for name in SLED_SNOW:
        bpy.data.objects.remove(bpy.data.objects[name])
    bpy.data.objects["Circle.014"].rotation_euler = SLED_UPRIGHT
    bpy.context.view_layer.update()
    for thing in meshes():
        apply_modifiers(thing)
    bpy.data.objects.remove(bpy.data.objects["Cube.022"])
    things = meshes()
    for thing in things:
        paint(thing, {"Material.098": (0.55, 0.06, 0.05), "Material.099": (0.42, 0.17, 0.05)})
    centre, side = frame(things)
    whole = join(things, "trineo")
    flatten(whole, 3000)
    normalise([whole], centre, side)
    export([whole], "trineo")


SANTA_BUDGET = {"cuerpo": 13000, "brazo": 1600}
ARM = ("forearm", "hand", "palm", "f_", "thumb")


def santa():
    import io_scene_fbx.import_fbx as fbx
    fbx.blen_read_light = lambda *a: bpy.data.lights.new("luz", "POINT")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(SOURCE, "friendly-santa-in-sleigh-asset", "2 naik sledge sambil dadah.fbx"))
    bpy.data.objects.remove(bpy.data.objects["Backlight"])
    rig = bpy.data.objects["Santa Claus.RIG"]
    side = max(("L", "R"), key=lambda s: (rig.matrix_world @ rig.pose.bones[f"DEF-hand.{s}"].head).z)
    elbow = rig.matrix_world @ rig.pose.bones[f"DEF-forearm.{side}"].head
    body, arm = [], []
    for thing in meshes():
        groups = {g.index for g in thing.vertex_groups if g.name.endswith(f".{side}") and any(part in g.name for part in ARM)}
        apply_modifiers(thing)
        paint(thing)
        if groups:
            waving = [sum(g.weight for g in v.groups if g.group in groups) for v in thing.data.vertices]
            piece = thing.copy()
            piece.data = thing.data.copy()
            bpy.context.scene.collection.objects.link(piece)
            for target, keep in ((thing, False), (piece, True)):
                shape = bmesh.new()
                shape.from_mesh(target.data)
                doomed = [f for f in shape.faces if (sum(waving[v.index] for v in f.verts) / len(f.verts) > 0.5) != keep]
                bmesh.ops.delete(shape, geom=doomed, context="FACES")
                shape.to_mesh(target.data)
                shape.free()
            if len(piece.data.polygons):
                arm.append(piece)
            else:
                bpy.data.objects.remove(piece)
        if len(thing.data.polygons):
            body.append(thing)
        else:
            bpy.data.objects.remove(thing)
    total = sum(triangles(o) for o in body)
    for thing in body:
        decimate(thing, max(60, int(triangles(thing) ** 0.5 * 2.2e4 / total ** 0.5 * 3)))
    centre, size = frame(body + arm)
    whole = join(body, "cuerpo")
    flatten(whole, SANTA_BUDGET["cuerpo"])
    hand = join(arm, "brazo")
    flatten(hand, SANTA_BUDGET["brazo"])
    normalise([whole, hand], centre, size)
    pivot = (elbow - centre) / size
    for vertex in hand.data.vertices:
        vertex.co -= pivot
    hand.location = pivot
    export([whole, hand], "papa-noel")
    print("[navidad] mano que saluda:", side, "· codo normalizado", tuple(round(v, 3) for v in pivot))


for name in wanted:
    {"arbol": tree, "trineo": sled, "papa-noel": santa}[name]()
