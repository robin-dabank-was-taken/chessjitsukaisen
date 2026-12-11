import * as THREE from "three";
import { ink } from "./fighter-body.js";

const mix = THREE.MathUtils.lerp;
const tau = Math.PI * 2;

function handSurface(rows, sides, material) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(rows * sides * 3), 3);
  const index = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * sides + s, b = r * sides + (s + 1) % sides;
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  geometry.setIndex(index);
  geometry.setAttribute("position", position);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  ink(mesh, .0013, "#4a2f36");
  return mesh;
}

function digit(skin, nail, lengths, radius, thumb = false) {
  const group = new THREE.Group();
  const sides = 10, rows = 22;
  const mesh = handSurface(rows, sides, skin);
  mesh.frustumCulled = false;
  const nailMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), nail);
  nailMesh.scale.set(radius * .63, radius * .88, radius * .16);
  group.add(mesh, nailMesh);
  const sum = lengths.reduce((a, b) => a + b);
  const nextJoint = lengths[0] / sum;
  const lastJoint = (lengths[0] + lengths[1]) / sum;
  const position = mesh.geometry.attributes.position;
  position.setUsage(THREE.DynamicDrawUsage);
  let prev;
  group.userData.bend = (amount) => {
    if (prev === amount) return;
    prev = amount;
    const root = mix(thumb ? .07 : .21, thumb ? .64 : 1.15, amount);
    const mid = mix(.16, thumb ? .84 : 1.48, amount);
    const end = lengths.length > 2 ? mix(.13, .80, amount) : 0;
    let y = radius * .32, z = 0;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const angle = root
        + mid * THREE.MathUtils.smoothstep(t, nextJoint - .11, nextJoint + .11)
        + end * THREE.MathUtils.smoothstep(t, lastJoint - .095, lastJoint + .095);
      const sine = Math.sin(angle), cosine = Math.cos(angle);
      if (r > 0) {
        y -= cosine * (sum + radius * .32) / (rows - 1);
        z -= sine * (sum + radius * .32) / (rows - 1);
      }
      const tip = 1 - .994 * THREE.MathUtils.smoothstep(t, .88, 1);
      const knuckle = Math.exp(-(((t - nextJoint) / .064) ** 2));
      const width = radius * mix(1, .72, t) * (1 + .11 * knuckle) * tip;
      for (let s = 0; s < sides; s++) {
        const a = tau * s / sides;
        const depth = Math.sin(a) * width * .84;
        position.setXYZ(r * sides + s, Math.cos(a) * width, y - sine * depth, z + cosine * depth);
      }
      if (r === rows - 4) {
        nailMesh.position.set(0, y - sine * width * .78, z + cosine * width * .78);
        nailMesh.rotation.x = angle;
      }
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
  return group;
}

export function makeHand(skin, side) {
  const hand = new THREE.Group();
  const nail = skin.clone();
  nail.onBeforeCompile = skin.onBeforeCompile;
  nail.customProgramCacheKey = skin.customProgramCacheKey;
  nail.color.offsetHSL(-.025, -.08, .11);
  const profile = [
    [.013,.024,.016,0],[.001,.026,.018,0],[-.015,.026,.019,0],
    [-.031,.033,.021,.005],[-.049,.039,.020,.002],[-.065,.038,.016,-.001],
    [-.076,.034,.013,-.002],[-.084,.025,.010,-.003],[-.087,.004,.004,-.003],
  ];
  const palm = handSurface(profile.length, 20, skin);
  const position = palm.geometry.attributes.position;
  for (const [r, [y, width, depth, offset]] of profile.entries()) {
    for (let s = 0; s < 20; s++) {
      const a = tau * s / 20;
      const x = Math.cos(a);
      position.setXYZ(r * 20 + s, side * offset + x * width, y + x * side * .004,
        Math.sin(a) * depth + Math.max(0, -x * side) * .0035);
    }
  }
  palm.geometry.computeVertexNormals();
  hand.add(palm);

  const specs = [
    [.025, -.073, -.13, [.032, .021, .016], .0090],
    [.008, -.079, -.045, [.036, .023, .017], .0091],
    [-.010, -.079, .055, [.032, .021, .016], .0087],
    [-.026, -.071, .17, [.025, .017, .013], .0075],
  ];
  const fingers = specs.map(([x, y, spread, lengths, radius], i) => {
    const finger = digit(skin, nail, lengths, radius);
    finger.position.set(x * side, y, i === 3 ? -.001 : .002);
    finger.userData.spread = spread * side;
    hand.add(finger);
    return finger;
  });
  const thumb = digit(skin, nail, [.028, .023], .011, true);
  thumb.position.set(side * .029, -.032, -.005);
  hand.add(thumb);

  hand.userData.curl = (amount, sign = false) => {
    fingers.forEach((finger, i) => {
      const closed = sign && i < 2 ? .015 : amount;
      finger.rotation.z = finger.userData.spread * (sign && i < 2 ? .57 : 1 - closed * .88);
      finger.userData.bend(mix([.07, .10, .17, .24][i], 1, closed));
    });
    thumb.rotation.set(.16 + amount * .44, side * (.36 + .42 * amount), side * (.84 - amount * .49));
    thumb.userData.bend(.22 + amount * .78);
  };
  hand.userData.curl(0);
  return hand;
}
