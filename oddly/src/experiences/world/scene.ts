import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createStage, dust, halo } from "@/components/three/stage";

export type World = { visit: (i: number) => void; /** Rekindles an answered star and steps back. */ light: (i: number) => void; dispose: () => void };

const spots: [number, number, number][] = [[-6, 1.5, 0], [-2.6, -0.4, -5], [0.6, 2.4, 1], [3.6, 0, -3.5], [6.8, 1.8, 1]];
const tints = ["#a06bff", "#4f8fff", "#3bbdf5", "#7466ff", "#bd62ff"];

/** Five burnt-out stars. The answered ones glow again. Null without WebGL: the buttons still work. */
export function createWorld(host: HTMLElement, answered: number[], onPick: (i: number) => void): World | null {
  const lit = [...answered];
  const from = new THREE.Vector3();
  const goal = { eye: new THREE.Vector3(0, 3, 17), target: new THREE.Vector3(0, 0, 0), t: 1 };
  const stars: THREE.Group[] = [];
  const controls: { current: OrbitControls | null } = { current: null };

  const stage = createStage(host, (t, dt) => {
    const c = controls.current;
    if (!stage || !c) return;
    if (goal.t < 1) {
      goal.t = Math.min(1, goal.t + (stage.calm ? 1 : dt / 1.6));
      const k = 1 - (1 - goal.t) ** 3;
      stage.camera.position.lerpVectors(from, goal.eye, k);
      c.target.lerp(goal.target, Math.min(1, dt * 4 + (stage.calm ? 1 : 0)));
    }
    c.update();
    stars.forEach((s, i) => {
      s.children[0].rotation.y = t * (0.08 + i * 0.02);
      s.children[1].rotation.z = t * 0.12 * (i % 2 ? 1 : -1);
    });
  });
  if (!stage) return null;
  const { scene, camera, renderer } = stage;
  camera.position.copy(goal.eye);

  const oc = new OrbitControls(camera, renderer.domElement);
  oc.enableDamping = true;
  oc.enablePan = false;
  oc.enableZoom = false;
  oc.autoRotate = !stage.calm;
  oc.autoRotateSpeed = 0.35;
  controls.current = oc;

  const balls: THREE.Mesh[] = [];
  spots.forEach((p, i) => {
    const g = new THREE.Group();
    g.position.set(...p);
    const on = lit.includes(i);
    // Cracked crust: a displaced icosphere with flat facets.
    const geo = new THREE.IcosahedronGeometry(1, 4);
    const a = geo.getAttribute("position");
    const v = new THREE.Vector3();
    for (let j = 0; j < a.count; j++) {
      v.fromBufferAttribute(a, j);
      const n = Math.sin(v.x * 5 + i) * Math.sin(v.y * 6 - i) * Math.sin(v.z * 5.5);
      v.multiplyScalar(1 + n * 0.12);
      a.setXYZ(j, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const ball = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: on ? tints[i] : 0x3a3350, emissive: tints[i], emissiveIntensity: on ? 0.9 : 0.12, roughness: 0.9, flatShading: true }));
    ball.userData.i = i;
    balls.push(ball);
    const ring = new THREE.Group();
    for (let r = 0; r < 3; r++) {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(1.5 + r * 0.22, 0.008, 6, 120), new THREE.MeshBasicMaterial({ color: tints[i], transparent: true, opacity: 0.6 - r * 0.15 }));
      torus.rotation.x = 1.1 + r * 0.12;
      ring.add(torus);
    }
    g.add(ball, ring, halo(tints[i], on ? 7 : 4, on ? 0.9 : 0.35));
    stars.push(g);
    scene.add(g);
  });
  scene.add(dust(2600, 14, 60, 0.09, 0xcfc8ff), new THREE.AmbientLight(0x8a7cff, 0.6));
  const key = new THREE.DirectionalLight(0xa9c8ff, 2.2);
  key.position.set(-6, 8, 10);
  scene.add(key);

  const ray = new THREE.Raycaster();
  let down = { x: 0, y: 0 };
  const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
  const onUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return; // a drag
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const hit = ray.intersectObjects(balls)[0]?.object.userData.i as number | undefined;
    if (hit !== undefined && !lit.includes(hit)) onPick(hit);
  };
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointerup", onUp);

  return {
    visit(i) {
      const p = new THREE.Vector3(...spots[i]);
      from.copy(camera.position);
      // Aim below the star so it stays clear of the panel at the bottom.
      goal.target.copy(p).add(new THREE.Vector3(0, -1.6, 0));
      goal.eye.copy(p).add(new THREE.Vector3(0, 0, 8.5));
      goal.t = 0;
      oc.autoRotate = false;
    },
    light(i) {
      lit.push(i);
      const mat = balls[i].material as THREE.MeshStandardMaterial;
      mat.color.set(tints[i]);
      mat.emissiveIntensity = 0.9;
      const glow = stars[i].children[2] as THREE.Sprite;
      glow.scale.setScalar(7);
      glow.material.opacity = 0.9;
      from.copy(camera.position);
      goal.target.set(0, 0, 0);
      goal.eye.set(0, 3, 17);
      goal.t = 0;
      oc.autoRotate = !stage.calm;
    },
    dispose() {
      oc.dispose();
      stage.dispose();
    },
  };
}
