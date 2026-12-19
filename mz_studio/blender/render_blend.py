"""Render any .blend to PNG frames in a separate process: render_blend.py BLEND OUT_DIR PERCENT SAMPLES"""
import sys, time, bpy
blend, out, pct, samples = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene
r = sc.render
r.resolution_percentage = pct
sc.cycles.samples = samples
sc.cycles.use_denoising = True
sc.cycles.device = "CPU"
r.image_settings.file_format = "PNG"
r.filepath = out + "/f_"
r.use_overwrite = False  # resume-friendly
t = time.time()
bpy.ops.render.render(animation=True)
print(f"RENDER_DONE {sc.frame_end - sc.frame_start + 1} frames {r.resolution_x*pct//100}x{r.resolution_y*pct//100} in {time.time()-t:.1f}s")
