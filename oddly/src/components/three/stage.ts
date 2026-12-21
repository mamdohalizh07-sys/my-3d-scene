import * as THREE from "three";

export type Stage = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  calm: boolean;
  dispose: () => void;
};

/**
 * A canvas that fills `host`, follows its size, sleeps while off screen and
 * frees its GPU memory on dispose. Returns null where WebGL is unavailable.
 */
export function createStage(host: HTMLElement, frame: (t: number, dt: number) => void): Stage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  resize();

  let last = 0;
  let clock = 0;
  const tick = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    clock += dt;
    frame(clock, dt);
    renderer.render(scene, camera);
  };
  const seen = new IntersectionObserver(([entry]) => {
    last = 0;
    renderer.setAnimationLoop(entry.isIntersecting ? tick : null);
  });
  seen.observe(host);

  return {
    scene, camera, renderer, calm,
    dispose() {
      renderer.setAnimationLoop(null);
      sizes.disconnect();
      seen.disconnect();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const mat of [m.material].flat()) mat?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** Scattered points between two radii. */
export function dust(count: number, near: number, far: number, size: number, color: number) {
  const pos = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.randomDirection().multiplyScalar(near + Math.random() * (far - near)).toArray(pos, i * 3);
  }
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.75, depthWrite: false }));
}

/** Soft round glow, always facing the camera. */
export function halo(color: string, size: number, opacity = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, `${color}55`);
  grad.addColorStop(1, `${color}00`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}
