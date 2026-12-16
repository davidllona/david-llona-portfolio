import bpy, bmesh, os
from mathutils import Matrix, Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SOURCE = os.path.join(ROOT, "assets-externos", "modelos", "red-racecar-with-white-stripes", "Racing Car.glb")
OUT = os.path.join(ROOT, "public", "models", "cosmic", "deportivo.glb")
BODY_BUDGET = 11500
WHEEL_BUDGET = 640
# El negro puro del original se queda sin luz en el juego; el cristal, sin color, sale como hueco
LIFT = {"black": (0.018, 0.018, 0.022), "glass": (0.05, 0.075, 0.11)}
# Izquierda y derecha del conductor, con el coche mirando a -y (sale a +z en el juego)
SIDES = {"i": 1, "d": -1}


def colour_of(material):
    if material is None:
        return (0.5, 0.5, 0.5)
    key = material.name.lower()
    if key in LIFT:
        return LIFT[key]
    for node in material.node_tree.nodes if material.node_tree else []:
        if node.type == "BSDF_PRINCIPLED":
            return tuple(node.inputs["Base Color"].default_value[:3])
    return tuple(material.diffuse_color[:3])


def bounds(thing):
    points = [thing.matrix_world @ v.co for v in thing.data.vertices]
    return Vector([min(p[k] for p in points) for k in range(3)]), Vector([max(p[k] for p in points) for k in range(3)])


def flatten(thing):
    thing.data = thing.data.copy()
    thing.data.transform(thing.matrix_world)
    thing.parent = None
    thing.matrix_world = Matrix.Identity(4)


def paint(thing):
    mesh = thing.data
    tones = [colour_of(slot.material) for slot in thing.material_slots] or [(0.5, 0.5, 0.5)]
    for attribute in list(mesh.color_attributes):
        mesh.color_attributes.remove(attribute)
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    for polygon in mesh.polygons:
        tone = tones[min(polygon.material_index, len(tones) - 1)]
        for loop in polygon.loop_indices:
            layer.data[loop].color = (*tone, 1)
    mesh.materials.clear()


def triangles(thing):
    return sum(len(p.vertices) - 2 for p in thing.data.polygons)


def area(thing):
    return sum(p.area for p in thing.data.polygons)


# Una pasada de Decimate se queda corta en mallas abiertas: se repite hasta entrar en el presupuesto
def reduce(thing, target):
    soup = bmesh.new()
    soup.from_mesh(thing.data)
    bmesh.ops.remove_doubles(soup, verts=soup.verts, dist=0.0005)
    bmesh.ops.triangulate(soup, faces=soup.faces)
    soup.to_mesh(thing.data)
    soup.free()
    bpy.context.view_layer.objects.active = thing
    for _ in range(4):
        if triangles(thing) <= target:
            return
        modifier = thing.modifiers.new("reducir", "DECIMATE")
        modifier.ratio = max(0.002, target / triangles(thing) * 0.97)
        bpy.ops.object.modifier_apply(modifier=modifier.name)


# Como en cosmic.py: el presupuesto se reparte por superficie, y lo pequeño y sencillo queda entero
def share(things, budget):
    left, waiting = budget, list(things)
    while waiting:
        total = sum(area(t) for t in waiting) or 1
        whole = [t for t in waiting if left * area(t) / total >= triangles(t)]
        if not whole:
            for t in waiting:
                reduce(t, max(16, left * area(t) / total))
            return
        for t in whole:
            left -= triangles(t)
            waiting.remove(t)


def join(things, name):
    bpy.ops.object.select_all(action="DESELECT")
    for thing in things:
        thing.select_set(True)
    bpy.context.view_layer.objects.active = things[0]
    if len(things) > 1:
        bpy.ops.object.join()
    whole = bpy.context.view_layer.objects.active
    whole.name = name
    return whole


def half(parts, side, name):
    copies = []
    for part in parts:
        copy = part.copy()
        copy.data = part.data.copy()
        bpy.context.collection.objects.link(copy)
        soup = bmesh.new()
        soup.from_mesh(copy.data)
        bmesh.ops.delete(soup, geom=[v for v in soup.verts if v.co.x * side < 0], context="VERTS")
        soup.to_mesh(copy.data)
        soup.free()
        copies.append(copy)
    wheel = join(copies, name)
    reduce(wheel, WHEEL_BUDGET)
    low, high = bounds(wheel)
    centre = (low + high) / 2
    wheel.data.transform(Matrix.Translation(-centre))
    wheel.location = centre
    return wheel


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SOURCE)
things = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for thing in things:
    flatten(thing)
    paint(thing)
# Fuera el suelo de la escena y dos tiras de luz que se estiran 355 m por un error del original
things = [t for t in things if max(bounds(t)[1] - bounds(t)[0]) < 5 and t.name != "Plane.001"]
spans = {t.name: bounds(t) for t in things}
is_wheel = lambda t: (spans[t.name][1] - spans[t.name][0]).x > 0.8 and (spans[t.name][1] - spans[t.name][0]).y < 0.3 and abs((spans[t.name][0] + spans[t.name][1]).z / 2 - 0.122) < 0.02
wheels = [t for t in things if is_wheel(t)]
body = [t for t in things if not is_wheel(t)]
before = sum(triangles(t) for t in things)
share(body, BODY_BUDGET)
shell = join(body, "carroceria")
made = [shell]
for axle, sign in (("d", -1), ("t", 1)):
    parts = [w for w in wheels if (spans[w.name][0] + spans[w.name][1]).y * sign > 0]
    for side, x in SIDES.items():
        made.append(half(parts, x, f"rueda-{axle}{side}"))
for w in wheels:
    bpy.data.objects.remove(w)
bpy.context.view_layer.update()
floor = min(bounds(t)[0].z for t in made if t.name.startswith("rueda"))
shell.data.transform(Matrix.Translation((0, 0, -floor)))
for wheel in made[1:]:
    wheel.location.z -= floor
bpy.ops.object.select_all(action="DESELECT")
for thing in made:
    thing.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_animations=False, export_materials="NONE", export_normals=False, export_texcoords=False, export_vertex_color="ACTIVE", export_active_vertex_color_when_no_material=True)
bpy.context.view_layer.update()
after = sum(triangles(t) for t in made)
print(f"[deportivo] {before} → {after} triángulos ({triangles(shell)} carrocería, ruedas {[triangles(t) for t in made[1:]]}) · {os.path.getsize(OUT) / 1024:.0f} kB")
for thing in made:
    low, high = bounds(thing)
    print(f"   {thing.name}: pivote {tuple(round(v, 3) for v in thing.location)} · medidas {tuple(round(v, 3) for v in high - low)}")
