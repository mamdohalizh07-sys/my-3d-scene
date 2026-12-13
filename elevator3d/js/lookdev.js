import * as THREE from 'three';
import * as W from './world.js';
import * as E from './engine.js';
import * as C from './chars.js';
const { V } = W; const { scene, camera, renderer, composer } = E;
const shot = E.Q.get('shot') || 'rest';
document.getElementById('stage').appendChild(renderer.domElement);
E.sizeTo(E.RW, E.RH);
await document.fonts.load('900 40px Cairo');
await E.loadEnv(); await W.loadTextures(); W.buildMaterials();
const set = W.buildSet(); scene.add(set); const H = set.userData.H;
const MD = await C.loadModels();
const hero = C.makeHero(MD.clark), str = C.makeStranger(MD.sty);
scene.add(hero, str); C.fixAttachments(hero); C.fixAttachments(str);
scene.environment = E.envStudio; scene.environmentIntensity = 0.9; scene.background = new THREE.Color(0x050505);
window.__dbg = { THREE, W, E, hero, str, H, scene, camera };
window.go = async (name, extra = {}) => {
  if (name === 'view') { H.cabin.visible = H.lobby.visible = hero.visible = str.visible = false;
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); const g = await new GLTFLoader().loadAsync('models/' + E.Q.get('m'));
    const o = g.scene; const bb = new THREE.Box3().setFromObject(o); const s = 1.8 / (bb.max.y - bb.min.y); o.scale.setScalar(s); o.position.y = -bb.min.y * s; o.position.x = -(bb.max.x + bb.min.x) / 2 * s; o.position.z = -(bb.max.z + bb.min.z) / 2 * s;
    o.rotation.y = +(E.Q.get('ry') || 0); scene.add(o); scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(2, 3, 4); scene.add(d);
    camera.position.set(0, 1.0, 3.4); camera.lookAt(0, 0.92, 0); camera.fov = 42; camera.updateProjectionMatrix(); composer.render(); return true; }
  const P = JSON.parse(E.Q.get('p') || '{}');
  if (name === 'rest') { H.cabin.visible = false; H.lobby.visible = false; hero.position.set(-0.5, 0, 0); str.position.set(0.5, 0, 0); hero.rotation.y = str.rotation.y = +(E.Q.get('ry') || 0);
    const raw = E.Q.has('raw'); if (!raw) { C.pose(hero, P, 0); C.pose(str, P, 0); } str.userData.screwInner.visible = !!P.screwR; hero.userData.phoneInner.visible = !!P.phoneR; camera.position.set(0, 1.0, 3.4); camera.lookAt(0, 0.95, 0); camera.fov = 45; if (E.Q.get('cam')) { const c = E.Q.get('cam').split(',').map(Number); camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); camera.fov = c[6]; }
    scene.add(new THREE.HemisphereLight(0xffffff, 0x333333, 2)); }
  if (name === 'cabin' || name === 'red') {
    H.setDoors(1); H.setLDoors(1); hero.position.set(0.18, 0, 0.12); hero.rotation.y = 0; str.position.set(-0.42, 0, -0.42); str.rotation.y = 0.15;
    C.pose(hero, { headYaw: 0.15 }, 0); C.pose(str, {}, 0);
    camera.position.set(0.25, 1.55, 2.6); camera.lookAt(-0.05, 1.25, -0.2); camera.fov = 44;
    if (name === 'red') { H.led.material = W.M.ledOff; H.cabLight.intensity = 0; H.cabArea.intensity = 0; H.cabFill.intensity = 0; H.emLamp.material.emissiveIntensity = 4; H.emLight.intensity = 6; str.userData.eyeM.opacity = 0.9; str.userData.screwInner.visible = true; C.pose(str, { screwR: 1 }, 0); C.pose(hero, { headYaw: 0.9 }, 0); E.grade.uniforms.red.value = 0.0; }
  }
  if (name === 'lobby') { H.setDoors(0.6); H.setLDoors(0.6); hero.position.set(0.35, 0, 2.2); hero.rotation.y = Math.PI * 0.85; C.pose(hero, { reachR: 0 }, 0); str.visible = false;
    H.callBtn.material = W.M.btnLit; camera.position.set(-1.2, 1.45, 4.6); camera.lookAt(0.1, 1.15, 0.8); camera.fov = 44; }
  camera.updateProjectionMatrix(); composer.render(); return true;
};
window.__ready = true;
