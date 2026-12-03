import bpy
import sys
import os

REQUIRED_PARTS = {
    "body_paint",
    "wheel_fl",
    "wheel_fr",
    "wheel_rl",
    "wheel_rr",
    "diffuser",
    "exhaust",
}
MAX_TRIS = 150_000
MAX_TEX_SIZE = 2048


def get_output_path() -> str:
    argv = sys.argv
    if "--" in argv:
        args = argv[argv.index("--") + 1 :]
        if "--out" in args:
            return args[args.index("--out") + 1]
    return bpy.path.abspath("//export_optimized.glb")


def cleanup_scene():
    for obj in list(bpy.data.objects):
        if obj.type in {"CAMERA", "LIGHT"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)


def check_required_parts():
    mesh_names = {obj.name for obj in bpy.data.objects if obj.type == "MESH"}
    missing = [
        req for req in REQUIRED_PARTS
        if not any(name == req or name.startswith(f"{req}_") for name in mesh_names)
    ]
    if missing:
        raise RuntimeError(f"Pièces manquantes : {sorted(missing)}")


def apply_modifiers_and_transforms():
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        for mod in list(obj.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception as e:
                print(f"[WARN] {mod.name} ignoré sur {obj.name}: {e}")
        obj.select_set(False)


def count_tris() -> int:
    total = 0
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            eval_obj = obj.evaluated_get(depsgraph)
            mesh = eval_obj.to_mesh()
            mesh.calc_loop_triangles()
            total += len(mesh.loop_triangles)
            eval_obj.to_mesh_clear()
    return total


def decimate_if_needed():
    current_tris = count_tris()
    if current_tris <= MAX_TRIS:
        return
    ratio = max(0.15, (MAX_TRIS * 0.95) / current_tris)
    for obj in bpy.data.objects:
        if obj.type != "MESH" or len(obj.data.polygons) < 500:
            continue
        mod = obj.modifiers.new(name="AutoDecimate", type="DECIMATE")
        mod.ratio = ratio
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)


def resize_textures():
    for img in bpy.data.images:
        if img.source != "FILE" or not img.has_data:
            continue
        w, h = img.size[0], img.size[1]
        if w > MAX_TEX_SIZE or h > MAX_TEX_SIZE:
            scale = MAX_TEX_SIZE / max(w, h)
            img.scale(max(1, int(w * scale)), max(1, int(h * scale)))


def export_glb(filepath: str):
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
        export_draco_mesh_compression_enable=False,
    )


if __name__ == "__main__":
    cleanup_scene()
    check_required_parts()
    apply_modifiers_and_transforms()
    decimate_if_needed()
    resize_textures()
    export_glb(get_output_path())
