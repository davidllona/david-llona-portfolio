import bpy, os, sys
import numpy as np
from mathutils import Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SOURCE = os.path.join(ROOT, "assets-externos", "modelos")
OUT = os.path.join(ROOT, "public", "models", "living", "buildings")
MODELS = {
    "casa-campo": ("small-country-house-with-green-roof-and-fireplace/cottage house.blend", 5200),
    "casa-bosque": ("small-house-with-blue-roof/forest house.blend", 5200),
    "casa-roja": ("small-house-with-red-roof-and-chimney/red house.blend", 5200),
    "casa-balcones": ("compact-residence-with-dual-contemporary-balconies/red and blue house.blend", 5200),
    "casa-te": ("island-cabin-with-outdoor-seating/japanese house.blend", 5200),
    "casa-rosa": ("elegant-cabin-with-red-roof/pink house.blend", 5200),
    "casa-naranja": ("miniature-residence-with-red-and-brown-roof/orange house.blend", 5200),
    "casa-arbol": ("cartoon-treehouse-with-ladder-access/Treehouse.glb", 7000),
    "observatorio": ("small-observatory-with-telescope-dome/OBSERVATORY.glb", 6000),
    "trofeo": ("world-cup-trophy-football/World Cup Trophy.glb", 4500),
    "torii": ("torii-gate/Torii Gate.blend", 1200),
    "farol-japones": ("japan-lamp/Lamp.glb", 900),
    "koi": ("orange-and-white-koi/[BLEND] koi_fish/koi_fish.blend", 420),
}
DIORAMAS = {"casa-campo", "casa-bosque", "casa-roja", "casa-balcones", "casa-te", "casa-rosa", "casa-naranja"}
GROUNDED = DIORAMAS | {"casa-arbol"}
ROUND = {"trofeo", "farol-japones", "koi"}
FACING_PAINT = {("torii", "Roof"): ((0.3, 0.065, 0.05), (0.83, 0.17, 0.07))}
TREES = ("daun", "kayu pohon")
GLASS = (1.0, 0.82, 0.5)
REPAINT = {("torii", "Red"): (0.74, 0.1, 0.06), ("torii", "Red Key"): (0.55, 0.06, 0.04), ("torii", "White"): (0.9, 0.88, 0.82), ("farol-japones", "Material.004"): GLASS, ("farol-japones", "Material.001"): (0.74, 0.1, 0.06), ("farol-japones", "Material.005"): (0.6, 0.08, 0.05), ("casa-te", "Material.052"): GLASS, ("koi", "koi_material"): (1, 1, 1), ("koi", "koi_eye_material"): (0.05, 0.05, 0.06), ("trofeo", "body"): (0.92, 0.62, 0.12), ("trofeo", "Material.009"): (0.04, 0.3, 0.14), ("observatorio", "kaca.005"): GLASS, ("observatorio", "Material.003"): (0.93, 0.92, 0.88)}
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
look = "mirar" in args
wanted = [a for a in args if a in MODELS] or list(MODELS)


def load(path):
    if path.endswith(".blend"):
        bpy.ops.wm.open_mainfile(filepath=path)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.hide_render and o.visible_get()]


def triangles(mesh):
    return sum(len(p.vertices) - 2 for p in mesh.polygons)


def image_colour(image, cache={}):
    if image.name not in cache:
        try:
            w, h = image.size
            if w * h == 0:
                raise ValueError
            pixels = np.array(image.pixels[:], dtype=np.float32).reshape(-1, image.channels)
            cache[image.name] = tuple(float(v) for v in pixels[:: max(1, len(pixels) // 20000), :3].mean(axis=0))
        except Exception:
            cache[image.name] = None
    return cache[image.name]


def material_colour(material):
    if material is None:
        return (0.6, 0.6, 0.6), "sin material"
    if (current, material.name) in REPAINT:
        return REPAINT[(current, material.name)], "a mano"
    if material.use_nodes and material.node_tree:
        for node in material.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                socket = node.inputs.get("Base Color")
                if socket.is_linked:
                    source = socket.links[0].from_node
                    if source.type == "TEX_IMAGE" and source.image:
                        return image_colour(source.image), f"textura {source.image.name} {tuple(source.image.size)}"
                    return tuple(socket.default_value[:3]), f"nodo {source.type}"
                return tuple(socket.default_value[:3]), "color"
    return (GLASS if current in DIORAMAS else tuple(material.diffuse_color[:3])), "color de vista"


current = None
for name in wanted:
    current = name
    file, budget = MODELS[name]
    things = load(os.path.join(SOURCE, file))
    if name in GROUNDED:
        box = lambda o: [o.matrix_world @ Vector(c) for c in o.bound_box]
        every = [p for o in things for p in box(o)]
        span = [max(p[k] for p in every) - min(p[k] for p in every) for k in range(3)]
        kept = []
        for o in things:
            b = box(o)
            size = [max(p[k] for p in b) - min(p[k] for p in b) for k in range(3)]
            base = size[0] > span[0] * 0.8 and size[1] > span[1] * 0.8 and size[2] < span[2] * 0.3
            names = [slot.material.name for slot in o.material_slots if slot.material]
            tree = name in DIORAMAS and len(names) > 0 and all(one.startswith(TREES) for one in names)
            if not (base or tree):
                kept.append(o)
        print(f"[edificio] {name}: quitadas {len(things) - len(kept)} piezas de peana y árboles de {len(things)}")
        things = kept
    if look:
        total = sum(triangles(o.data) for o in things)
        low = [min((o.matrix_world @ Vector(c))[k] for o in things for c in o.bound_box) for k in range(3)]
        high = [max((o.matrix_world @ Vector(c))[k] for o in things for c in o.bound_box) for k in range(3)]
        used = {}
        for o in things:
            for slot in o.material_slots:
                if slot.material:
                    used[slot.material.name] = material_colour(slot.material)
        print(f"== {name}: {len(things)} mallas, {total} triángulos, medidas {[round(h - l, 2) for l, h in zip(low, high)]} (x, y, alto), de {[round(v, 2) for v in low]} a {[round(v, 2) for v in high]}")
        for key, (colour, kind) in sorted(used.items())[:40]:
            print(f"     {key}: {kind} {None if colour is None else tuple(round(c, 2) for c in colour)}")
        print(f"     … {len(used)} materiales; imágenes: {[(i.name, tuple(i.size)) for i in bpy.data.images][:8]}")
        continue

    for thing in things:
        if thing.data.users > 1:
            thing.data = thing.data.copy()
        bpy.context.view_layer.objects.active = thing
        for modifier in list(thing.modifiers):
            if modifier.type in ("SUBSURF", "MULTIRES"):
                thing.modifiers.remove(modifier)
                continue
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
    before = triangles(whole.data)
    if before > budget and name in ROUND:
        import bmesh
        soup = bmesh.new()
        soup.from_mesh(whole.data)
        merged = len(soup.verts)
        bmesh.ops.remove_doubles(soup, verts=soup.verts, dist=0.002)
        print(f"[edificio] {name}: soldados {merged - len(soup.verts)} vértices de {merged}")
        soup.to_mesh(whole.data)
        soup.free()
        modifier = whole.modifiers.new("reducir", "DECIMATE")
        modifier.ratio = budget / before
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    elif before > budget:
        flat = whole.modifiers.new("aplanar", "DECIMATE")
        flat.decimate_type = "DISSOLVE"
        flat.angle_limit = 0.035
        flat.delimit = {"MATERIAL"}
        bpy.ops.object.modifier_apply(modifier=flat.name)
        tri = whole.modifiers.new("triangular", "TRIANGULATE")
        bpy.ops.object.modifier_apply(modifier=tri.name)
        middle = triangles(whole.data)
        if middle > budget:
            modifier = whole.modifiers.new("reducir", "DECIMATE")
            modifier.ratio = budget / middle
            bpy.ops.object.modifier_apply(modifier=modifier.name)
    mesh = whole.data
    for attribute in list(mesh.color_attributes):
        mesh.color_attributes.remove(attribute)
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    tones = [material_colour(slot.material)[0] or (0.6, 0.6, 0.6) for slot in whole.material_slots] or [(0.6, 0.6, 0.6)]
    facing = [FACING_PAINT.get((name, slot.material.name if slot.material else "")) for slot in whole.material_slots] or [None]
    for polygon in mesh.polygons:
        tone = tones[min(polygon.material_index, len(tones) - 1)]
        split = facing[min(polygon.material_index, len(facing) - 1)]
        if split:
            tone = split[0 if polygon.normal.z > 0.35 else 1]
        for loop in polygon.loop_indices:
            layer.data[loop].color = (*tone, 1)
    mesh.materials.clear()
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
    print(f"[edificio] {name}: {before} → {triangles(whole.data)} triángulos · medidas con el lado mayor = 1: ancho {size[0]:.2f}, fondo {size[1]:.2f}, alto {size[2]:.2f} · lado original {side:.2f} · {os.path.getsize(path) / 1024:.0f} kB")
