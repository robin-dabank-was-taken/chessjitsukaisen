import * as THREE from "three";
import { PROPS } from "./arena.js";
import { makeFighter } from "./fighter-body.js";
import { makeHand } from "./fighter-hands.js";
import { createFx } from "./fx3d.js";

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#140e18");
  scene.fog = new THREE.Fog("#140e18", 18, 42);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.position.set(0, 8, 14);

  scene.add(new THREE.HemisphereLight("#ffe6d0", "#4a3020", 1.25));
  const sun = new THREE.DirectionalLight("#fff0dc", 1.7);
  sun.position.set(8, 16, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 40;
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22;
  sun.shadow.camera.bottom = -22;
  scene.add(sun);
  const inkLight = new THREE.DirectionalLight("#ff7a32", 0.42);
  inkLight.position.set(-7, 9, 5);
  scene.add(inkLight);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(20, 64),
    new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.92 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const rim = new THREE.Mesh(
    new THREE.RingGeometry(18.2, 19.4, 64),
    new THREE.MeshStandardMaterial({ color: "#3a2418", roughness: 1 })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.02;
  scene.add(rim);

  for (const prop of PROPS) {
    const piece = prop.r > 1.25 ? queen() : prop.x < 0 ? knight() : rook();
    piece.position.set(prop.x, 0, prop.z);
    piece.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(piece);
  }

  const clock = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 24, 16),
    new THREE.MeshStandardMaterial({ color: "#f3e6d0", emissive: "#806040", emissiveIntensity: 0.25, roughness: 0.45 })
  );
  clock.position.set(-14, 9, -16);
  scene.add(clock);

  const bodies = new Map();
  const effects = createFx(scene);
  let shake = 0;
  let zoom = 0;
  const popped = [];
  for (let i = 0; i < 10; i++) {
    const tile = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.08, 0.72),
      new THREE.MeshStandardMaterial({ color: i % 2 ? "#8d6242" : "#f3e6d0", roughness: 0.8 })
    );
    tile.visible = false;
    scene.add(tile);
    popped.push(tile);
  }
  const shards = [];
  for (let i = 0; i < 16; i++) {
    const shard = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: i % 2 ? "#111111" : "#f3e6d0", emissive: "#331108", emissiveIntensity: 0.4 })
    );
    shard.visible = false;
    scene.add(shard);
    shards.push(shard);
  }
  scene.add(camera);
  const flash = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.4),
    new THREE.MeshBasicMaterial({ color: "#fff6e8", transparent: true, opacity: 0, depthTest: false })
  );
  flash.position.set(0, 0, -0.6);
  flash.renderOrder = 20;
  camera.add(flash);
  let flashAmt = 0;
  let fxClock = performance.now();

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  window.addEventListener("resize", resize);

  return {
    resize,
    render(snap, meId, camYaw, camPitch) {
      const players = snap?.players || [];
      const seen = new Set();
      for (const p of players) {
        seen.add(p.id);
        let body = bodies.get(p.id);
        if (!body || body.userData.charId !== p.charId || body.userData.alt !== p.alt) {
          if (body) removePerson(scene, body);
          body = makePerson(p);
          body.userData.charId = p.charId;
          body.userData.alt = p.alt;
          scene.add(body);
          bodies.set(p.id, body);
        }
        if (body.userData.fresh) {
          body.position.set(p.x, p.y, p.z);
          body.userData.fresh = false;
        } else {
          const follow = p.id === meId ? 0.55 : 0.35;
          body.position.x = THREE.MathUtils.lerp(body.position.x, p.x, follow);
          body.position.z = THREE.MathUtils.lerp(body.position.z, p.z, follow);
          body.position.y = p.y;
        }
        const face = p.id === meId ? camYaw : p.yaw;
        body.rotation.y = face;
        pose(body, p);
        vesselLook(body, p);
        const ring = body.getObjectByName("pin");
        if (ring) ring.visible = !!p.pin && p.alive;
      }
      for (const [id, body] of bodies) {
        if (!seen.has(id)) {
          removePerson(scene, body);
          bodies.delete(id);
        }
      }
      const now = performance.now();
      const dt = Math.min(0.05, (now - fxClock) / 1000);
      fxClock = now;
      effects.sync(snap, dt);
      for (const tile of popped) {
        if (!tile.visible) continue;
        tile.userData.life -= dt;
        tile.userData.vy -= 22 * dt;
        tile.position.y += tile.userData.vy * dt;
        tile.rotation.z += dt * 4;
        if (tile.userData.life <= 0 || tile.position.y < 0) tile.visible = false;
      }
      for (const shard of shards) {
        if (!shard.visible) continue;
        shard.userData.life -= dt;
        shard.position.x += shard.userData.vx * dt;
        shard.position.y += shard.userData.vy * dt;
        shard.position.z += shard.userData.vz * dt;
        shard.userData.vy -= 16 * dt;
        shard.rotation.x += dt * 8;
        if (shard.userData.life <= 0) shard.visible = false;
      }
      flashAmt = Math.max(0, flashAmt - dt * 2.4);
      flash.material.opacity = flashAmt;
      shake = Math.max(0, shake - dt * 1.4);
      zoom = Math.max(0, zoom - dt * 1.8);
      const me = players.find((p) => p.id === meId);
      if (me) {
        const dist = 7.15 - zoom;
        const fx = Math.sin(camYaw);
        const fz = Math.cos(camYaw);
        const pitch = camPitch || 0;
        camera.position.set(
          me.x - fx * dist + (Math.random() - 0.5) * shake,
          me.y + 2.55 + pitch * 0.4 + (Math.random() - 0.5) * shake * 0.5,
          me.z - fz * dist + (Math.random() - 0.5) * shake
        );
        camera.lookAt(me.x + fx * 1.4, me.y + 1.35 - pitch * 0.8, me.z + fz * 1.4);
      }
      renderer.render(scene, camera);
      return camera;
    },
    fx(ev) {
      effects.event(ev);
    },
    impact(x, z, kind, cameraFx = true) {
      if (kind === "note") return;
      const heavy = kind === "downslam" || kind === "uppercut" || kind === "brilliant";
      if (cameraFx) {
        shake = heavy ? 0.7 : kind === "heavy" ? 0.45 : kind === "block" ? 0.12 : 0.28;
        zoom = heavy ? 1.15 : kind === "block" ? 0.1 : 0.4;
        flashAmt = kind === "downslam" ? 0.72 : kind === "brilliant" ? 0.85 : kind === "uppercut" ? 0.45 : kind === "block" ? 0.08 : 0.22;
        flash.material.color.set(kind === "downslam" ? "#0c0c10" : kind === "brilliant" ? "#200000" : "#fff4e4");
      }
      if (kind === "block") return;
      popped.forEach((tile, i) => {
        if (i > (heavy ? 8 : 4)) return;
        tile.visible = true;
        tile.position.set(x + (Math.random() - 0.5) * 2.4, 0.06, z + (Math.random() - 0.5) * 2.4);
        tile.userData.vy = 3.5 + Math.random() * 4;
        tile.userData.life = 0.45;
      });
      shards.forEach((shard) => {
        shard.visible = true;
        shard.position.set(x, 1.1, z);
        shard.userData.vx = (Math.random() - 0.5) * 8;
        shard.userData.vy = 3 + Math.random() * 6;
        shard.userData.vz = (Math.random() - 0.5) * 8;
        shard.userData.life = 0.4;
      });
    },
    project(camera, x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * window.innerWidth,
        y: (-v.y * 0.5 + 0.5) * window.innerHeight,
        behind: v.z > 1,
      };
    },
  };
}

function boardTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  const n = 8;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? "#8d6242" : "#e6d3b0";
      g.fillRect(x * 64, y * 64, 64, 64);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePerson(p) {
  return makeFighter(p, makeHand);
}

function removePerson(scene, body) {
  scene.remove(body);
  const geometries = new Set(), materials = new Set();
  body.traverse((part) => {
    if (!part.isMesh) return;
    geometries.add(part.geometry);
    for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
      materials.add(material);
    }
  });
  // The face and fabric atlases are shared; only release this fighter's meshes and materials.
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

export function pose(body, p) {
  const parts = body.userData.parts;
  const now = performance.now();
  const dt = Math.min(0.05, (now - (body.userData.t || now)) / 1000);
  body.userData.t = now;
  const speed = Math.hypot(p.vx || 0, p.vz || 0);
  const moving = speed > 1.2 && p.alive && !p.action && !p.react;
  body.userData.gait = (body.userData.gait || 0) + (moving ? dt * (6.5 + speed * 0.45) : 0);
  const phase = body.userData.gait;
  const stride = moving ? Math.sin(phase) : 0;
  const idle = p.alive && !moving && !p.action && !p.react && !p.blocking;
  const levy = body.userData.levy;
  const handL = parts.armL.userData.hand;
  const handR = parts.armR.userData.hand;
  handL.rotation.set(0, handL.userData.neutralYaw, 0);
  handR.rotation.set(0, handR.userData.neutralYaw, 0);
  parts.legL.rotation.set(-stride * 0.8, 0, 0);
  parts.legR.rotation.set(stride * 0.8, 0, 0);
  if (parts.kneeL) {
    parts.kneeL.rotation.set(0.06 + (moving ? Math.max(0, Math.cos(phase)) : 0) * 1.05, 0, 0);
    parts.kneeR.rotation.set(0.06 + (moving ? Math.max(0, -Math.cos(phase)) : 0) * 1.05, 0, 0);
  }
  parts.armL.rotation.set(stride * 0.65, 0, -0.06);
  parts.armR.rotation.set(-stride * 0.65, 0, 0.06);
  parts.elbowL.rotation.set(-0.15 - (moving ? Math.max(0, -stride) : 0) * 0.48, 0, 0);
  parts.elbowR.rotation.set(-0.18 - (moving ? Math.max(0, stride) : 0) * 0.48, 0, 0);
  parts.chest.rotation.set(moving ? 0.05 : 0, stride * 0.07, stride * 0.035);
  parts.head.rotation.x = moving ? -stride * 0.05 : 0;
  body.rotation.z = 0;
  body.rotation.x = 0;
  parts.legL.rotation.z = moving ? -.012 : -.040;
  parts.legR.rotation.z = moving ? .012 : .044;
  parts.head.rotation.z = 0;
  body.scale.set(1, 1, 1);
  if (idle) {
    const lean = levy ? 1 : -1;
    parts.legL.rotation.y = .10;
    parts.legR.rotation.y = -.13;
    parts.armL.rotation.x = lean * .085;
    parts.armR.rotation.x = -lean * .085;
    parts.elbowL.rotation.x = levy ? -.22 : -.34;
    parts.elbowR.rotation.x = levy ? -.26 : -.18;
    parts.chest.rotation.set(.013, lean * .066, lean * .025);
    parts.head.rotation.set(-.018, -lean * .052, -lean * .028);
  } else {
    parts.head.rotation.y = 0;
  }
  if (moving) body.position.y += Math.abs(Math.cos(phase * 2)) * 0.035;
  if (p.react === "up" || p.react === "back") body.userData.spin += dt * (p.react === "up" ? 8 : 5);
  else if (!p.react) body.userData.spin = 0;
  const at = p.actionT || 0;
  const k = Math.sin(Math.min(1, at / 0.18) * Math.PI);
  const move = p.pose || (p.action === "uppercut" || p.action === "downslam" ? p.action : p.action && p.action !== "dash" && p.action !== "taunt" ? "rush" : null);
  const fists = actionPose(body, parts, move, at, k);
  const spin = body.userData.spin || 0;
  if (p.react === "up") {
    body.rotation.x = -0.5 + Math.sin(spin) * 1.05;
    body.rotation.z = Math.sin(spin * 0.8) * 0.7;
    parts.armL.rotation.z = -1.3 + Math.sin(spin * 3) * 0.35;
    parts.armR.rotation.z = 1.3 + Math.sin(spin * 3 + 1) * 0.35;
    parts.armL.rotation.x = -0.6;
    parts.armR.rotation.x = -0.3;
    parts.elbowL.rotation.x = 0.8;
    parts.elbowR.rotation.x = 0.6;
    parts.legL.rotation.x = Math.sin(spin * 4) * 1.1;
    parts.legR.rotation.x = Math.sin(spin * 4 + 2) * 1.1;
    parts.head.rotation.x = 0.7;
    parts.head.rotation.z = Math.sin(spin * 2) * 0.4;
    body.scale.set(0.92, 1.18, 0.92);
  } else if (p.react === "back") {
    body.rotation.x = -Math.min(1.25, spin * 1.4);
    body.rotation.z = Math.sin(spin * 2) * 0.35;
    parts.armL.rotation.x = -2.2;
    parts.armR.rotation.x = -1.9;
    parts.armL.rotation.z = -0.4;
    parts.armR.rotation.z = 0.5;
    parts.elbowL.rotation.x = 0.3;
    parts.elbowR.rotation.x = 0.45;
    parts.legL.rotation.x = 0.9;
    parts.legR.rotation.x = 1.3;
    parts.head.rotation.x = 0.8;
    body.scale.set(1.08, 0.9, 1.08);
  } else if (p.react === "down" || !p.alive) {
    body.rotation.x = -1.48;
    body.position.y = Math.max(body.position.y, 0.12);
    parts.armL.rotation.z = -1.4;
    parts.armR.rotation.z = 1.35;
    parts.armL.rotation.x = 0.3;
    parts.armR.rotation.x = 0.15;
    parts.elbowL.rotation.x = 0.5;
    parts.elbowR.rotation.x = 0.4;
    parts.legL.rotation.z = 0.45;
    parts.legR.rotation.z = -0.5;
    parts.head.rotation.z = 0.55;
    parts.head.rotation.x = 0.4;
    body.scale.set(1.32, 0.48, 1.22);
  } else if (p.react === "getup") {
    const u = Math.min(1, (p.reactT || 0) / 0.42);
    body.rotation.x = -1.2 * u;
    parts.armL.rotation.x = -0.8 * u;
    parts.armR.rotation.x = -0.5 * u;
    parts.elbowL.rotation.x = 0.4 * u;
    parts.elbowR.rotation.x = 0.35 * u;
    body.scale.set(1 + 0.2 * u, 1 - 0.35 * u, 1 + 0.15 * u);
  } else if (p.react === "held") {
    const jolt = Math.sin(now / 45) * 0.06;
    body.rotation.x = 0.18 + jolt;
    parts.armL.rotation.set(0.15, 0, -0.25);
    parts.armR.rotation.set(0.1, 0, 0.3);
    parts.elbowL.rotation.x = -0.1;
    parts.elbowR.rotation.x = -0.1;
    parts.head.rotation.set(0.45, 0, 0.2);
    parts.legL.rotation.x = 0.25;
    parts.legR.rotation.x = -0.1;
    parts.kneeL.rotation.x = 0.5;
    parts.kneeR.rotation.x = 0.35;
  } else if (p.react === "frozen") {
    parts.armL.rotation.set(-0.35, 0, -0.45);
    parts.armR.rotation.set(-0.25, 0, 0.5);
    parts.elbowL.rotation.x = -0.6;
    parts.elbowR.rotation.x = -0.5;
    parts.head.rotation.set(-0.2, 0, 0);
    parts.chest.rotation.set(-0.08, 0, 0);
  }
  // Forearms crossed in an X in front of the face, chin tucked, knees bent.
  if (p.blocking && p.alive && !p.react) {
    parts.armL.rotation.set(-1.2, 0, 0.85);
    parts.armR.rotation.set(-1.1, 0, -0.85);
    parts.elbowL.rotation.x = -1.45;
    parts.elbowR.rotation.x = -1.55;
    handL.rotation.set(0, handL.userData.neutralYaw, 0.35);
    handR.rotation.set(0, handR.userData.neutralYaw, -0.35);
    parts.chest.rotation.set(0.16, 0, 0);
    parts.head.rotation.set(0.2, 0, 0);
    parts.legL.rotation.set(-0.32, 0, -0.13);
    parts.legR.rotation.set(0.18, 0, 0.13);
    parts.kneeL.rotation.x = 0.42;
    parts.kneeR.rotation.x = 0.5;
    body.position.y -= 0.06;
  }
  let fistL = 0;
  let fistR = 0;
  if (p.blocking && p.alive && !p.react) fistL = fistR = 1;
  else if (p.react) fistL = fistR = 0.12;
  else if (fists) [fistL, fistR] = fists;
  // The cutscene-inspired portrait uses the same rig and the same meshes.
  const reference = p.displayPose === "reference";
  parts.head.userData.expression?.(reference);
  if (reference) {
    if (levy) {
      parts.armR.rotation.set(-1.22, -.15, .12);
      parts.elbowR.rotation.x = -1.53;
      handR.rotation.set(-.14, -.18, .13);
      parts.armL.rotation.set(-.79, .29, -.09);
      parts.elbowL.rotation.x = -1.62;
      handL.rotation.set(.06, .30, -.15);
      parts.head.rotation.set(.045, -.06, -.07);
      fistL = .57;
      fistR = .96;
    } else {
      parts.armL.rotation.set(-.68, .59, -.035);
      parts.armR.rotation.set(-.74, -.51, .08);
      parts.elbowL.rotation.x = -1.48;
      parts.elbowR.rotation.x = -1.26;
      parts.head.rotation.set(.16, .08, .025);
      fistL = .83;
      fistR = .77;
    }
  }
  handL.userData.curl(fistL);
  handR.userData.curl(fistR, reference && levy);
  for (const limb of body.userData.limbs) {
    limb.userData.deform();
    limb.userData.fitRobe?.(parts.chest);
  }
}

// Sets the limbs for a move's pose. Returns [left fist, right fist] curl, or null.
function actionPose(body, parts, move, at, k) {
  const pulse = Math.sin(performance.now() / 60);
  switch (move) {
    case "uppercut":
      parts.armR.rotation.x = -2.4 * k;
      parts.elbowR.rotation.x = 0.2;
      parts.chest.rotation.x = -0.4 * k;
      parts.legL.rotation.x = -0.45 * k;
      parts.head.rotation.x = -0.3 * k;
      return [0.3, 1];
    case "downslam": {
      const slam = Math.min(1, at / 0.16);
      parts.armR.rotation.x = 1.2 * slam;
      parts.armL.rotation.x = 1.2 * slam;
      parts.elbowL.rotation.x = 0.25;
      parts.elbowR.rotation.x = 0.25;
      parts.chest.rotation.x = 0.75 * slam;
      return [1, 1];
    }
    case "punch":
    case "punch2": {
      const right = move === "punch";
      const arm = right ? parts.armR : parts.armL;
      const elbow = right ? parts.elbowR : parts.elbowL;
      arm.rotation.x = -1.5 * k;
      elbow.rotation.x = -0.9 * (1 - k);
      parts.chest.rotation.y = (right ? 1 : -1) * 0.35 * k;
      parts.legL.rotation.x = -0.2;
      parts.legR.rotation.x = 0.25;
      return right ? [0.6, 1] : [1, 0.6];
    }
    case "kick": {
      const kk = Math.sin(Math.min(1, at / 0.22) * Math.PI);
      parts.legR.rotation.x = -1.6 * kk;
      parts.kneeR.rotation.x = 0.15;
      parts.chest.rotation.x = -0.25 * kk;
      parts.chest.rotation.y = 0.4 * kk;
      parts.armL.rotation.set(-0.5, 0, -0.6 * kk);
      parts.armR.rotation.set(0.3, 0, 0.5 * kk);
      return [1, 1];
    }
    case "rush": {
      const side = Math.floor(at * 16) % 2;
      const jab = Math.abs(Math.sin(at * 50));
      parts.armL.rotation.x = side ? -1.5 * jab : -0.6;
      parts.armR.rotation.x = side ? -0.6 : -1.5 * jab;
      parts.elbowL.rotation.x = side ? -0.2 : -1.3;
      parts.elbowR.rotation.x = side ? -1.3 : -0.2;
      parts.chest.rotation.y = (side ? -1 : 1) * 0.25;
      parts.chest.rotation.x = 0.15;
      return [1, 1];
    }
    case "cast":
      parts.armR.rotation.set(-1.5, 0, 0.1);
      parts.armL.rotation.set(-1.15, 0, -0.25);
      parts.elbowR.rotation.x = -0.15;
      parts.elbowL.rotation.x = -0.5;
      parts.chest.rotation.set(-0.05, 0.2, 0);
      return [0, 0.2];
    case "charge":
      parts.armL.rotation.set(0.45, 0, -0.55);
      parts.armR.rotation.set(0.45, 0, 0.55);
      parts.elbowL.rotation.x = -1.3;
      parts.elbowR.rotation.x = -1.3;
      parts.chest.rotation.x = 0.22;
      parts.legL.rotation.x = -0.35;
      parts.legR.rotation.x = 0.2;
      parts.kneeL.rotation.x = 0.55;
      parts.kneeR.rotation.x = 0.5;
      body.scale.setScalar(1 + pulse * 0.015);
      return [1, 1];
    case "slide":
      body.rotation.x = -0.45;
      parts.legR.rotation.x = -1.3;
      parts.legL.rotation.x = 0.35;
      parts.kneeL.rotation.x = 1.1;
      parts.armL.rotation.set(-0.9, 0, -0.3);
      parts.armR.rotation.set(-1.2, 0, 0.2);
      return [0, 1];
    case "windup":
      parts.armR.rotation.set(0.9, 0, 0.25);
      parts.elbowR.rotation.x = -1.7;
      parts.armL.rotation.x = -1;
      parts.elbowL.rotation.x = -0.4;
      parts.chest.rotation.y = -0.55;
      parts.legL.rotation.x = -0.35;
      parts.legR.rotation.x = 0.3;
      parts.kneeL.rotation.x = 0.35;
      return [0.4, 1];
    case "slam":
      parts.armL.rotation.set(-0.5, 0, -0.2);
      parts.armR.rotation.set(-0.5, 0, 0.2);
      parts.elbowL.rotation.x = -0.2;
      parts.elbowR.rotation.x = -0.2;
      parts.chest.rotation.x = 0.7;
      parts.kneeL.rotation.x = 0.7;
      parts.kneeR.rotation.x = 0.7;
      parts.legL.rotation.x = -0.5;
      parts.legR.rotation.x = -0.4;
      return [1, 1];
    case "swipe": {
      const sweep = Math.sin(at * 22);
      parts.armR.rotation.set(-1.4, sweep * 0.9, 0.3 + sweep * 0.4);
      parts.elbowR.rotation.x = -0.15;
      parts.armL.rotation.set(-0.6, 0, -0.3);
      parts.chest.rotation.y = sweep * 0.35;
      return [0.6, 0];
    }
    case "clap": {
      const shut = at < 0.5 ? Math.min(1, at / 0.3) : Math.max(0, 1 - (at - 0.5) / 0.15);
      parts.armL.rotation.set(-1.45, 0, 0.35 * shut - 0.5 * (1 - shut));
      parts.armR.rotation.set(-1.45, 0, -0.35 * shut + 0.5 * (1 - shut));
      parts.elbowL.rotation.x = -0.3;
      parts.elbowR.rotation.x = -0.3;
      return [0, 0];
    }
    case "sign":
      parts.armL.rotation.set(-1.05, 0, 0.55);
      parts.armR.rotation.set(-1.05, 0, -0.55);
      parts.elbowL.rotation.x = -1.6;
      parts.elbowR.rotation.x = -1.6;
      parts.head.rotation.x = -0.12;
      parts.chest.rotation.x = -0.05;
      return [0.3, 0.3];
    case "grab":
      parts.armR.rotation.set(-1.55, 0, 0);
      parts.elbowR.rotation.x = 0;
      parts.armL.rotation.set(-0.7, 0, -0.2);
      parts.chest.rotation.y = 0.3;
      return [0.6, 0.1];
    case "counter":
      parts.armR.rotation.set(-1.2, 0, 0.1);
      parts.elbowR.rotation.x = -1.4;
      parts.armL.rotation.set(-0.45, 0, -0.2);
      parts.chest.rotation.y = 0.45;
      parts.legL.rotation.set(-0.35, 0, -0.2);
      parts.legR.rotation.set(0.3, 0, 0.2);
      parts.kneeL.rotation.x = 0.5;
      parts.kneeR.rotation.x = 0.5;
      return [0.8, 0.8];
    case "ult":
      parts.armL.rotation.set(-0.4, 0, -2.1);
      parts.armR.rotation.set(-0.4, 0, 2.1);
      parts.head.rotation.x = -0.3;
      parts.chest.rotation.x = -0.15;
      return [0, 0];
    case "dash":
      parts.chest.rotation.x = 0.4;
      parts.armL.rotation.x = 0.8;
      parts.armR.rotation.x = 0.8;
      return null;
    case "taunt":
      parts.armR.rotation.set(-0.6, 0, 1.2);
      parts.elbowR.rotation.x = -0.4;
      return [0, 0];
    default:
      return null;
  }
}

export function vesselLook(body, p) {
  const parts = body.userData.parts;
  const on = p.kit !== "base" && !!p.kit;
  const hurt = p.react && p.react !== "frozen" && (p.reactT || 0) > 0.04;
  const frozen = p.react === "frozen";
  const look = `${p.kit}/${!!hurt}/${frozen}`;
  if (!hurt && body.userData.look === look) return;
  body.userData.look = look;
  const pulse = hurt ? 0.45 + Math.sin(performance.now() / 40) * 0.35 : 0;
  if (!body.userData.palette) {
    const palette = new Set();
    body.traverse((obj) => {
      if (!obj.isMesh) return;
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (m.userData.outline) continue;
        m.userData.base ??= m.color.getHex();
        palette.add(m);
      }
    });
    body.userData.palette = palette;
  }
  for (const m of body.userData.palette) {
    if (m.emissive) {
      m.emissive.set(hurt ? "#ff4422" : frozen ? "#3d7bff" : "#000000");
      m.emissiveIntensity = hurt ? pulse : frozen ? 0.35 : 0;
    }
    m.color.set(m.userData.base);
    if (hurt) m.color.multiplyScalar(0.88);
  }
  const awake = p.charId === "levy" ? "#bfefff" : "#ff3b3b";
  parts.trim.color.set(on ? awake : parts.trim.userData.base);
  if (parts.trim.emissive) {
    parts.trim.emissive.set(on ? awake : "#000000");
    parts.trim.emissiveIntensity = on ? 0.8 : 0;
  }
}

function queen() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#f4efe4", roughness: 0.45 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.25, 8), mat);
  base.position.y = 0.15;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 1.5, 8), mat);
  body.position.y = 1;
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat);
  crown.position.y = 1.9;
  g.add(base, body, crown);
  return g;
}

function rook() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#d9cbb6", roughness: 0.55 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.25, 6), mat);
  base.position.y = 0.15;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.35, 6), mat);
  body.position.y = 0.95;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 0.28, 6), mat);
  top.position.y = 1.7;
  g.add(base, body, top);
  return g;
}

function knight() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#c9bba6", roughness: 0.5 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.22, 6), mat);
  base.position.y = 0.12;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 0.7), mat);
  neck.position.set(0, 0.8, 0);
  neck.rotation.z = 0.3;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.7), mat);
  head.position.set(0.15, 1.35, 0.15);
  g.add(base, neck, head);
  return g;
}