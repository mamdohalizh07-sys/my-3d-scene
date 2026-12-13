// renderer + post + characters posing (shared by lookdev and the film)
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as W from './world.js';
const { V, clamp, lerp } = W;

export const Q = new URLSearchParams(location.search);
export const EXPORT = Q.has('export');
export const RW = +Q.get('w') || 1080, RH = Math.round(RW * 16 / 9);
export const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.02, 400);
const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
export const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0,0.0,0.0,1.0); gl_FragColor = min(c, vec4(64.0)); }' }));
export const renderPass = composer.passes[0];
export const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.25, 0.2, 1.3); composer.addPass(bloom);
composer.addPass(new OutputPass());
export const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, vig: { value: 0.32 }, fade: { value: 0 }, red: { value: 0 }, grain: { value: 0.035 }, seed: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, fade, red, grain, seed; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + seed) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 d = (vUv - 0.5) * vec2(0.9, 1.0); float r = length(d) * 1.3;
      c *= 1.0 - vig * smoothstep(0.2, 0.95, r);
      c = mix(c, c * vec3(1.15, 0.55, 0.5), red);
      c += (h(vUv * 1000.0) - 0.5) * grain;
      c = mix(c, vec3(0.0), fade); gl_FragColor = vec4(c, 1.0); }` });
composer.addPass(grade);
export function sizeTo(w, h) { renderer.setPixelRatio(1); renderer.setSize(w, h, false); composer.setPixelRatio(1); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }

export let envStudio, hdrNight, envNight;
export async function loadEnv() {
  const pm = new THREE.PMREMGenerator(renderer);
  const a = await new HDRLoader().loadAsync('assets/studio_small_09_1k.hdr'); a.mapping = THREE.EquirectangularReflectionMapping; envStudio = pm.fromEquirectangular(a).texture;
  hdrNight = await new HDRLoader().loadAsync('assets/satara_night_2k.hdr'); hdrNight.mapping = THREE.EquirectangularReflectionMapping; envNight = pm.fromEquirectangular(hdrNight).texture;
}

/* ---------------- posing (procedural, on top of the rest pose) ----------------
   p: { armDown, walk (phase rad), walkAmt, headYaw, headPitch, spineYaw, reachR (0..1), reachDir, phoneR, handPocketR, pointR, raiseR, slump, breathe(t) } */
const qa = new THREE.Quaternion(), ax = new THREE.Vector3();
function rot(b, x, y, z) { if (!b) return; if (x) { qa.setFromAxisAngle(ax.set(1, 0, 0), x); b.quaternion.multiply(qa); } if (y) { qa.setFromAxisAngle(ax.set(0, 1, 0), y); b.quaternion.multiply(qa); } if (z) { qa.setFromAxisAngle(ax.set(0, 0, 1), z); b.quaternion.multiply(qa); } }
export function pose(ch, p = {}, t = 0) {
  const { B, rest } = ch.userData; for (const k in rest) B[k].quaternion.copy(rest[k]);
  const AD = W.POSE.armDown, FA = W.POSE.foreArm;
  // arms down (relaxed)
  rot(B.LeftArm, ...AD.L); rot(B.RightArm, ...AD.R); rot(B.LeftForeArm, ...FA.L); rot(B.RightForeArm, ...FA.R);
  const br = Math.sin(t * 1.6) * 0.012;
  rot(B.Spine1, br, 0, 0); rot(B.Spine2, br, 0, 0);
  // walk
  const wk = p.walkAmt ?? (p.walk !== undefined ? 1 : 0);
  if (wk) { const a = p.walk || 0, s = Math.sin(a), c = Math.cos(a);
    rot(B.LeftUpLeg, 0.45 * s * wk, 0, 0); rot(B.RightUpLeg, -0.45 * s * wk, 0, 0);
    rot(B.LeftLeg, -0.8 * Math.max(0, -c) * wk, 0, 0); rot(B.RightLeg, -0.8 * Math.max(0, c) * wk, 0, 0);
    rot(B.LeftArm, ...W.POSE.swing.map(v => v * s * wk)); rot(B.RightArm, ...W.POSE.swing.map(v => v * s * wk));
    rot(B.Spine, 0, 0.06 * s * wk, 0); }
  if (p.spineYaw) rot(B.Spine1, 0, p.spineYaw, 0);
  if (p.spineYaw2) rot(B.Spine2, 0, p.spineYaw2, 0);
  if (p.headYaw || p.headPitch) { rot(B.Neck, (p.headPitch || 0) * 0.4, (p.headYaw || 0) * 0.45, 0); rot(B.Head, (p.headPitch || 0) * 0.6, (p.headYaw || 0) * 0.55, 0); }
  if (p.slump) { rot(B.Spine1, p.slump * 0.12, 0, 0); rot(B.Neck, p.slump * 0.1, 0, 0); }
  // right arm gestures (blend weights)
  for (const [key, w] of [['reachR', p.reachR], ['phoneR', p.phoneR], ['pocketR', p.pocketR], ['pointR', p.pointR], ['screwR', p.screwR], ['guardL', p.guardL]]) {
    if (!w) continue; const P = W.POSE[key]; if (!P) continue;
    for (const bn in P) rot(B[bn], ...P[bn].map(v => v * w));
  }
}
