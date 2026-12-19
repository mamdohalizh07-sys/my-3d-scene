"""Asset conversion helpers that run inside bpy.

  convert.py gltf2glb <in.gltf|in.obj|in.fbx> <out.glb>
  convert.py procedural <builder> <out.glb> [seed]
  convert.py all-procedural <out_dir>       (smoke test: builds every builder)
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import procedural  # noqa: E402


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_glb(out):
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_apply=True, export_yup=True)
    print("EXPORTED", out, os.path.getsize(out))


def import_any(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in (".gltf", ".glb"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=path)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    elif ext in (".stl",):
        bpy.ops.wm.stl_import(filepath=path)
    else:
        raise SystemExit(f"unsupported format {ext}")


def main(argv):
    mode = argv[0]
    if mode == "gltf2glb":
        reset()
        import_any(argv[1])
        export_glb(argv[2])
    elif mode == "procedural":
        reset()
        seed = int(argv[3]) if len(argv) > 3 else None
        procedural.build(argv[1], seed)
        export_glb(argv[2])
    elif mode == "all-procedural":
        for name in sorted(procedural.BUILDERS):
            reset()
            procedural.build(name)
            export_glb(os.path.join(argv[1], f"{name}.glb"))
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    main(args)
