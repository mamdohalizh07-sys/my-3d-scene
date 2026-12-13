import * as THREE from 'three';
import * as W from './world.js';
import * as E from './engine.js';
const { V } = W; const { scene, camera, renderer, composer } = E;
const shot = E.Q.get('shot') || 'rest';
document.getElementById('stage').appendChild(renderer.domElement);
E.sizeTo(E.RW, E.RH);
await document.fonts.load('900 40px Cairo');
await E.loadEnv(); await W.loadTextures(); W.buildMaterials();
const set = W.buildSet(); scene.add(set); const H = set.userData.H;
const gl = await W.loadPete();
const hero = W.makeCharacter(gl, 'hero'), str = W.makeCharacter(gl, 'stranger');
scene.add(hero, str); W.fixAttachments(hero); W.fixAttachments(str);
scene.environment = E.envStudio; scene.environmentIntensity = 0.9; scene.background = new THREE.Color(0x050505);
window.__dbg = { THREE, W, E, hero, str, H, scene, camera };
window.go = (name, extra = {}) => {
  const P = JSON.parse(E.Q.get('p') || '{}');
  if (name === 'rest') { H.cabin.visible = false; H.lobby.visible = false; str.visible = false; hero.position.set(0, 0, 0); hero.rotation.y = 0;
    const raw = E.Q.has('raw'); if (!raw) E.pose(hero, P, 0); camera.position.set(0, 1.0, 3.2); camera.lookAt(0, 0.95, 0); camera.fov = 45;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x333333, 2)); }
  if (name === 'cabin' || name === 'red') {
    H.setDoors(1); H.setLDoors(1); hero.position.set(0.18, 0, 0.12); hero.rotation.y = 0; str.position.set(-0.42, 0, -0.42); str.rotation.y = 0.15;
    E.pose(hero, { headYaw: 0.15 }, 0); E.pose(str, {}, 0);
    camera.position.set(0.25, 1.55, 2.6); camera.lookAt(-0.05, 1.25, -0.2); camera.fov = 44;
    if (name === 'red') { H.led.material = W.M.ledOff; H.cabLight.intensity = 0; H.cabArea.intensity = 0; H.cabFill.intensity = 0; H.emLamp.material.emissiveIntensity = 4; H.emLight.intensity = 6; str.userData.eyeM.opacity = 0.9; str.userData.screw.visible = true; E.pose(str, { screwR: 1 }, 0); E.pose(hero, { headYaw: 0.9, phoneR: 0 }, 0); E.grade.uniforms.red.value = 0.0; }
  }
  if (name === 'lobby') { H.setDoors(0.6); H.setLDoors(0.6); hero.position.set(0.35, 0, 2.2); hero.rotation.y = Math.PI * 0.85; E.pose(hero, { reachR: 0 }, 0); str.visible = false;
    H.callBtn.material = W.M.btnLit; camera.position.set(-1.2, 1.45, 4.6); camera.lookAt(0.1, 1.15, 0.8); camera.fov = 44; }
  camera.updateProjectionMatrix(); composer.render(); return true;
};
window.__ready = true;
