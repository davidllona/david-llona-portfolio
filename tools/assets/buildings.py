import bpy, math, os, sys
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SOURCE = os.path.join(ROOT, "assets-externos", "modelos")
MODELS = {
    "casa-campo": ("small-country-house-with-green-roof-and-fireplace/cottage house.blend", 5200),
    "casa-bosque": ("small-house-with-blue-roof/forest house.blend", 5200),
    "casa-roja": ("small-house-with-red-roof-and-chimney/red house.blend", 5200),
    "casa-balcones": ("compact-residence-with-dual-contemporary-balconies/red and blue house.blend", 5200),
    "casa-te": ("island-cabin-with-outdoor-seating/japanese house.blend", 5200),
    "casa-rosa": ("elegant-cabin-with-red-roof/pink house.blend", 5200),
    "casa-naranja": ("miniature-residence-with-red-and-brown-roof/orange house.blend", 5200),
    "pozo": ("cartoon-village-water-well-structure/9. Well.blend", 4800),
    "faro": ("stylized-cartoon-lighthouse-on-sandy-isle/6.blend", 7800, "sea"),
    "velero": ("cartoon-toy-boat-with-rafts/18. Boat.blend", 4800, "sea"),
    "estrella": ("pink-and-orange-starfish-pair/9. Starfish.blend", 900, "sea"),
    "concha": ("cartoon-shells-duo/13. Sea Shell.blend", 900, "sea"),
    "cofre": ("antique-jewel-small-opulent-chest-with-gold-coins/chest 4.blend", 3800, "sea"),
    "casa-arbol": ("cartoon-treehouse-with-ladder-access/Treehouse.glb", 7000),
    "observatorio": ("small-observatory-with-telescope-dome/OBSERVATORY.glb", 6000),
    "trofeo": ("world-cup-trophy-football/World Cup Trophy.glb", 4500),
    "torii": ("torii-gate/Torii Gate.blend", 1200),
    "farol-japones": ("japan-lamp/Lamp.glb", 900),
    "koi": ("orange-and-white-koi/[BLEND] koi_fish/koi_fish.blend", 420),
}
DIORAMAS = {"casa-campo", "casa-bosque", "casa-roja", "casa-balcones", "casa-te", "casa-rosa", "casa-naranja"}
GROUNDED = DIORAMAS | {"casa-arbol", "pozo", "estrella", "concha"}
ROUND = {"trofeo", "farol-japones", "koi"}
# Modelos redondeados a base de biseles y subdivisión: el bisel se deja en un segmento para que quede facetado
FACETED = {"casa-rosa", "casa-naranja", "pozo", "faro", "velero", "estrella", "concha", "cofre"}
# Las estrellas y las conchas se reparten sueltas; la tapa del cofre se abre, así que va aparte con el mismo encuadre
SPLIT = {"estrella": "roots", "concha": "roots", "cofre": "lid"}
# Vienen girados o inclinados desde su raíz, como en un expositor: se deshace el giro de esa pieza para que queden rectos
UPRIGHT = {"pozo": ("Empty.004",), "cofre": ("Cube.187",), "estrella": ("roots",), "concha": ("roots",), "faro": ("Cylinder.003", "Cylinder.001", "Cylinder.002", "Circle")}
# La manivela del pozo descentra la caja: el pivote va en el centro del aro de piedra
PIVOT = {"pozo": "Cube.046"}
FACING_PAINT = {("torii", "Roof"): ((0.3, 0.065, 0.05), (0.83, 0.17, 0.07))}
TREES = ("daun", "kayu pohon")
GLASS = (1.0, 0.82, 0.5)
GOLD = (0.95, 0.62, 0.1)
# Cientos de monedas sueltas no aguantan la reducción: se cambian por un montón facetado
HEAPS = {"cofre": ("Circle.040", "Circle.035")}
REPAINT = {("cofre", "Material.097"): (0.3, 0.19, 0.08), ("cofre", "papan.029"): (0.24, 0.09, 0.03), ("cofre", "STAR.010"): GOLD, ("cofre", "STAR.011"): GOLD, ("torii", "Red"): (0.74, 0.1, 0.06), ("torii", "Red Key"): (0.55, 0.06, 0.04), ("torii", "White"): (0.9, 0.88, 0.82), ("farol-japones", "Material.004"): GLASS, ("farol-japones", "Material.001"): (0.74, 0.1, 0.06), ("farol-japones", "Material.005"): (0.6, 0.08, 0.05), ("casa-te", "Material.052"): GLASS, ("koi", "koi_material"): (1, 1, 1), ("koi", "koi_eye_material"): (0.05, 0.05, 0.06), ("trofeo", "body"): (0.92, 0.62, 0.12), ("trofeo", "Material.009"): (0.04, 0.3, 0.14), ("observatorio", "kaca.005"): GLASS, ("observatorio", "Material.003"): (0.93, 0.92, 0.88)}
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


def join(objects, label):
    bpy.ops.object.select_all(action="DESELECT")
    for thing in objects:
        thing.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    # Si el padre es un vacío escalado, sin esto los vértices quedarían en su espacio y no en el del mundo
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(objects) > 1:
        bpy.ops.object.join()
    whole = bpy.context.view_layer.objects.active
    whole.name = label
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return whole


def root(thing, among):
    while thing.parent in among:
        thing = thing.parent
    return thing


def split(things, mode):
    if mode == "roots":
        groups = {}
        for thing in things:
            groups.setdefault(thing.get("root") or root(thing, things).name, []).append(thing)
        return {f"-{i + 1}": group for i, group in enumerate(sorted(groups.values(), key=lambda g: g[0].name))}
    if mode == "lid":
        # Las monedas cuelgan de la caja pero tienen su origen abajo: se reparte por el origen, no por la caja
        middle = sum(o.matrix_world.translation.z for o in things) / len(things)
        return {"": [o for o in things if o.matrix_world.translation.z <= middle], "-tapa": [o for o in things if o.matrix_world.translation.z > middle]}
    return {"": things}


def simplify_tile(mesh):
    # Las tejas se repiten cientos de veces con ARRAY: se simplifica la pieza antes de repetirla, no el tejado entero
    import bmesh
    tile = bmesh.new()
    tile.from_mesh(mesh)
    bmesh.ops.dissolve_limit(tile, angle_limit=math.radians(15), verts=tile.verts, edges=tile.edges)
    tile.to_mesh(mesh)
    tile.free()


def heap(coins):
    import bmesh
    points = np.array([(coin.matrix_world @ v.co)[:] for coin in coins for v in coin.data.vertices])
    centre = points[:, :2].mean(axis=0)
    inside = points[np.abs(points[:, :2] - centre).max(axis=1) < 0.55]
    top = inside[inside[:, 2] > np.percentile(inside[:, 2], 35)]
    mound = bmesh.new()
    for point in top[:: max(1, len(top) // 3000)]:
        mound.verts.new(point)
    bmesh.ops.convex_hull(mound, input=mound.verts)
    mesh = bpy.data.meshes.new("monedas")
    mound.to_mesh(mesh)
    mound.free()
    mesh.materials.append(coins[0].material_slots[0].material)
    thing = bpy.data.objects.new("monedas", mesh)
    bpy.context.scene.collection.objects.link(thing)
    for coin in coins:
        bpy.data.objects.remove(coin)
    return thing


def upright(things, how, *only):
    groups = {}
    for thing in things:
        if only and thing.name not in (how, *only):
            continue
        reference = root(thing, things) if how == "roots" else bpy.data.objects[how]
        groups.setdefault(reference.name, (reference, []))[1].append(thing)
    placed = []
    for reference, group in groups.values():
        turn = reference.matrix_world.to_quaternion().inverted().to_matrix().to_4x4()
        at = Matrix.Translation(reference.matrix_world.translation)
        undo = at @ turn @ at.inverted()
        placed += [(thing, undo @ thing.matrix_world, root(thing, things).name) for thing in group]
    for thing, matrix, top in placed:
        thing["root"] = top
        thing.parent = None
        thing.matrix_world = matrix
    bpy.context.view_layer.update()


def bounds(objects):
    points = np.array([(o.matrix_world @ Vector(c))[:] for o in objects for c in o.bound_box])
    low, high = points.min(axis=0), points.max(axis=0)
    side = max(high[0] - low[0], high[1] - low[1])
    return Vector(((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2])), side


def reduce(whole, budget):
    before = triangles(whole.data)
    if before > budget and current in ROUND:
        import bmesh
        soup = bmesh.new()
        soup.from_mesh(whole.data)
        merged = len(soup.verts)
        bmesh.ops.remove_doubles(soup, verts=soup.verts, dist=0.002)
        print(f"[edificio] {current}: soldados {merged - len(soup.verts)} vértices de {merged}")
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
    return before


def export(objects, label, budget, folder, frame):
    whole = join(objects, label)
    before = reduce(whole, budget)
    mesh = whole.data
    for attribute in list(mesh.color_attributes):
        mesh.color_attributes.remove(attribute)
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    tones = [material_colour(slot.material)[0] or (0.6, 0.6, 0.6) for slot in whole.material_slots] or [(0.6, 0.6, 0.6)]
    facing = [FACING_PAINT.get((current, slot.material.name if slot.material else "")) for slot in whole.material_slots] or [None]
    for polygon in mesh.polygons:
        tone = tones[min(polygon.material_index, len(tones) - 1)]
        split_tone = facing[min(polygon.material_index, len(facing) - 1)]
        if split_tone:
            tone = split_tone[0 if polygon.normal.z > 0.35 else 1]
        for loop in polygon.loop_indices:
            layer.data[loop].color = (*tone, 1)
    mesh.materials.clear()
    centre, side = frame or bounds([whole])
    for vertex in whole.data.vertices:
        vertex.co = (vertex.co - centre) / side
    points = np.array([v.co[:] for v in whole.data.vertices])
    size = points.max(axis=0) - points.min(axis=0)
    bpy.ops.object.select_all(action="DESELECT")
    whole.select_set(True)
    out = os.path.join(ROOT, "public", "models", "living", folder)
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, label + ".glb")
    options = dict(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_animations=False, export_materials="NONE", export_normals=False, export_texcoords=False)
    for extra in (dict(export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True), dict(export_vertex_color="ACTIVE"), dict(export_colors=True), {}):
        try:
            bpy.ops.export_scene.gltf(**options, **extra)
            break
        except TypeError:
            continue
    print(f"[edificio] {label}: {before} → {triangles(whole.data)} triángulos · medidas con el lado mayor = 1: ancho {size[0]:.2f}, fondo {size[1]:.2f}, alto {size[2]:.2f} · lado original {side:.2f} · {os.path.getsize(path) / 1024:.0f} kB")


for name in wanted:
    current = name
    file, budget, folder = (*MODELS[name], "buildings")[:3]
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
        tiled = name in FACETED and any(m.type == "ARRAY" for m in thing.modifiers)
        if tiled:
            simplify_tile(thing.data)
        for modifier in list(thing.modifiers):
            if modifier.type in ("SUBSURF", "MULTIRES") or (tiled and modifier.type == "BEVEL"):
                thing.modifiers.remove(modifier)
                continue
            if modifier.type == "BEVEL" and name in FACETED:
                modifier.segments = 1
            try:
                bpy.ops.object.modifier_apply(modifier=modifier.name)
            except RuntimeError:
                thing.modifiers.remove(modifier)
    if name in FACETED:
        things = [o for o in things if len(o.data.polygons)]
    if name in UPRIGHT:
        upright(things, *UPRIGHT[name])
    if name in HEAPS:
        coins = [o for o in things if o.name in HEAPS[name]]
        things = [o for o in things if o.name not in HEAPS[name]] + [heap(coins)]
    bpy.context.view_layer.update()
    parts = split(things, SPLIT.get(name))
    frame = None if SPLIT.get(name) == "roots" else bounds([o for group in parts.values() for o in group])
    if name in PIVOT:
        centre = bounds([bpy.data.objects[PIVOT[name]]])[0]
        frame = (Vector((centre.x, centre.y, frame[0].z)), frame[1])
    for suffix, group in parts.items():
        export(group, name + suffix, budget if SPLIT.get(name) != "lid" else (budget * 3 // 4 if suffix == "" else budget // 4), folder, frame)
