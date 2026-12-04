import bpy, os, sys
import numpy as np
from mathutils import Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SOURCE = os.path.join(ROOT, "assets-externos", "mundo2")
OUT = os.path.join(ROOT, "public", "models", "twisted")
MODELS = {
    "torre": ("big-ben-landmark-clock-tower/1.gltf", 7600),
    "casa-tronco": ("stylized-treehouse-cottage/[FBX] House FBX/House FBX.FBX", 5300),
    "casita": ("whimsical-toon-cottage-with-stone-roof/[BLEND] cartoon_house_v2/cartoon_house_v2.blend", 5000),
    "helecho": ("stylized-fern-plant/[BLEND] carton_fern/carton_fern.blend", 1400),
}
TEXTURES = {"casita": "whimsical-toon-cottage-with-stone-roof/[FBX] cartoon_house_v2/cartoon_house_v2_Base_Color.jpg"}
DROP = {"torre": ("plane.004", "cube.009", "circle.001", "circle.002"), "casa-tronco": ("house_base",), "casita": ("_ground",)}
GLASS = (1.0, 0.82, 0.5)
REPAINT = {
    ("torre", "1. Orange"): (0.42, 0.36, 0.62),
    ("torre", "2. Brown"): (0.16, 0.13, 0.28),
    ("torre", "3. Light Brown"): (0.3, 0.25, 0.47),
    ("torre", "4. Yellow"): (0.72, 0.5, 0.24),
    ("torre", "5. Black"): (0.05, 0.045, 0.08),
    ("torre", "6. White"): GLASS,
    ("casita", "cartoon_house_v2_emmisive"): GLASS,
    ("helecho", "cartoon_fern_leaves"): (0.62, 0.66, 0.62),
    ("helecho", "cartoon_fern_stem"): (0.34, 0.36, 0.33),
}
def paint_casita(polygon, material, top):
    if material == "cartoon_house_v2_emmisive":
        return GLASS
    if material in ("puerta", "marco"):
        return (0.07, 0.034, 0.05)
    z = polygon.center.z / top
    if (polygon.normal.z > 0.3 and z > 0.45) or z > 0.66:
        return (0.13, 0.09, 0.27) if (polygon.index % 7) else (0.09, 0.06, 0.2)
    if z < 0.07:
        return (0.24, 0.21, 0.28)
    return (0.56, 0.5, 0.41)
PAINTERS = {"casita": paint_casita}
RETAG = {("casita", "_door"): "puerta", ("casita", "_windows"): "marco"}
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
look = "mirar" in args
wanted = [a for a in args if a in MODELS] or list(MODELS)


def load(path):
    lower = path.lower()
    if lower.endswith(".blend"):
        bpy.ops.wm.open_mainfile(filepath=path)
        return [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.hide_render and o.visible_get()]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if lower.endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=path)
    elif lower.endswith(".obj"):
        bpy.ops.wm.obj_import(filepath=path)
    else:
        bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.hide_render]


def triangles(mesh):
    return sum(len(p.vertices) - 2 for p in mesh.polygons)


pixels_of = {}


def image_pixels(image):
    if image.name not in pixels_of:
        try:
            w, h = image.size
            if w * h == 0:
                raise ValueError
            if max(w, h) > 256:
                image.scale(256, 256)
                w, h = image.size
            data = np.array(image.pixels[:], dtype=np.float32).reshape(h, w, image.channels)[:, :, :3]
            pixels_of[image.name] = data
        except Exception:
            pixels_of[image.name] = None
    return pixels_of[image.name]


def material_source(material):
    if material is None:
        return ("color", (0.6, 0.6, 0.6))
    if (current, material.name) in REPAINT:
        return ("color", REPAINT[(current, material.name)])
    if material.use_nodes and material.node_tree:
        for node in material.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                socket = node.inputs.get("Base Color")
                if socket.is_linked:
                    source = socket.links[0].from_node
                    if source.type == "TEX_IMAGE" and source.image and image_pixels(source.image) is not None:
                        return ("textura", source.image)
                if current in TEXTURES:
                    image = bpy.data.images.load(os.path.join(SOURCE, TEXTURES[current]), check_existing=True)
                    if image_pixels(image) is not None:
                        return ("textura", image)
                return ("color", tuple(socket.default_value[:3]))
    return ("color", tuple(material.diffuse_color[:3]))


current = None
for name in wanted:
    current = name
    pixels_of.clear()
    file, budget = MODELS[name]
    things = load(os.path.join(SOURCE, file))
    dropped = DROP.get(name, ())
    things = [o for o in things if not any(key in o.name.lower() or any(slot.material and key in slot.material.name.lower() for slot in o.material_slots) for key in dropped)]
    if look:
        total = sum(triangles(o.data) for o in things)
        low = [min((o.matrix_world @ Vector(c))[k] for o in things for c in o.bound_box) for k in range(3)]
        high = [max((o.matrix_world @ Vector(c))[k] for o in things for c in o.bound_box) for k in range(3)]
        print(f"== {name}: {len(things)} mallas, {total} triángulos, medidas {[round(h - l, 2) for l, h in zip(low, high)]} (x, y, alto)")
        for o in things[:60]:
            b = [o.matrix_world @ Vector(c) for c in o.bound_box]
            size = [round(max(p[k] for p in b) - min(p[k] for p in b), 2) for k in range(3)]
            mats = [(slot.material.name, material_source(slot.material)[0], (tuple(round(c, 2) for c in material_source(slot.material)[1]) if material_source(slot.material)[0] == "color" else material_source(slot.material)[1].name)) for slot in o.material_slots if slot.material]
            print(f"     {o.name}: {triangles(o.data)} tri, {size}, z de {round(min(p[2] for p in b), 2)} · {mats[:4]}")
        print(f"     imágenes: {[(i.name, tuple(i.size)) for i in bpy.data.images][:8]}")
        continue

    for thing in things:
        for (model, piece), tag in RETAG.items():
            if model == name and piece in thing.name.lower():
                own = bpy.data.materials.get(tag) or bpy.data.materials.new(tag)
                thing.data = thing.data.copy()
                slots = [slot.material.name if slot.material else "" for slot in thing.material_slots]
                thing.data.materials.append(own)
                index = len(thing.data.materials) - 1
                for polygon in thing.data.polygons:
                    if "emmisive" not in slots[min(polygon.material_index, len(slots) - 1)]:
                        polygon.material_index = index
        if thing.data.users > 1:
            thing.data = thing.data.copy()
        bpy.context.view_layer.objects.active = thing
        for modifier in list(thing.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=modifier.name)
            except RuntimeError:
                thing.modifiers.remove(modifier)
    bpy.ops.object.select_all(action="DESELECT")
    for thing in things:
        thing.select_set(True)
    bpy.context.view_layer.objects.active = things[0]
    if len(things) > 1:
        bpy.ops.object.join()
    whole = bpy.context.view_layer.objects.active
    whole.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    mesh = whole.data
    before = triangles(mesh)

    sources = [material_source(slot.material) for slot in whole.material_slots] or [("color", (0.6, 0.6, 0.6))]
    uv = mesh.uv_layers.active
    for attribute in list(mesh.color_attributes):
        mesh.color_attributes.remove(attribute)
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    painter = PAINTERS.get(name)
    top = max(v.co.z for v in mesh.vertices) or 1
    names = [slot.material.name if slot.material else "" for slot in whole.material_slots] or [""]
    for polygon in mesh.polygons:
        kind, value = sources[min(polygon.material_index, len(sources) - 1)]
        if painter:
            tone = painter(polygon, names[min(polygon.material_index, len(names) - 1)], top)
        elif kind == "textura" and uv:
            data = image_pixels(value)
            u = sum(uv.data[i].uv[0] for i in polygon.loop_indices) / polygon.loop_total
            v = sum(uv.data[i].uv[1] for i in polygon.loop_indices) / polygon.loop_total
            h, w = data.shape[:2]
            tone = tuple(float(c) for c in data[int((v % 1) * (h - 1)), int((u % 1) * (w - 1))])
        else:
            tone = value if kind == "color" else (0.6, 0.6, 0.6)
        for loop in polygon.loop_indices:
            layer.data[loop].color = (*tone, 1)
    mesh.materials.clear()

    if before > budget:
        import bmesh
        soup = bmesh.new()
        soup.from_mesh(mesh)
        bmesh.ops.remove_doubles(soup, verts=soup.verts, dist=0.0005)
        soup.to_mesh(mesh)
        soup.free()
        tri = whole.modifiers.new("triangular", "TRIANGULATE")
        bpy.ops.object.modifier_apply(modifier=tri.name)
        middle = triangles(mesh)
        modifier = whole.modifiers.new("reducir", "DECIMATE")
        modifier.ratio = budget / middle
        bpy.ops.object.modifier_apply(modifier=modifier.name)

    points = np.array([v.co[:] for v in whole.data.vertices])
    low, high = points.min(axis=0), points.max(axis=0)
    side = max(high[0] - low[0], high[1] - low[1])
    centre = Vector(((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2]))
    for vertex in whole.data.vertices:
        vertex.co = (vertex.co - centre) / side
    size = (high - low) / side
    bpy.ops.object.select_all(action="DESELECT")
    whole.select_set(True)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".glb")
    options = dict(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_animations=False, export_materials="NONE", export_normals=False, export_texcoords=False)
    for extra in (dict(export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True), dict(export_vertex_color="ACTIVE"), dict(export_colors=True), {}):
        try:
            bpy.ops.export_scene.gltf(**options, **extra)
            break
        except TypeError:
            continue
    print(f"[mundo 2] {name}: {before} → {triangles(whole.data)} triángulos · medidas con el lado mayor = 1: ancho {size[0]:.2f}, fondo {size[1]:.2f}, alto {size[2]:.2f} · lado original {side:.2f} · {os.path.getsize(path) / 1024:.0f} kB")
