import * as THREE from "three";
import { makePerson, pose } from "./render3d.js";

const canvas = document.querySelector("canvas");
const framing = document.querySelector("#framing");
const angle = document.querySelector("#angle");
const selectPose = document.querySelector("#pose");
const play = document.querySelector("#play");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 25);
const light = new THREE.HemisphereLight("#ffffff", "#393449", 1.5);
const fighters = ["levy", "hikaru"].map((charId, i) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(i === 0 ? "#334653" : "#533842");
  scene.add(light.clone());
  const fighter = makePerson({ charId });
  scene.add(fighter);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.33, 40), new THREE.MeshBasicMaterial({
    color: "#171625", transparent: true, opacity: .31,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.y = .68;
  scene.add(shadow);
  // The fighters differ in height, so each portrait is framed on its own chin.
  fighter.updateMatrixWorld(true);
  const chin = fighter.userData.parts.head.getWorldPosition(new THREE.Vector3()).y;
  return { scene, fighter, charId, chin };
});

let playing = false, started = 0, request = 0, width = 0, height = 0;
const initial = new URLSearchParams(location.search);
if (initial.get("view") === "body") framing.value = "Full body";
if ([...angle.options].some((option) => option.value === initial.get("angle"))) angle.value = initial.get("angle");
if ([...selectPose.options].some((option) => option.value === initial.get("pose"))) selectPose.value = initial.get("pose");

function render(time) {
  cancelAnimationFrame(request);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  if (width !== w || height !== h) {
    renderer.setSize(w, h, false);
    width = w;
    height = h;
  }
  renderer.setScissorTest(true);
  const portrait = framing.value === "Portrait";
  const reference = selectPose.value === "reference";
  const halfH = portrait ? Math.max(reference ? .40 : .295, h * .255 / (w / 2)) : Math.max(1.17, h * .425 / (w / 2));
  const halfW = halfH * (w / 2) / h;
  camera.left = -halfW;
  camera.right = halfW;
  camera.top = halfH;
  camera.bottom = -halfH;
  camera.updateProjectionMatrix();
  const age = playing ? (time - started) / 1000 : 0;
  const state = { alive: true, displayPose: reference ? "reference" : undefined };
  if (selectPose.value === "guard") state.blocking = true;
  if (selectPose.value === "attack") {
    state.action = "uppercut";
    state.actionT = playing ? Math.min(.25, (age % 1.1) * .48) : .084;
  }
  if (selectPose.value === "run") state.vz = 3.2;
  fighters.forEach(({ scene, fighter, chin }, i) => {
    const eye = portrait ? chin + (reference ? .02 : .10) : .98;
    camera.position.set(0, eye + (portrait ? .013 : .15), 4);
    camera.lookAt(0, eye, 0);
    fighter.rotation.y = THREE.MathUtils.degToRad(Number(angle.value));
    fighter.position.y = 0;
    if (!playing && state.vz) {
      fighter.userData.t = performance.now();
      fighter.userData.gait = .88;
    }
    pose(fighter, state);
    const left = Math.floor(w * i / 2);
    const pane = Math.floor(w * (i + 1) / 2) - left;
    renderer.setViewport(left, 0, pane, h);
    renderer.setScissor(left, 0, pane, h);
    renderer.render(scene, camera);
  });
  if (playing) request = requestAnimationFrame(render);
}

for (const input of [framing, angle, selectPose]) input.addEventListener("change", () => render(performance.now()));
play.addEventListener("click", () => {
  playing = !playing;
  started = performance.now();
  if (playing && selectPose.value === "idle") {
    selectPose.value = "run";
    framing.value = "Full body";
  }
  play.textContent = playing ? "Pause" : "Play";
  play.setAttribute("aria-pressed", String(playing));
  render(started);
});
new ResizeObserver(() => render(performance.now())).observe(canvas);
render(performance.now());
