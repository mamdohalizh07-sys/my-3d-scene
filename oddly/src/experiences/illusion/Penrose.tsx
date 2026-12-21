"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useLocale } from "@/components/LocaleContext";
import { createStage } from "@/components/three/stage";
import { Frame } from "../Frame";

const N = 5;
const TARGET = { yaw: 45, pitch: Math.round(THREE.MathUtils.radToDeg(Math.atan(1 / Math.SQRT2)) * 10) / 10 };
const LOCK = 3.5; // degrees

/**
 * An open chain of cubes: along x, then y, then z. Its two ends are N apart on
 * every axis, so an orthographic view down (1,1,1) draws them on the same spot.
 * Where the near end would then cover the far one, the faces an impossible
 * triangle must not show are left out; the far cube fills the gap exactly.
 */
function buildBeams() {
  const cells: [number, number, number][] = [];
  for (let i = 0; i <= N; i++) cells.push([i, 0, 0]);
  for (let i = 1; i <= N; i++) cells.push([N, i, 0]);
  for (let i = 1; i <= N; i++) cells.push([N, N, i]);
  const filled = new Set(cells.map(String));
  const shade = { x: new THREE.Color("#5b2fd6"), y: new THREE.Color("#b9a2ff"), z: new THREE.Color("#2f7fe0") };
  const pos: number[] = [];
  const col: number[] = [];
  const mid = N / 2;
  for (const [x, y, z] of cells) {
    for (const [axis, dir] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as const) {
      const n = [x, y, z];
      n[axis] += dir;
      if (filled.has(String(n))) continue;
      const u = (axis + 1) % 3, w = (axis + 2) % 3;
      const corner = (a: number, b: number) => {
        const p = [x, y, z];
        p[axis] += dir / 2;
        p[u] += a / 2;
        p[w] += b / 2;
        return p;
      };
      const quad = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      if (dir < 0) quad.reverse();
      let tris = [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]];
      const last = x === N && y === N && z === N;
      if (last && axis === 0 && dir === 1) continue;
      if (x === N && y === N && z === N - 1 && axis === 0 && dir === 1) {
        // Only the upper half of this face belongs to the illusion.
        const [a, b, c, d] = [[N + 0.5, N - 0.5, z - 0.5], [N + 0.5, N + 0.5, z - 0.5], [N + 0.5, N + 0.5, z + 0.5], [N + 0.5, N - 0.5, z + 0.5]];
        void d;
        tris = [[a, b, c]];
      }
      const c = [shade.x, shade.y, shade.z][axis];
      const k = dir > 0 ? 1 : 0.45;
      for (const tri of tris) for (const p of tri) {
        pos.push(p[0] - mid, p[1] - mid, p[2] - mid);
        col.push(c.r * k, c.g * k, c.b * k);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

export default function Penrose({ onDone }: { onDone: (solved: boolean) => void }) {
  const { locale, t } = useLocale();
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ yaw: -30, pitch: 8 });
  const [solved, setSolved] = useState(false);
  const [failed, setFailed] = useState(false);
  const live = useRef(view);
  const closed = useRef(false);

  const turn = (yaw: number, pitch: number) => {
    if (solved) return;
    const next = { yaw: ((((yaw + 180) % 360) + 360) % 360) - 180, pitch: Math.max(-80, Math.min(80, pitch)) };
    if (Math.abs(next.yaw - TARGET.yaw) < LOCK && Math.abs(next.pitch - TARGET.pitch) < LOCK) {
      live.current = TARGET;
      setView(TARGET);
      closed.current = true;
      setSolved(true);
    } else {
      live.current = next;
      setView(next);
    }
  };

  useEffect(() => {
    // Parallel projection is what makes the illusion exact, so this view brings its own camera.
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    const shown = { yaw: live.current.yaw, pitch: live.current.pitch };
    // Once solved, move in on the middle of the triangle.
    const middle = new THREE.Vector3(N / 6, -N / 6, -N / 2);
    const aim = new THREE.Vector3();
    let half = 5.6;
    const stage = createStage(host.current!, (_, dt) => {
      const k = Math.min(1, dt * 12);
      shown.yaw += ((((live.current.yaw - shown.yaw + 540) % 360) + 360) % 360 - 180) * k;
      shown.pitch += (live.current.pitch - shown.pitch) * k;
      const yaw = THREE.MathUtils.degToRad(shown.yaw), pitch = THREE.MathUtils.degToRad(shown.pitch);
      camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(30);
      if (closed.current) {
        aim.lerp(middle, Math.min(1, dt * 3));
        half += (3.9 - half) * Math.min(1, dt * 3);
      }
      camera.position.add(aim);
      camera.lookAt(aim);
      const el = host.current;
      if (!el) return;
      const aspect = el.clientWidth / (el.clientHeight || 1);
      camera.top = aspect > 1 ? half : half / aspect;
      camera.bottom = -camera.top;
      camera.right = camera.top * aspect;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
    });
    if (!stage) {
      setFailed(true);
      return;
    }
    stage.scene.add(buildBeams());
    // The stage renders with its own camera; swap in the parallel one.
    const render = stage.renderer.render.bind(stage.renderer);
    stage.renderer.render = (scene) => render(scene, camera);
    return () => stage.dispose();
  }, []);

  const drag = useRef<{ x: number; y: number } | null>(null);
  const distance = Math.hypot(view.yaw - TARGET.yaw, view.pitch - TARGET.pitch);
  const warmth = Math.max(0, Math.round(100 - distance));
  const labels = { yaw: { ar: "الدوران", en: "Rotation" }[locale], pitch: { ar: "الارتفاع", en: "Height" }[locale] };

  return (
    <Frame
      wide
      title={solved ? { ar: "الآن أصبح ممكناً", en: "Now it is possible" }[locale] : { ar: "أغلق المثلث المستحيل", en: "Close the impossible triangle" }[locale]}
      lead={solved ? { ar: "الأضلاع ما زالت مفتوحة. أنت فقط تقف في المكان الوحيد الذي لا يظهر منه ذلك.", en: "The beams are still open. You are simply standing in the one place where it does not show." }[locale] : { ar: "اسحب الشكل أو استخدم المؤشرين حتى تلتقي أطرافه الثلاثة.", en: "Drag the shape, or use the sliders, until its three corners meet." }[locale]}
    >
      <div
        ref={host}
        className="h-[46vh] min-h-72 w-full touch-none cursor-grab rounded-panel border border-line bg-deep active:cursor-grabbing"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          turn(live.current.yaw - (e.clientX - drag.current.x) * 0.4, live.current.pitch + (e.clientY - drag.current.y) * 0.4);
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {failed && <p className="grid h-full place-content-center p-6 text-center text-mute">{{ ar: "جهازك لا يدعم العرض ثلاثي الأبعاد. يمكنك تخطي هذه المرحلة.", en: "Your device cannot show 3D. You can skip this stage." }[locale]}</p>}
      </div>
      <div className="mt-5 grid items-end gap-x-8 gap-y-2 sm:grid-cols-2">
        {(["yaw", "pitch"] as const).map((k) => (
          <label key={k} className="block text-sm text-mute">
            {labels[k]}
            <input type="range" dir="ltr" disabled={solved} min={k === "yaw" ? -180 : -80} max={k === "yaw" ? 180 : 80} step="1" value={Math.round(view[k])} onChange={(e) => turn(k === "yaw" ? Number(e.target.value) : view.yaw, k === "pitch" ? Number(e.target.value) : view.pitch)} />
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4" aria-live="polite">
        {solved ? (
          <button className="btn btn-main" onClick={() => onDone(true)}>{t("play.showResult")}</button>
        ) : (
          <>
            <p className="nums">{{ ar: "القرب من الزاوية", en: "Closeness to the angle" }[locale]}: {warmth}%</p>
            <button className="btn btn-line btn-small" onClick={() => onDone(false)}>{{ ar: "تخطَّ هذه المرحلة", en: "Skip this stage" }[locale]}</button>
          </>
        )}
      </div>
    </Frame>
  );
}
