"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createStage, dust, halo, type Stage } from "./stage";

const COUNT = 150;

/**
 * The portal: a ring of slabs that makes half a turn on its way round, so its
 * inside becomes its outside (a Möbius strip). Scrolling flies through it.
 */
export default function HeroScene() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    const pointer = { x: 0, y: 0 };
    let scroll = 0;
    let stage: Stage | null = null;

    const ring = new THREE.Group();
    const slabs = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.075, 1.25, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x1b1730, roughness: 0.28, metalness: 0.85 }),
      COUNT,
    );
    const edges = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.018, 0.205), new THREE.MeshBasicMaterial(), COUNT);
    const color = new THREE.Color();
    const m = new THREE.Matrix4();
    const place = new THREE.Matrix4();
    const lift = new THREE.Matrix4().makeTranslation(0, 0.63, 0);
    for (let i = 0; i < COUNT; i++) {
      const a = (i / COUNT) * Math.PI * 2;
      place
        .makeRotationZ(a)
        .multiply(m.makeTranslation(0, 2.45, 0))
        .multiply(m.makeRotationX(a / 2 + 0.5));
      slabs.setMatrixAt(i, place);
      edges.setMatrixAt(i, m.multiplyMatrices(place, lift));
      edges.setColorAt(i, color.set("#8d5bff").lerp(new THREE.Color("#3fb0ff"), 0.5 - Math.cos(a) / 2));
    }
    ring.add(slabs, edges);

    const lights = [new THREE.PointLight(0x7b3dff, 90, 20), new THREE.PointLight(0x2b8cff, 90, 20)];

    stage = createStage(el, (t, dt) => {
      if (!stage) return;
      const { camera, calm } = stage;
      if (!calm) ring.rotation.z = t * 0.07;
      ring.rotation.y += (pointer.x * 0.35 - 0.25 - ring.rotation.y) * Math.min(1, dt * 3);
      ring.rotation.x += (pointer.y * 0.22 + 0.12 - ring.rotation.x) * Math.min(1, dt * 3);
      lights[0].position.set(Math.cos(t * 0.5) * 3.4, Math.sin(t * 0.5) * 3.4, 2.2);
      lights[1].position.set(-Math.cos(t * 0.5) * 3.4, -Math.sin(t * 0.5) * 3.4, 1.6);
      const wide = camera.aspect > 1;
      camera.position.set(0, 0, (wide ? 8.6 : 12) - (calm ? 0 : scroll * 8));
      // On wide screens the ring sits opposite the headline, whichever way the page reads.
      const side = document.documentElement.dir === "rtl" ? -1 : 1;
      ring.position.set(wide ? side * 2.1 * (1 - scroll) : 0, wide ? 0.1 : 1.7 * (1 - scroll), 0);
    });
    if (!stage) return;
    stage.scene.fog = new THREE.Fog(0x050409, 9, 22);
    const glow = halo("#5a2ee0", 9, 0.5);
    glow.position.z = -2.5;
    ring.add(glow);
    stage.scene.add(ring, ...lights, dust(900, 3.5, 18, 0.028, 0xa99cff), new THREE.AmbientLight(0x6a5cff, 0.35));

    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
    };
    const onScroll = () => {
      scroll = Math.min(1, Math.max(0, scrollY / (el.clientHeight || 1)));
    };
    onScroll();
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", onScroll);
      stage?.dispose();
    };
  }, []);

  return <div ref={host} className="veil absolute inset-0" style={{ animationDuration: "1400ms" }} />;
}
