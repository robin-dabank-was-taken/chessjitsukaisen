import * as THREE from "three";
import { SQUARE } from "./arena.js";

const HALF = 20; // the floor texture runs from -20 to 20 on both axes

// Centre of the floor square that contains v.
export function snapSquare(v) {
  return -HALF + (Math.floor((v + HALF) / SQUARE) + 0.5) * SQUARE;
}

function glow(color, opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.9,
    roughness: 0.35,
    transparent: opacity < 1,
    opacity,
  });
}

function lathe(points, mat) {
  return new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 18), mat);
}

export function makePiece(kind, color, opacity = 1) {
  const mat = glow(color, opacity);
  const g = new THREE.Group();
  const base = lathe([[0, 0], [0.42, 0], [0.42, 0.08], [0.32, 0.16], [0, 0.16]], mat);
  g.add(base);
  if (kind === "pawn") {
    g.add(lathe([[0, 0.16], [0.24, 0.16], [0.13, 0.5], [0.18, 0.56], [0, 0.56]], mat));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), mat);
    head.position.y = 0.7;
    g.add(head);
  } else if (kind === "bishop") {
    g.add(lathe([[0, 0.16], [0.26, 0.16], [0.12, 0.7], [0.2, 0.76], [0, 0.76]], mat));
    const mitre = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), mat);
    mitre.scale.y = 1.45;
    mitre.position.y = 0.98;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat);
    tip.position.y = 1.26;
    g.add(mitre, tip);
  } else if (kind === "rook") {
    g.add(lathe([[0, 0.16], [0.3, 0.16], [0.24, 0.7], [0.32, 0.74], [0.32, 0.92], [0, 0.92]], mat));
    for (let i = 0; i < 4; i++) {
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), mat);
      const a = (i / 4) * Math.PI * 2;
      merlon.position.set(Math.cos(a) * 0.22, 0.99, Math.sin(a) * 0.22);
      g.add(merlon);
    }
  } else if (kind === "queen") {
    g.add(lathe([[0, 0.16], [0.3, 0.16], [0.12, 0.9], [0.24, 0.98], [0.2, 1.08], [0, 1.08]], mat));
    for (let i = 0; i < 6; i++) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat);
      const a = (i / 6) * Math.PI * 2;
      bead.position.set(Math.cos(a) * 0.2, 1.14, Math.sin(a) * 0.2);
      g.add(bead);
    }
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat);
    orb.position.y = 1.24;
    g.add(orb);
  } else {
    g.add(lathe([[0, 0.16], [0.28, 0.16], [0.22, 0.34], [0, 0.34]], mat));
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.56, 0.36), mat);
    neck.position.set(0, 0.6, -0.02);
    neck.rotation.x = -0.25;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.5), mat);
    head.position.set(0, 0.86, 0.12);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), mat);
    ear.position.set(0, 1.04, -0.02);
    g.add(neck, head, ear);
  }
  g.userData.mat = mat;
  return g;
}

const SHOTS = {
  rook: { piece: "rook", color: "#ff5a3c", scale: 1.4 },
  pawn: { piece: "pawn", color: "#ff3b2f", scale: 2 },
  queen: { piece: "queen", color: "#b46cff", scale: 3.2 },
  bishop: { piece: "bishop", color: "#ffd166", scale: 1.5 },
  knight: { piece: "knight", color: "#79c7ff", scale: 1.3 },
};

export function createFx(scene) {
  const live = [];
  const zones = new Map();
  const shots = new Map();
  const squareGeo = new THREE.PlaneGeometry(SQUARE * 0.94, SQUARE * 0.94);
  squareGeo.rotateX(-Math.PI / 2);
  let players = [];

  function drop(obj) {
    scene.remove(obj);
    obj.traverse((o) => {
      if (!o.isMesh) return;
      if (o.geometry !== squareGeo) o.geometry.dispose();
      o.material.dispose();
    });
  }

  function add(obj, life, update) {
    scene.add(obj);
    live.push({ obj, life, max: life, update });
  }

  function litSquare(x, z, color, life = 0.7, delay = 0) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const sq = new THREE.Mesh(squareGeo, mat);
    sq.position.set(snapSquare(x), 0.03, snapSquare(z));
    add(sq, life + delay, (age) => {
      const u = Math.max(0, age - delay) / life;
      mat.opacity = age < delay ? 0 : 0.85 * (1 - u);
    });
  }

  function squaresAlong(x1, z1, x2, z2, color, pair) {
    if (pair) {
      litSquare(x1, z1, color, 0.8);
      litSquare(x2, z2, color, 0.8, 0.05);
      return;
    }
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.ceil(len / SQUARE));
    const seen = new Set();
    for (let i = 0; i <= n; i++) {
      const x = x1 + ((x2 - x1) * i) / n;
      const z = z1 + ((z2 - z1) * i) / n;
      const key = `${snapSquare(x)},${snapSquare(z)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      litSquare(x, z, color, 0.6, i * 0.025);
    }
  }

  function squaresIn(x, z, r, color, life = 0.7) {
    for (let gx = snapSquare(x - r); gx <= x + r; gx += SQUARE) {
      for (let gz = snapSquare(z - r); gz <= z + r; gz += SQUARE) {
        const d = Math.hypot(gx - x, gz - z);
        if (d <= r) litSquare(gx, gz, color, life, d * 0.03);
      }
    }
  }

  function ring(x, z, r, color, life = 0.5) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.06, z);
    add(mesh, life, (age) => {
      const u = age / life;
      mesh.scale.setScalar(0.2 + u * r);
      mat.opacity = 0.9 * (1 - u);
    });
  }

  function event(ev) {
    if (ev.kind === "squares") squaresAlong(ev.x1, ev.z1, ev.x2, ev.z2, ev.color, ev.pair);
    else if (ev.kind === "piece") {
      const pc = makePiece(ev.piece, ev.color, ev.ghost ? 0.5 : 1);
      pc.position.set(snapSquare(ev.x), 0, snapSquare(ev.z));
      const life = ev.pop ? 0.5 : 0.7;
      add(pc, life, (age) => {
        const u = age / life;
        if (ev.drop) pc.position.y = Math.max(0, 4 * (1 - u * 3));
        else if (ev.hop) pc.position.y = Math.sin(Math.min(1, u * 1.6) * Math.PI) * 1.6;
        else if (ev.pop) {
          pc.position.y = 1.2 + u * 1.4;
          pc.rotation.y += 0.2;
        }
        pc.userData.mat.opacity = 1 - u;
        pc.userData.mat.transparent = true;
      });
      if (ev.drop) litSquare(ev.x, ev.z, ev.color, 0.8, 0.2);
    } else if (ev.kind === "burst") {
      ring(ev.x, ev.z, ev.r, ev.color, 0.45);
      squaresIn(ev.x, ev.z, ev.r, ev.color, ev.cracks ? 1 : 0.6);
    } else if (ev.kind === "double") {
      for (const [piece, side] of [["bishop", -1], ["rook", 1]]) {
        const pc = makePiece(piece, "#79c7ff");
        pc.position.set(ev.x + side * 1.4, 0, ev.z);
        add(pc, 0.55, (age) => {
          pc.position.x = ev.x + side * 1.4 * (1 - age / 0.55);
          pc.position.y = age * 2;
          pc.userData.mat.transparent = true;
          pc.userData.mat.opacity = 1 - age / 0.55;
        });
      }
    } else if (ev.kind === "flash") {
      const mat = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.9 });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), mat);
      ball.position.set(ev.x, ev.y, ev.z);
      add(ball, 0.25, (age) => {
        ball.scale.setScalar(1 + age * 6);
        mat.color.set(Math.floor(age * 40) % 2 ? "#ff2a2a" : "#000000");
        mat.opacity = 0.9 * (1 - age / 0.25);
      });
    } else if (ev.kind === "merge") {
      const blue = makePiece("pawn", "#5aa9ff");
      const red = makePiece("pawn", "#ff3b2f");
      const owner = ev.owner;
      for (const [pc, side] of [[blue, -1], [red, 1]]) {
        add(pc, 1.5, (age) => {
          const p = players.find((q) => q.id === owner);
          if (!p) return;
          const u = Math.min(1, age / 1.5);
          const yaw = p.yaw + side * (1 - u) * 1.4;
          const r = 1.8 * (1 - u) + 0.6;
          pc.position.set(p.x + Math.sin(yaw) * r, p.y + 1 + u * 0.6, p.z + Math.cos(yaw) * r);
          pc.rotation.y += 0.15;
        });
      }
    } else if (ev.kind === "takeback") {
      ring(ev.x, ev.z, 1.6, "#e6c15a", 0.3);
    }
  }

  function zoneObject(z) {
    const g = new THREE.Group();
    g.position.set(z.x, 0, z.z);
    if (z.kind === "vortex") {
      const mat = glow("#5aa9ff", 0.55);
      for (let i = 0; i < 3; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.9 + i * 0.7, 0.07, 8, 40), mat);
        t.rotation.x = Math.PI / 2;
        t.position.y = 1.4;
        t.userData.spin = (i % 2 ? -1 : 1) * (5 - i);
        g.add(t);
      }
      const core = makePiece("knight", "#9fd4ff");
      core.position.y = 0.9;
      core.userData.spin = 6;
      g.add(core);
    } else if (z.kind === "orb") {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 14), glow("#5aa9ff", 0.85));
      orb.position.y = 1.3;
      orb.userData.bob = true;
      g.add(orb);
    } else if (z.kind === "nuke") {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), glow("#b46cff", 0.6));
      orb.position.y = 1.2;
      orb.userData.grow = true;
      g.add(orb);
    } else if (z.kind === "infinite" || z.kind === "castle") {
      const blue = z.kind === "infinite";
      const color = blue ? "#3d7bff" : "#d92b2b";
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(z.r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: blue ? "#0b1030" : "#2a0606", transparent: true, opacity: 0.35, side: THREE.BackSide, depthWrite: false })
      );
      g.add(dome);
      const edge = new THREE.Mesh(
        new THREE.RingGeometry(z.r - 0.2, z.r, 64),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      edge.rotation.x = -Math.PI / 2;
      edge.position.y = 0.05;
      g.add(edge);
      const count = blue ? 8 : 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const pc = makePiece(blue ? ["rook", "bishop", "knight", "queen"][i % 4] : "rook", color);
        pc.scale.setScalar(blue ? 1.3 : 1.6);
        pc.position.set(Math.cos(a) * (z.r - 0.8), 0, Math.sin(a) * (z.r - 0.8));
        g.add(pc);
      }
      if (blue) {
        for (let i = 0; i < 5; i++) {
          const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, z.r * 1.1), new THREE.MeshBasicMaterial({ color: "#7ef0ff", transparent: true, opacity: 0.7 }));
          arrow.position.y = 0.08;
          arrow.rotation.y = (i / 5) * Math.PI;
          arrow.userData.spin = 0.3;
          g.add(arrow);
        }
      }
      g.userData.lit = { color, r: z.r, next: 0 };
    } else if (z.kind === "pillar") {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(z.r * 0.6, z.r, 7, 32, 1, true), glow("#ffd166", 0.55));
      col.position.y = 3.5;
      col.userData.rise = true;
      g.add(col);
    }
    scene.add(g);
    return g;
  }

  function syncZones(list, dt) {
    const seen = new Set();
    for (const z of list) {
      seen.add(z.id);
      let g = zones.get(z.id);
      if (!g) {
        g = zoneObject(z);
        zones.set(z.id, g);
      }
      g.position.x = z.x;
      g.position.z = z.z;
      const u = Math.min(1, z.t / Math.max(0.01, z.life));
      for (const c of g.children) {
        if (c.userData.spin) c.rotation.y += c.userData.spin * dt;
        if (c.userData.bob) c.position.y = 1.3 + Math.sin(performance.now() / 180) * 0.15;
        if (c.userData.grow) c.scale.setScalar(0.5 + u * 3 + Math.sin(performance.now() / 50) * 0.15);
        if (c.userData.rise) c.scale.y = Math.min(1, u * 4);
      }
      const lit = g.userData.lit;
      if (lit) {
        lit.next -= dt;
        if (lit.next <= 0) {
          lit.next = 0.35;
          for (let i = 0; i < 6; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * lit.r;
            litSquare(z.x + Math.cos(a) * r, z.z + Math.sin(a) * r, lit.color, 0.6);
          }
        }
      }
    }
    for (const [id, g] of zones) {
      if (seen.has(id)) continue;
      drop(g);
      zones.delete(id);
    }
  }

  function syncShots(list) {
    const want = new Map();
    list.forEach((pr, i) => want.set(`${pr.kind}:${i}`, pr));
    for (const [key, obj] of shots) {
      if (!want.has(key)) {
        drop(obj);
        shots.delete(key);
      }
    }
    for (const [key, pr] of want) {
      let obj = shots.get(key);
      if (!obj) {
        const look = SHOTS[pr.kind] || SHOTS.knight;
        obj = makePiece(look.piece, look.color);
        obj.scale.setScalar(look.scale);
        scene.add(obj);
        shots.set(key, obj);
      }
      obj.position.set(pr.x, Math.max(0, pr.y - 0.6), pr.z);
      obj.rotation.y = pr.yaw;
    }
  }

  return {
    event,
    sync(snap, dt) {
      players = snap?.players || [];
      syncZones(snap?.zones || [], dt);
      syncShots(snap?.projectiles || []);
      for (const fx of live) {
        fx.age = (fx.age || 0) + dt;
        fx.update?.(fx.age);
        if (fx.age >= fx.max) drop(fx.obj);
      }
      for (let i = live.length - 1; i >= 0; i--) if (live[i].age >= live[i].max) live.splice(i, 1);
    },
  };
}
