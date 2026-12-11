import * as THREE from "three";

const mix = THREE.MathUtils.lerp;
const tau = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// y, half-width, front plane, back plane. The origin is at the chin.
const LEVY = [
  [-.006, .001, .074, .073], [-.001, .027, .088, .026], [.010, .048, .098, -.019],
  [.040, .075, .101, -.047], [.077, .096, .103, -.074],
  [.120, .114, .102, -.097], [.165, .118, .102, -.110],
  [.206, .120, .104, -.113], [.244, .111, .088, -.106],
  [.276, .083, .064, -.081], [.296, .028, .014, -.044],
  [.300, .001, -.017, -.020],
];
const HIKARU = [
  // An oval face: full cheeks that round into a soft jaw and chin.
  [-.004, .001, .072, .071], [.001, .040, .089, .019], [.012, .062, .103, -.028],
  [.038, .092, .107, -.054], [.072, .117, .105, -.080],
  [.120, .132, .107, -.103], [.170, .136, .106, -.122],
  [.210, .128, .108, -.123], [.247, .116, .090, -.111],
  [.278, .082, .063, -.080], [.296, .026, .012, -.041],
  [.300, .001, -.013, -.017],
];

function gaussian(v, width) {
  return Math.exp(-((v / width) ** 2));
}

// Remap the sculpt and accessories together. The original drawing coordinates
// remain the UV anchors, so a change to the cheek or brow also moves its art.
// Each guide is [original y, new y, width multiplier].
const anatomy = {
  levy: [
    [-.006,-.007,.97], [.047,.046,1.002], [.079,.075,.994],
    [.110,.108,1.009], [.165,.164,1.025], [.194,.193,1.025],
    [.238,.238,1.013], [.300,.299,1.008], [.405,.399,1.0],
  ],
  hikaru: [
    [-.006,-.009,.91], [.035,.030,.907], [.075,.072,.914],
    [.109,.111,.92], [.161,.169,.938], [.196,.203,.951],
    [.229,.237,.96], [.300,.308,.96], [.36,.365,.96],
  ],
};

function reshape(levy, v) {
  const rows = levy ? anatomy.levy : anatomy.hikaru;
  const y = v.y;
  let j = rows.findIndex(([from]) => from > y);
  if (j === -1) j = rows.length - 1;
  j = Math.max(1, j);
  const a = rows[j - 1], b = rows[j];
  const p = rows[Math.max(0, j - 2)], q = rows[Math.min(rows.length - 1, j + 1)];
  const span = b[0] - a[0];
  const t = THREE.MathUtils.clamp((y - a[0]) / span, 0, 1);
  const blend = t * t * (3 - 2 * t);
  function hermite(k) {
    const first = (b[k] - p[k]) / (b[0] - p[0]);
    const last = (q[k] - a[k]) / (q[0] - a[0]);
    return mix(a[k], b[k], blend) + span * t * (1 - t) * (first * (1 - t) - last * t);
  }
  v.y = hermite(1) + y - mix(a[0], b[0], t);
  v.x *= hermite(2);
  if (!levy) {
    // Keep the nose and chin legible in profile while tapering the cheek mass.
    const face = THREE.MathUtils.smoothstep(v.z, .018, .095);
    v.z += face * (.005 * gaussian(y - .124, .074) * gaussian(v.x, .038)
      + .0035 * gaussian(y - .016, .025));
  }
  return v;
}

function headPoint(levy, y, angle) {
  const rows = levy ? LEVY : HIKARU;
  const i = Math.max(0, Math.min(rows.length - 2, rows.findIndex((r) => r[0] > y) - 1));
  const j = y >= rows.at(-1)[0] ? rows.length - 2 : i;
  const a = rows[j];
  const b = rows[j + 1];
  const t = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const prev = rows[Math.max(0, j - 1)];
  const next = rows[Math.min(rows.length - 1, j + 2)];
  const span = b[0] - a[0];
  const sample = (k) => {
    const m0 = ((b[k] - prev[k]) / (b[0] - prev[0])) * span;
    const m1 = ((next[k] - a[k]) / (next[0] - a[0])) * span;
    const h = t * t * (3 - 2 * t);
    return THREE.MathUtils.clamp(mix(a[k], b[k], h) + t * (1 - t) * (m0 * (1 - t) - m1 * t),
      Math.min(a[k], b[k]), Math.max(a[k], b[k]));
  };
  const cosine = Math.cos(angle);
  const x = sample(1) * Math.sin(angle);
  const front = sample(2);
  const back = sample(3);
  const center = mix(front, back, .51);
  let z = center + Math.sign(cosine) * Math.abs(cosine) ** (cosine > 0 ? .59 : .91)
    * (cosine > 0 ? front - center : center - back);
  if (cosine > 0) {
    const ax = Math.abs(x);
    z += cosine * (
      -.014 * gaussian(ax - .052, .044) * gaussian(y - .165, .021) +
      (levy ? .009 : .013) * gaussian(ax - .071, .035) * gaussian(y - .128, .023) +
      .007 * gaussian(ax - .052, .051) * gaussian(y - .195, .017) +
      // Profile line: a shallow bridge, the tip as the furthest point, lips
      // tucked behind the nose-to-chin line and a chin that comes forward.
      (levy ? .017 : .018) * gaussian(x, levy ? .013 : .015) * gaussian(y - .138, .036) +
      (levy ? .030 : .026) * gaussian(x, levy ? .016 : .018) * gaussian(y - .106, .018) +
      .007 * gaussian(ax - .016, .009) * gaussian(y - .100, .010) -
      .003 * gaussian(x, .050) * gaussian(y - (levy ? .080 : .088), .011) +
      .005 * gaussian(x, .040) * gaussian(y - (levy ? .057 : .070), .014) -
      .003 * gaussian(x, .040) * gaussian(y - (levy ? .036 : .046), .010) +
      (levy ? .006 : .005) * gaussian(x, .045) * gaussian(y - .016, .019)
    );
  }
  return V(x, y, z);
}

function addGrid(out, across, rows) {
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < across - 1; c++) {
      const a = r * across + c;
      out.push(a, a + 1, a + across, a + 1, a + across + 1, a + across);
    }
  }
}

function meshData(points, indices, uv, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  if (uv) geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (colors) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function contour(mesh, color, width) {
  const ink = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, toneMapped: false });
  ink.userData.outline = true;
  ink.customProgramCacheKey = () => `head-ink/${width}`;
  ink.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>",
      `vec3 transformed = vec3(position + normalize(normal) * ${width});`);
  };
  mesh.add(new THREE.Mesh(mesh.geometry, ink));
}

function profileGeometry(levy) {
  const n = 96, levels = 76;
  const positions = [], uv = [], indices = [];
  for (let r = 0; r <= levels; r++) {
    const y = mix(-.006, .300, r / levels);
    for (let c = 0; c <= n; c++) {
      const angle = -Math.PI + tau * (c / n);
      const v = headPoint(levy, y, angle);
      // The face is painted into the vertex UVs of the head, not floating over it.
      // Beyond the temples switch to the blank side strip of the same atlas.
      const edge = THREE.MathUtils.smoothstep(Math.abs(angle), 1.22, 1.62);
      uv.push(
        (mix(v.x * 1000, Math.sign(angle) * 157, edge) + 160) / 320,
        (y * 1000 + 26) / 332
      );
      reshape(levy, v);
      positions.push(v.x, v.y, v.z);
    }
  }
  addGrid(indices, n + 1, levels + 1);
  const geo = meshData(positions, indices, uv);
  const normals = geo.attributes.normal;
  const lighting = [];
  const actual = new THREE.Vector3(), plane = new THREE.Vector3();
  for (let r = 0; r <= levels; r++) {
    const y = mix(-.006, .300, r / levels);
    for (let c = 0; c <= n; c++) {
      const angle = -Math.PI + tau * c / n;
      actual.fromBufferAttribute(normals, r * (n + 1) + c);
      const front = Math.max(0, Math.cos(angle));
      const brow = gaussian(y - .17, .050);
      const cheek = gaussian(y - .112, .046) * gaussian(Math.abs(angle) - .59, .29);
      const tips = THREE.MathUtils.smoothstep(Math.abs(angle), 0, .87);
      // Smooth the light-facing eye socket and cheeks without flattening the
      // real mesh. The bridge and the jaw preserve more of their sculpted normals.
      plane.set(Math.sin(angle) * (.73 + .20 * tips),
        -.07 - .61 * (1 - THREE.MathUtils.smoothstep(y, .018, .083)),
        Math.cos(angle)).normalize();
      const noseTip = gaussian(y - .105, .02) * gaussian(angle, .24);
      actual.lerp(plane, .19 + .52 * front * brow * (.45 + .55 * tips) + .24 * noseTip + .25 * cheek).normalize();
      lighting.push(actual.x, actual.y, actual.z);
    }
  }
  geo.setAttribute("faceLight", new THREE.Float32BufferAttribute(lighting, 3));
  return geo;
}

function fill(g, color, path) {
  g.fillStyle = color;
  g.fill(new Path2D(path));
}

function stroke(g, color, width, path) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke(new Path2D(path));
}

function ellipse(g, x, y, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, tau);
  g.fill();
}

function eye(g, levy, sign, smile) {
  g.save();
  g.scale(sign, 1);
  if (smile) {
    fill(g, "#51434a", "M17 131 Q32 114 60 118 Q78 120 90 132 Q68 124 55 124 Q34 122 17 131Z");
    stroke(g, "#725b61", 1.65, "M22 133 Q49 126 78 136 L68 130 M29 118 Q53 111 74 119");
    g.restore();
    return;
  }
  // Taller openings set closer together: about one eye-width apart.
  const squash = levy ? 1.16 : 1.07;
  g.translate(levy ? .5 : 1.2, 128 * (1 - squash));
  g.scale(levy ? .95 : .985, squash);
  // Hikaru's eyes are level, calm almonds rather than a slanted glare.
  const shape = new Path2D(levy
    ? "M20 130 Q39 114 66 114 Q83 112 97 113 Q89 131 68 139 Q43 148 20 130Z"
    : "M22 130 Q42 116 68 115 Q86 114 100 120 Q93 132 76 138 Q48 144 22 130Z");
  g.fillStyle = levy ? "#fff8f1" : "#fff0e6";
  g.fill(shape);
  g.strokeStyle = levy ? "#75525e" : "#62303c";
  g.lineWidth = levy ? 1.15 : 1.55;
  g.stroke(shape);
  g.save();
  g.clip(shape);
  fill(g, levy ? "#c0adbe" : "#c59597", "M17 112 Q61 103 106 103 L105 117 Q58 119 20 133Z");
  const iy = levy ? 126 : 124;
  const ix = levy ? 56.5 : 59.5;
  ellipse(g, ix, iy, levy ? 14.6 : 12.4, 14.4, levy ? "#1c7696" : "#54212c");
  const iris = g.createLinearGradient(0, iy - 10, 0, iy + 14);
  iris.addColorStop(0, levy ? "#27a5d3" : "#7c1630");
  iris.addColorStop(.55, levy ? "#58e0f4" : "#e03a4f");
  iris.addColorStop(1, levy ? "#cdfffb" : "#ff8f7c");
  ellipse(g, ix, iy + 1, levy ? 12.8 : 10.8, 12.4, iris);
  stroke(g, levy ? "#e4fffd" : "#ffb78d", 1.35, `M${ix - 7} ${iy + 6} q7 5 14 0`);
  // A full pupil and a large catchlight keep the gaze from looking fixed.
  ellipse(g, ix, iy + 1, levy ? 5.4 : 5, levy ? 6.6 : 6.8, levy ? "#0d4d70" : "#281826");
  ellipse(g, ix + sign * 5.2, iy - 5, levy ? 4.3 : 3.6, levy ? 3.7 : 3.1, "#fffdf2");
  ellipse(g, ix - sign * 5, iy + 7, 1.55, 1.4, levy ? "#d9fff0" : "#f68d85");
  g.restore();
  fill(g, levy ? "#453039" : "#331d28", levy
    ? "M18 132 Q38 114 63 110 Q82 108 95 110 L104 105 L99 113 L94 120 Q82 116 71 116 Q45 115 18 132Z"
    : "M19 133 L30 124 Q48 113 68 112 Q88 111 103 118 L105 123 Q88 117 70 117 Q44 118 25 133Z");
  stroke(g, levy ? "#84545c" : "#8a4646", 1.7, levy
    ? "M29 135 Q48 147 69 139 Q80 135 85 129"
    : "M32 137 Q52 145 74 139 Q86 134 92 128");
  stroke(g, levy ? "#ae7679" : "#b46962", 1.35,
    levy ? "M30 117 Q48 104 70 106 M55 146 Q68 146 76 142"
      : "M32 116 Q50 105 72 106");
  // Thick, nearly straight brows with a slight arch.
  fill(g, levy ? "#71636f" : "#241c22", levy
    ? "M16 113 L39 98 Q68 90 96 98 L98 102 Q64 95 43 103 L22 116Z"
    : "M17 103 L36 97 Q70 92 105 99 L101 105 Q70 100 40 105 L22 110Z");
  g.restore();
}

const faceMaps = new Map();
function faceMap(levy, smile = false) {
  const key = `${levy}/${smile}`;
  if (faceMaps.has(key)) return faceMaps.get(key);
  const c = document.createElement("canvas");
  c.width = 960;
  c.height = 996;
  const g = c.getContext("2d");
  g.scale(3, 3);
  // Coordinates use millimetres centred on the face, top to bottom.
  g.translate(160, 16);
  g.lineCap = g.lineJoin = "round";
  const skinTone = g.createLinearGradient(0, 0, 0, 308);
  skinTone.addColorStop(0, levy ? "#f0d7cc" : "#e9b38e");
  skinTone.addColorStop(.47, levy ? "#f9e6d6" : "#f2c5a0");
  skinTone.addColorStop(1, levy ? "#f6dfd0" : "#efbc99");
  g.fillStyle = skinTone;
  g.fillRect(-160, -16, 320, 332);
  fill(g, levy ? "#dec1c3" : "#d79b91", levy
    ? "M-159 -16 H159 L159 103 Q134 95 108 113 L88 102 L72 109 L63 96 Q52 108 36 111 L28 100 L7 117 L-1 104 Q-26 113 -41 115 L-37 102 Q-65 114 -88 109 L-110 126 L-125 116 L-159 114Z"
    // A thin cast shadow that follows his arched hairline.
    : "M-159 -16 H159 V118 Q122 100 98 78 Q62 52 0 47 Q-62 52 -98 78 Q-122 100 -159 118Z");
  for (const sign of [-1, 1]) {
    g.save();
    g.scale(sign, 1);
    // Only the temple recedes; the cheek plane stays one clean fill.
    fill(g, levy ? "#ecd0cb" : "#e5ac99", "M161 100 L126 102 Q120 150 124 200 Q138 236 161 252Z");
    g.restore();
  }
  fill(g, levy ? "#e6bfb0" : "#d1a185", levy
    ? smile ? "M5 153 L8 173 L17 185 L7 194 L-7 191 L-13 186 L2 187 L6 181Z"
      : "M-15 181 L-3 189 L11 183 L6 195 L-9 195Z"
    // The nose is a short wedge and two ticks, not a modelled bridge.
    : "M6 164 Q9 174 15 181 L19 187 L14 193 L4 196 L-6 194 L-12 189 L3 190 L9 183 Q7 174 6 164Z");
  stroke(g, levy ? "#9b6b62" : "#8a5750", levy ? 1.38 : 1.5,
    // Levy's long, prominent nose: a full bridge line and wide nostrils.
    levy ? "M5 138 Q9 162 11 177 Q10 186 3 189 M-15 187 q5 -5 10 0 M6 190 q7 -7 13 -1"
      : "M5 152 Q6 166 3 172 M-12 189 q4 -4 8 0 M6 192 q6 -6 10 -2");

  if (levy) {
    fill(g, "#e2bdbb",
      "M158 178 L116 169 Q104 197 91 217 L74 242 Q53 273 18 287 L-9 288 Q-33 281 -55 266 L-59 274 L-43 295 L-19 315 H159Z");
    fill(g, "#dcb3ac", "M-19 251 L-5 255 L14 251 Q4 262 -7 259Z");
  } else {
    // A trimmed strap along the jaw that meets the goatee, leaving the cheeks
    // clear. One flat fill with a single darker tone under the chin.
    const half = "M0 205 L21 204 Q37 206 44 215 L47 232 Q51 243 60 242 Q85 235 101 211 Q113 189 117 160 L120 139 L154 129 V315 H0Z";
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      fill(g, "#4a3b40", half);
      g.clip(new Path2D(half));
      fill(g, "#35292f", "M-2 286 Q34 282 62 262 Q98 238 154 214 V315 H-2Z");
      stroke(g, "#2c2228", 1.5, "M44 215 L47 232 Q51 243 60 242 Q85 235 101 211 Q113 189 117 160 L120 139");
      g.restore();
    }
  }
  // A small mouth drawn as one line. Only Hikaru keeps a lip tone, so the
  // line still reads between the moustache and the goatee.
  g.save();
  g.scale(levy ? .95 : .88, 1);
  if (!levy) fill(g, "#d39a80", "M-36 220 Q-16 214 -8 214 L0 215 Q16 214 35 219 Q22 225 3 226 Q-17 226 -36 220Z");
  // Levy's trademark wide, confident smirk, lifting higher on one side.
  stroke(g, levy ? "#674e4f" : "#633936", levy ? 2.1 : 2.4, levy
    ? smile ? "M-40 231 Q-19 241 -3 241 M4 241 Q25 240 38 232"
      : "M-40 228 Q-26 241 -3 240 Q19 241 40 224 M40 224 l4 -3"
    : "M-36 223 Q-17 218 -5 219 Q12 216 27 220 L36 221");
  if (levy) stroke(g, "#e8c4b5", 1.6, "M-9 246 Q2 248 13 245");
  g.restore();
  if (!levy) {
    // Sukuna's vessel marks: two short stripes under each eye.
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      fill(g, "#7d2232", "M38 153 Q64 148 92 146 L91 150 Q64 153 40 157Z");
      fill(g, "#7d2232", "M44 163 Q66 159 88 157 L87 161 Q66 163 46 167Z");
      g.restore();
    }
  }
  eye(g, levy, -1, smile);
  eye(g, levy, 1, smile);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  faceMaps.set(key, tex);
  return tex;
}

function addEars(head, levy, mat) {
  const inner = mat(levy ? "#cf9c9b" : "#bd856e", { finish: "skin" });
  const skin = mat(levy ? "#efcbbf" : "#dfa78a", { finish: "skin" });
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.copy(reshape(levy, V(side * (levy ? .117 : .126), .138, -.009)));
    if (!levy) ear.scale.set(.92, 1.06, 1);
    ear.rotation.z = side * -.28;
    ear.rotation.y = side * .14;
    const outer = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin);
    outer.scale.set(.026, .039, .0175);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), inner);
    bowl.scale.set(.015, .027, .007);
    bowl.position.set(side * .006, .004, .013);
    const ridge = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin);
    ridge.scale.set(.008, .016, .007);
    ridge.position.set(-side * .002, -.007, .019);
    ear.add(outer, bowl, ridge);
    head.add(ear);
  }
}

function addGlasses(head, levy, mat) {
  const frame = mat(levy ? "#8b8785" : "#3a2a34", { finish: "metal" });
  const bridge = mat(levy ? "#9a9592" : "#4b3742", { finish: "metal" });
  function wire(points, material, width, closed = false) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => reshape(levy, V(...p))), closed, "catmullrom", .3);
    head.add(new THREE.Mesh(new THREE.TubeGeometry(path, closed ? 36 : 14, width, 6, closed), material));
  }
  for (const s of [-1, 1]) {
    const rim = levy ? [
      [.017,.171,.118], [.032,.179,.116], [.072,.183,.105],
      [.103,.181,.094], [.111,.170,.089], [.104,.145,.096],
      [.089,.123,.112], [.055,.118,.123], [.028,.124,.130], [.017,.146,.124],
    ] : [
      [.021, .162, .119], [.032, .171, .115], [.078, .178, .103],
      [.106, .179, .090], [.111, .175, .086], [.110, .156, .090],
      [.101, .146, .098], [.063, .139, .116], [.030, .138, .127], [.022, .144, .126],
    ];
    wire(rim.map(([x, y, z]) => [s * x, y, z]), frame, levy ? .00265 : .0018, true);
    const temple = levy ? .109 : .110;
    const height = levy ? .173 : .175;
    wire([[s * temple, height, .085], [s * (temple + .010), height - .002, .065],
      [s * (temple + .026), .165, .014], [s * (temple + .026), .154, -.025]], frame, levy ? .0027 : .0021);
  }
  const height = levy ? .160 : .155;
  wire([[-.024, height, .120], [-.009, height + .006, .135], [.009, height + .006, .135], [.024, height, .120]],
    bridge, levy ? .0033 : .0024);
}

function hairCap(levy, material) {
  const xyz = [], indices = [], palette = [];
  const steps = 80, rows = 25;
  const roots = new THREE.Color(levy ? "#acb4ca" : "#1f1a22");
  const crown = new THREE.Color(levy ? "#f3f4fd" : "#39313c");
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    for (let col = 0; col <= steps; col++) {
      const a = -Math.PI + tau * col / steps;
      const front = Math.max(0, Math.cos(a));
      const behindEar = .066 * gaussian(Math.abs(a) - 1.6, .37);
      const breakup = (.0046 * Math.cos(a * 13 + .4) + .0022 * Math.cos(a * 21 - .7)) * (1 - front);
      const points = levy ? 0 : .013 * front ** 1.8 * (2 * Math.abs(Math.sin(a * 19 + .2)) - 1);
      // Hikaru's hairline sits higher, leaving a clear forehead under the fringe.
      const stop = .077 + .142 * front ** .69 + behindEar + .011 * Math.cos(a * 2) + breakup + points
        + (levy ? 0 : .024 * front ** 2);
      const y = mix(stop, levy ? .342 : .327, t);
      const v = headPoint(levy, Math.min(.299, y - (levy ? .026 : .016)), a);
      const swell = (levy ? .023 : .012) * Math.sin((.15 + t * .81) * Math.PI) + .004 * (1 - t);
      const pos = reshape(levy, V(v.x + Math.sin(a) * swell, y, v.z + Math.cos(a) * swell));
      xyz.push(pos.x, pos.y, pos.z);
      const strand = Math.sin(a * 33 - t * 21) * Math.sin(a * 11 + t * 5);
      const c = roots.clone().lerp(crown, THREE.MathUtils.clamp(.22 + t * .86 + .07 * strand, 0, 1));
      palette.push(c.r, c.g, c.b);
    }
  }
  addGrid(indices, steps + 1, rows + 1);
  return new THREE.Mesh(meshData(xyz, indices, null, palette), material);
}

function lock(batch, { path, breadth, depth, outward, light, shadow, twist = 0, inset = .021 }) {
  const rail = new THREE.CatmullRomCurve3(path.map((p) => V(...p)));
  const long = 18, round = 18;
  const base = batch.xyz.length / 3;
  batch.grids.push([base, long, round]);
  const out = V(...outward).normalize();
  const dark = new THREE.Color(shadow);
  const bright = new THREE.Color(light);
  const gleam = bright.clone().lerp(new THREE.Color("#fff3e9"), bright.r > .6 ? .53 : .23);
  const tint = dark.clone();
  const seed = path[1][0] * 37 + path[1][2] * 71;
  for (let i = 0; i <= long; i++) {
    const t = i / long;
    const p = rail.getPoint(t).addScaledVector(out, -inset * (1 - THREE.MathUtils.smoothstep(t, 0, .47)));
    const direction = rail.getTangent(t).normalize();
    const width = out.clone().cross(direction).normalize().applyAxisAngle(direction, twist * (t - .25));
    const face = direction.clone().cross(width).normalize();
    const grow = THREE.MathUtils.smoothstep(t, -.018, .27);
    const taper = .002 + grow * (1 - t) ** .87 * (.65 + .61 * Math.sin(Math.PI * (t * .91 + .08)));
    for (let j = 0; j <= round; j++) {
      const a = tau * j / round;
      const x = Math.cos(a);
      const y = Math.sin(a);
      // Wide faces read as carved ribbons instead of cylindrical clumps.
      const ridge = y < 0 ? y * .21 : .76 * y ** 1.15 + .18 * y * (1 - Math.abs(x * 1.45 + .22));
      const pos = p.clone()
        .addScaledVector(width, breadth * taper * x)
        .addScaledVector(face, depth * taper * ridge);
      reshape(batch.levy, pos);
      batch.xyz.push(pos.x, pos.y, pos.z);
      const plane = THREE.MathUtils.smoothstep(y, .03, .55);
      const filaments = Math.sin(x * 15 + Math.sin(t * 3.7 + seed) * .63)
        * THREE.MathUtils.smoothstep(t, .05, .25) * (1 - THREE.MathUtils.smoothstep(t, .73, .98));
      const streak = gaussian(x + .30 + .16 * Math.sin(t * 3 + seed), .19) * gaussian(t - .40 - x * .12, .23);
      const glint = gaussian(t - .33 + x * .14, .14) * Math.max(0, .8 - Math.abs(x + .09));
      tint.copy(dark).lerp(bright, THREE.MathUtils.clamp(.09 + .65 * plane + .14 * t + .075 * filaments * plane, 0, 1));
      tint.lerp(gleam, plane * (.27 * streak + .27 * glint));
      batch.colors.push(tint.r, tint.g, tint.b);
    }
  }
  const indices = [];
  addGrid(indices, round + 1, long + 1);
  for (const i of indices) batch.indices.push(i + base);
}

const whiteFringe = [
  [[-.040,.331,.019],[-.114,.309,.074],[-.154,.258,.081],[-.197,.242,.051],.044,.025],
  [[-.040,.328,.061],[-.110,.282,.112],[-.130,.211,.106],[-.161,.142,.077],.036,.021],
  [[-.044,.332,.087],[-.079,.287,.135],[-.096,.228,.130],[-.127,.167,.112],.035,.022],
  [[-.020,.344,.080],[-.037,.297,.137],[-.064,.214,.141],[-.104,.158,.125],.039,.023],
  [[ .008,.342,.079],[ .008,.292,.142],[-.023,.222,.144],[-.058,.169,.138],.032,.023],
  [[ .023,.341,.065],[ .053,.303,.131],[ .030,.237,.148],[-.004,.177,.142],.036,.022],
  [[ .044,.334,.067],[ .084,.290,.127],[ .076,.233,.140],[ .039,.180,.129],.036,.023],
  [[ .052,.330,.031],[ .117,.288,.101],[ .117,.227,.124],[ .088,.151,.116],.037,.024],
  [[ .068,.319,-.012],[ .137,.288,.022],[ .172,.256,.035],[ .200,.269,.012],.045,.027],
  [[-.035,.312,.106],[-.045,.276,.149],[-.065,.219,.149],[-.093,.165,.135],.013,.011],
  [[ .025,.321,.104],[ .039,.285,.148],[ .020,.231,.151],[-.018,.182,.139],.012,.011],
  [[ .076,.310,.086],[ .111,.268,.127],[ .109,.208,.136],[ .092,.142,.124],.014,.011],
];
const darkFringe = [
  [[-.074,.298,.036],[-.119,.259,.072],[-.135,.206,.068],[-.130,.149,.031],.031,.020],
  [[-.072,.285,.059],[-.103,.258,.097],[-.108,.228,.106],[-.119,.197,.077],.025,.013],
  [[-.052,.303,.076],[-.080,.268,.108],[-.076,.233,.119],[-.095,.197,.102],.024,.013],
  [[-.034,.307,.083],[-.064,.273,.113],[-.062,.240,.124],[-.074,.211,.111],.023,.014],
  [[-.016,.305,.086],[-.038,.269,.116],[-.044,.237,.125],[-.050,.222,.118],.019,.013],
  [[-.004,.309,.084],[-.015,.264,.122],[-.019,.240,.130],[-.025,.205,.125],.020,.016],
  [[ .013,.306,.081],[ .004,.269,.115],[ .006,.234,.129],[ .001,.223,.126],.021,.013],
  [[ .033,.308,.085],[ .031,.271,.119],[ .027,.245,.129],[ .020,.218,.120],.021,.013],
  [[ .047,.302,.084],[ .050,.260,.119],[ .054,.234,.129],[ .044,.201,.117],.023,.016],
  [[ .066,.294,.070],[ .072,.261,.113],[ .071,.233,.122],[ .063,.212,.114],.021,.013],
  [[ .081,.293,.059],[ .091,.257,.107],[ .093,.223,.115],[ .080,.203,.107],.022,.013],
  [[ .098,.288,.035],[ .109,.248,.082],[ .107,.218,.097],[ .097,.190,.091],.025,.016],
  [[ .101,.281,.019],[ .125,.242,.067],[ .125,.201,.079],[ .114,.162,.065],.028,.020],
];

function hair(head, levy, mat) {
  const material = mat("#ffffff", { vertexColors: true, finish: "hair" });
  const cap = hairCap(levy, material);
  head.add(cap);
  const batch = { levy, xyz: [], indices: [], colors: [], grids: [] };
  // Offset layers around the crown and nape. Long outward kicks are Levy's;
  // Hikaru's silhouette stays close on the sides, with short, irregular tips.
  for (let layer = 0; layer < (levy ? 3 : 2); layer++) {
    const count = layer === 0 ? 14 : layer === 1 ? 12 : 7;
    for (let i = 0; i < count; i++) {
      const a = .84 + (tau - 1.68) * ((i + .16 + layer * .19) / count);
      const r = (x, y, angle = a) => [Math.sin(angle) * x, y, Math.cos(angle) * x - .012];
      const j = ((i * 13 + layer * 7) % 17) / 16;
      const raise = Math.max(0, Math.cos(a)) * .044;
      const tip = (levy ? .117 : .111) + layer * .075 + j * (levy ? .050 : .029) + raise;
      lock(batch, {
        path: [
          r(.085 - layer * .032, .239 + layer * .028 + (levy ? .010 : 0), a - .16),
          r(.112 - layer * .017 + (levy ? .010 : 0), .217 + layer * .047 + (levy ? .019 : 0), a - .11),
          r(.127 + j * .010 - layer * .005, tip + .021, a + .02),
          r((levy ? .160 : .132) + j * (levy ? .028 : .014) - layer * .007, tip, a + .14),
        ],
        breadth: (levy ? .035 : .031) - layer * .003,
        depth: levy ? .020 : .015, outward: [Math.sin(a), layer * .46, Math.cos(a)],
        light: levy ? ["#d9deef", "#ebedf9", "#f7f8ff"][layer] : ["#4b353a", "#553d41", "#61484a"][layer],
        shadow: levy ? "#9aa9c3" : "#302129", twist: (j - .5) * .58,
      });
    }
  }
  // Follow the skull over each temple before pulling the ends away. These
  // panels cover the join between the fringe and the nape in profile.
  for (const [j, a] of [1.01, 1.34, 1.67, 1.96, 4.30, 4.62, 4.96, 5.29].entries()) {
    const side = Math.sign(Math.sin(a));
    const back = Math.abs(Math.cos(a));
    const point = (r, y, d) => [Math.sin(a + d * side) * r, y, Math.cos(a + d * side) * r - .010];
    const offset = (j % 3) * .014;
    lock(batch, {
      path: [
        point(.067, .294, -.28),
        point(levy ? .132 : .123, .251 + offset, -.15),
        point(levy ? .151 : .138, .191 + offset, .036),
        point(levy ? .156 : .140, .131 + offset + back * .026, .27),
      ],
      breadth: levy ? .034 : .030, depth: levy ? .017 : .013,
      outward: [Math.sin(a), .15, Math.cos(a)],
      light: levy ? (j % 2 ? "#e4e9f8" : "#eef0fb") : (j % 2 ? "#4b363f" : "#523a43"),
      shadow: levy ? "#afb9d0" : "#35252c", twist: side * .22,
    });
  }
  if (levy) {
    const kicks = [
      [[-.076,.293,-.040],[-.104,.325,-.023],[-.118,.347,-.023],[-.128,.374,-.031]],
      [[-.046,.316,-.032],[-.064,.348,-.036],[-.061,.373,-.044],[-.056,.392,-.048]],
      [[ .005,.321,-.047],[ .025,.350,-.039],[ .039,.372,-.030],[ .048,.402,-.031]],
      [[ .056,.310,-.042],[ .084,.339,-.035],[ .104,.355,-.031],[ .122,.380,-.033]],
    ];
    for (const [i, path] of kicks.entries()) lock(batch, {
      path, breadth: .032, depth: .015, outward: [0, .35, 1], light: "#f1f3fc", shadow: "#a7b5cf", twist: .23 + i * .12,
    });
  } else {
    const crown = [
      [[-.014,.288,-.039],[-.039,.314,-.047],[-.064,.325,-.051],[-.092,.332,-.044]],
      [[-.029,.277,-.009],[-.076,.311,-.011],[-.099,.309,-.009],[-.126,.310,-.017]],
      [[ .005,.289,-.041],[-.001,.316,-.057],[-.012,.326,-.073],[-.026,.340,-.094]],
      [[ .005,.286,-.053],[ .004,.302,-.090],[ .004,.296,-.114],[-.012,.301,-.137]],
      [[ .025,.286,-.035],[ .034,.312,-.042],[ .048,.325,-.043],[ .076,.334,-.053]],
      [[ .031,.271,-.068],[ .060,.300,-.077],[ .079,.303,-.090],[ .094,.301,-.101]],
      [[ .046,.280,-.045],[ .072,.303,-.053],[ .099,.314,-.053],[ .122,.322,-.044]],
    ];
    // Short tufts that stay close to the crown instead of standing up.
    for (const path of crown) lock(batch, {
      path: path.map(([x, y, z], i) => [x, y - Math.max(0, i - 1) * .013, z]),
      breadth: .022, depth: .008, outward: [.06, .84, .33], light: "#55404b", shadow: "#30232e", twist: .12,
    });
  }
  // His fringe is short and brushed up off the forehead, not a bowl cut.
  const lift = ([x, y, z], rise) => levy ? [x, y, z] : [x, y + rise, z];
  for (const [i, [a, b, c, d, breadth, depth]] of (levy ? whiteFringe : darkFringe).entries()) {
    lock(batch, {
      path: [lift(a, .006), lift(b, .014), lift(c, .026), lift(d, .040)], breadth,
      depth: depth * (levy ? .80 : .52), outward: [b[0] * 3.7, .14, 1],
      light: (levy ? ["#f3f5ff", "#e7edf9", "#fcfbff"] : ["#57414a", "#644952", "#5a424c"])[i % 3],
      shadow: levy ? "#aab6cf" : "#342632", twist: i % 2 ? .27 : -.2,
    });
  }
  if (!levy) {
    // Black hair: pull every strand colour toward a cool near-black.
    const black = [.086, .075, .102];
    for (let i = 0; i < batch.colors.length; i++) batch.colors[i] = mix(batch.colors[i], black[i % 3], .5);
  }
  const locks = new THREE.Mesh(meshData(batch.xyz, batch.indices, null, batch.colors), material);
  const normals = locks.geometry.getAttribute("normal");
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const [base, rows, columns] of batch.grids) {
    for (let i = 0; i <= rows; i++) {
      const left = base + i * (columns + 1), right = left + columns;
      a.fromBufferAttribute(normals, left).add(b.fromBufferAttribute(normals, right)).normalize();
      normals.setXYZ(left, a.x, a.y, a.z);
      normals.setXYZ(right, a.x, a.y, a.z);
    }
  }
  locks.castShadow = true;
  contour(locks, levy ? "#6c6880" : "#1d151f", .0013);
  head.add(locks);
}

export function makeHead(levy, mat) {
  const head = new THREE.Group();
  const face = new THREE.Mesh(profileGeometry(levy), mat("#ffffff", { map: faceMap(levy), finish: "face" }));
  if (levy) {
    const open = face.material.map;
    const smile = faceMap(true, true);
    head.userData.expression = (relaxed) => { face.material.map = relaxed ? smile : open; };
  }
  face.castShadow = true;
  contour(face, levy ? "#5e4750" : "#3f2730", .0019);
  head.add(face);
  addEars(head, levy, mat);
  hair(head, levy, mat);
  addGlasses(head, levy, mat);
  return head;
}
