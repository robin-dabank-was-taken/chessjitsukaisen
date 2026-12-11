import * as THREE from "three";
import { makeHead } from "./fighter-head.js";

const mix = THREE.MathUtils.lerp;
const tau = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Fitted to the supplied standing silhouettes. Lengthening either leg segment
// raises the hip by the same amount, keeping the bind-pose sole on the ground.
const FRAME = {
  // Head scale is [width, height, depth]; width stays below height so the
  // face is about 1.3 times as wide as the distance from the eyes to the chin.
  // `trunk` lengthens shoulder-to-hem; the legs are shortened to match, so the
  // crotch sits near half the standing height and the wrists hang level with it.
  levy: { thigh: .052, shin: .048, head: [.73, .83, .83], chin: .290, trunk: 1.16, shoulder: .177 },
  hikaru: { thigh: .010, shin: .010, head: [.79, .81, .82], chin: .296, trunk: 1.16, shoulder: .177 },
};

// The same character shader runs in the viewer and the arena. Face shadows
// come primarily from the painted planes; fabric and hair take a stronger key.
function cel(color, options = {}) {
  const { finish = "cloth", ...parameters } = options;
  // One flat fill and one hard shadow per surface, as in hand-painted cels.
  const shade = {
    cloth: "0.58, 0.55, 0.70",
    skin: "0.84, 0.68, 0.66",
    face: null,
    hair: "0.70, 0.69, 0.83",
    metal: "0.62, 0.58, 0.66",
    leather: "0.55, 0.52, 0.66",
  }[finish];
  const m = new THREE.MeshToonMaterial({ color, toneMapped: false, ...parameters });
  m.userData.finish = finish;
  m.customProgramCacheKey = () => `fighter-cel/${finish}`;
  m.onBeforeCompile = (shader) => {
    const output = "vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;";
    if (finish === "face") {
      shader.vertexShader = `attribute vec3 faceLight;\nvarying vec3 vFaceLight;\n${shader.vertexShader}`
        .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\nvFaceLight = normalMatrix * faceLight;");
      shader.fragmentShader = `varying vec3 vFaceLight;\n${shader.fragmentShader}`.replace(output,
        `vec3 key = normalize(mat3(viewMatrix) * vec3(-0.57, 0.51, 0.70));
         float incidence = dot(normalize(vFaceLight), key);
         float edge = clamp(fwidth(incidence) * 0.7, 0.016, 0.035);
         float lit = smoothstep(-0.03 - edge, -0.03 + edge, incidence);
         vec3 ramp = mix(vec3(0.83, 0.68, 0.68), vec3(1.0), lit);
         vec3 outgoingLight = diffuseColor.rgb * ramp + totalEmissiveRadiance * 0.25;`
      );
      return;
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      output,
      `vec3 key = normalize(mat3(viewMatrix) * vec3(-0.51, 0.68, 0.72));
       float facing = dot(normal, key);
       float edge = clamp(fwidth(facing) * 0.8, 0.012, 0.04);
       vec3 bands = mix(vec3(${shade}), vec3(1.0), smoothstep(0.03 - edge, 0.03 + edge, facing));
       vec3 outgoingLight = diffuseColor.rgb * bands + totalEmissiveRadiance * 0.25;`
    );
  };
  return m;
}

// Inverted-hull ink line. It shares the geometry, so deforming limbs keep it.
const inks = new Map();
export function ink(mesh, width = .0032, color = "#1f1a27") {
  const key = `${color}/${width}`;
  let line = inks.get(key);
  if (!line) {
    line = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, toneMapped: false });
    line.userData.outline = true;
    line.customProgramCacheKey = () => `fighter-ink/${width}`;
    line.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>",
        `vec3 transformed = position + normalize(normal) * ${width.toFixed(5)};`);
    };
    inks.set(key, line);
  }
  const hull = new THREE.Mesh(mesh.geometry, line);
  hull.frustumCulled = false;
  mesh.add(hull);
}

const clothMaps = new Map();
function tailoring(kind, alt) {
  const name = `${kind}/${!!alt}`;
  if (clothMaps.has(name)) return clothMaps.get(name);
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 512;
  const g = c.getContext("2d");
  const jacket = kind === "jacket";
  const robe = kind === "robe";
  const pants = kind === "pants";
  g.fillStyle = jacket ? (alt ? "#3b4257" : "#31364a") : robe ? (alt ? "#e4d8cd" : "#f4eee6") : "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.lineCap = g.lineJoin = "round";
  function draw(path, color, width = 1) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke(new Path2D(path));
  }
  function area(path, color) {
    g.fillStyle = color;
    g.fill(new Path2D(path));
  }
  if (robe || jacket) {
    const shadow = jacket ? "#10111f8c" : "#7f758849";
    const needle = jacket ? "#0e112093" : "#7f758870";
    const glint = jacket ? "#a4acc443" : "#fffdf9";
    // Tension under the arm and compression above the belt, separate from the weave.
    area("M181 134 Q218 182 291 216 Q242 213 193 181L181 163Z M591 133 Q551 188 492 206Q546 197 583 173Z", shadow);
    area("M187 311 Q235 346 293 365 Q233 360 185 338Z M591 324 Q551 364 486 381 Q550 376 589 351Z", shadow);
    area("M217 437 Q277 414 355 429 Q299 433 260 454Z M543 431 Q498 452 452 453 Q505 442 541 418Z", shadow);
    draw("M194 165 Q237 205 280 209 M576 165 Q542 197 504 202 M196 326 Q247 361 281 365 M280 449 Q320 437 349 440 M518 442 Q485 451 471 453", glint, 3);
    const seams = "M167 0 Q205 123 207 243 Q197 389 193 512 M601 0 Q563 123 561 243 Q571 389 575 512 M0 126 Q110 84 167 78 M601 78 Q665 84 768 126 M0 483 H768";
    draw(seams, needle, 3);
    g.setLineDash([3, 5]);
    draw("M176 0 Q213 125 213 245 Q206 390 201 512 M593 0 Q555 125 555 245 Q562 390 567 512 M0 489 H768", glint, 2);
    g.setLineDash([]);
    if (jacket) {
      area("M377 0 Q384 75 419 112 L428 498 L403 512 L404 117 Q376 80 368 0Z", "#1013219d");
      draw("M382 0 Q390 76 422 110 L425 509", "#101220", 4);
      draw("M379 0 Q386 73 416 113 L420 505", "#8590b061", 2);
      draw("M462 372 L517 357 M247 360 L302 372", "#111423b6", 6);
      draw("M465 376 L514 362 M251 364 L301 375", "#8d98b958", 2);
    } else {
      // The overlapping kimono panels are drawn on the fitted robe, with the
      // dark underlayer showing through the V and along the fold.
      area("M312 0 L454 0 Q436 68 413 112 L390 149 L366 114 Q345 71 312 0Z", "#353044");
      area("M333 0 H432 Q416 61 389 110 Q359 69 333 0Z", "#4d4557");
      area("M304 6 Q358 148 448 302 L444 317 Q363 203 295 6Z", "#b6aab0");
      draw("M362 236 Q334 275 274 291 M459 322 Q477 340 514 343", "#fff8ef", 4);
    }
  } else {
    const line = "#3930442d";
    if (pants) {
      draw("M195 0 Q177 187 189 512 M574 0 Q592 187 578 512", "#39304459", 4);
      area("M186 159 Q238 191 331 199 Q249 209 194 182Z M554 217 Q518 237 461 240 Q523 248 562 230Z M198 439 Q258 457 320 456 Q258 469 196 452Z", line);
      draw("M380 3 Q372 99 389 174 M367 271 Q385 332 373 431", "#f7e8d936", 6);
    } else {
      area("M181 188 Q229 211 300 225 Q225 229 181 208Z M604 229 Q555 245 506 247 Q568 251 599 241Z M197 424 Q242 443 299 445 Q239 453 195 438Z", line);
      draw("M187 0 Q205 110 192 233 L198 512 M581 0 Q563 99 577 236 L567 512", "#3930443e", 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  clothMaps.set(name, tex);
  return tex;
}

// A row describes y, half-width, front z, back z, and optionally the x offset.
// The elliptic sections can therefore carry deltoid, calf and foot mass without
// requiring separate balls or cylindrical caps at any joint.
function loft(rows, material, { steps = 30, bands = null, frontDip = 0, slit = 0, folds = [], line = .0032 } = {}) {
  const xyz = [], uv = [], indices = [];
  const n = steps + 1;
  const low = rows[0][0], high = rows.at(-1)[0];
  for (const [y, w, front, back, x = 0] of rows) {
    for (let c = 0; c <= steps; c++) {
      const gap = slit * THREE.MathUtils.smoothstep(y, low + .019, high);
      const a = slit ? gap + (tau - 2 * gap) * c / steps : -Math.PI + tau * c / steps;
      const z = (front + back) / 2 + Math.cos(a) * (front - back) / 2;
      const dip = frontDip * Math.max(0, Math.cos(a)) ** 3 * THREE.MathUtils.smoothstep(y, low, high);
      let bend = 0;
      for (const [at, around, pitch, span, depth] of folds) {
        const yy = (y - at) + Math.sin(a - around) * pitch;
        bend += depth * Math.exp(-((yy / span) ** 2)) * Math.max(0, Math.cos(a - around)) ** 6;
      }
      xyz.push(x + Math.sin(a) * (w + bend), y - dip, z + Math.cos(a) * bend);
      uv.push(c / steps, (y - low) / (high - low));
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (let r = 0; r < rows.length - 1; r++) {
    const first = indices.length;
    for (let c = 0; c < steps; c++) {
      const a = r * n + c;
      indices.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
    if (bands) {
      const last = geometry.groups.at(-1);
      if (last?.materialIndex === bands[r]) last.count += indices.length - first;
      else geometry.addGroup(first, indices.length - first, bands[r]);
    }
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  if (slit) geometry.computeVertexNormals();
  else smoothSeam(geometry, n, rows.length);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  if (line) ink(mesh, line);
  return mesh;
}

function smoothSeam(geometry, columns, rows) {
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute("normal");
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < rows; i++) {
    const first = i * columns, last = first + columns - 1;
    a.fromBufferAttribute(normals, first).add(b.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, a.x, a.y, a.z);
    normals.setXYZ(last, a.x, a.y, a.z);
  }
}

function pipe(parent, points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => V(x, y, z)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, radius, 6, false), material);
  parent.add(mesh);
}

function subdivide(rows, maxStep) {
  const result = [];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    const count = Math.max(1, Math.ceil((b[0] - a[0]) / maxStep));
    for (let j = 0; j < count; j++) {
      result.push(Array.from({ length: Math.max(a.length, b.length) },
        (_, k) => mix(a[k] ?? 0, b[k] ?? 0, j / count)));
    }
  }
  result.push(rows.at(-1));
  return result;
}

function addLapel(parent, rows, levy, trim) {
  // Follow the actual chest cross-sections, including the round shoulder.
  const rail = new THREE.SplineCurve((levy
    ? [[.226, .007], [.186, .085], [.143, .255], [.082, .318], [-.07, .326], [-.197, .336]]
    : [[.229,.73], [.194,.68], [.127,.50], [.025,.12], [-.043,-.19], [-.136,-.48]]
  ).map(([y, a]) => new THREE.Vector2(y, a)));
  const xyz = [], faces = [];
  const geo = new THREE.BufferGeometry();
  const edges = levy ? [-.072, -.035, .043, .068] : [-.113, -.080, .076, .109];
  for (let i = 0; i <= 36; i++) {
    const { x: y, y: angle } = rail.getPoint(i / 36);
    const k = rows.findIndex(([level]) => level >= y);
    const a = rows[k - 1], b = rows[k];
    const t = (y - a[0]) / (b[0] - a[0]);
    const w = mix(a[1], b[1], t);
    const f = mix(a[2], b[2], t);
    const d = mix(a[3], b[3], t);
    for (const [j, edge] of edges.entries()) {
      const phi = angle + edge;
      const thickness = j === 0 || j === 3 ? .0025 : .005;
      xyz.push(Math.sin(phi) * (w + thickness), y, (f+d)/2 + Math.cos(phi) * ((f-d)/2 + thickness));
    }
  }
  for (let j = 0; j < 3; j++) {
    geo.addGroup(faces.length, 36 * 6, j === 1 ? 0 : 1);
    for (let i = 0; i < 36; i++) {
      const a = i * 4 + j;
      faces.push(a, a+4, a+1, a+1, a+4, a+5);
    }
  }
  geo.setIndex(faces);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
  geo.computeVertexNormals();
  parent.add(new THREE.Mesh(geo, [cel(levy ? "#1d2235" : "#4d3e53", { finish: "leather" }), trim]));
}

function torso(chest, levy, cloth, trim, skin, stretch) {
  const broad = levy ? 0 : .006;
  // Everything sewn to the trunk stretches about the shoulder line together.
  const trunk = new THREE.Group();
  trunk.scale.y = stretch;
  trunk.position.y = .19 * (1 - stretch);
  chest.add(trunk);
  // Waist, rib cage, then a nearly level shoulder line that turns a clear
  // corner into the arm. In profile the chest and upper back are fuller than
  // the waist, with a hollow at the small of the back.
  const rows = [
    [-.225, .123, .069, -.069], [-.208, .167 + broad * .5, .110, -.117],
    [-.185, .169 + broad * .5, .111, -.116], [-.156, .158 + broad, .097, -.100],
    [-.100, .151 + broad, .091, -.086], [-.025, .171 + broad, .104, -.094],
    [.065, .201 + broad, .129, -.112], [.134, .222 + broad, .132, -.118],
    [.185, .227 + broad, .114, -.106], [.212, .217 + broad, .094, -.094],
    [.230, .184 + broad, .079, -.081], [.242, .122, .067, -.067],
    [.248, .071, .056, -.060], [.251, .001, .008, -.003],
  ];
  if (levy) {
    // A fitted coat over the narrower rib cage, not pads forming a square shoulder.
    for (const row of rows) {
      const taper = THREE.MathUtils.smoothstep(row[0], -.12, .15);
      row[1] *= 1 - taper * .07;
      row[2] *= 1 - taper * .065;
      row[3] *= 1 - taper * .075;
    }
  }
  const torso = loft(subdivide(rows, .013), cloth, {
    steps: 48,
    folds: levy
      ? [[-.120,-.76,.045,.019,.005],[-.161,.89,-.058,.019,.006],[.035,1.05,.053,.027,.005],[-.168,-2.61,.045,.025,.005]]
      : [[-.105,-.62,.077,.020,.008],[-.092,.77,-.071,.015,.006],[-.072,2.1,.053,.019,.006],[.020,1.16,.058,.031,.007],[-.17,-2.73,-.038,.017,.007]],
  });
  trunk.add(torso);
  addLapel(trunk, rows, levy, trim);

  // The neck stays clearly narrower than the jaw above it.
  const slim = levy ? .84 : .93;
  const neck = loft([
    [.160, .094, .061, -.062], [.214, .076, .060, -.064],
    [.248, (.068 + broad * .4) * slim, .054, -.060], [.272, (.058 + broad * .4) * slim, .050, -.054],
    [.297, (.054 + broad * .4) * slim, .053, -.045], [.325, (.051 + broad * .25) * slim, .059, -.034],
    [.354, .001, .030, .028],
  ], skin, { folds: [[.271,-.56,.042,.043,.0025],[.271,.58,-.043,.044,.0025]] });
  chest.add(neck);
  if (levy) {
    // The collar stops short of the jaw so the head can turn above it.
    const lower = (y) => .196 + (y - .196) * .72;
    const collar = loft([
      [.196, .110, .090, -.093], [.212, .110, .097, -.093],
      [.240, .097, .090, -.085], [.276, .087, .079, -.079],
      [.299, .085, .077, -.078], [.308, .085, .075, -.076],
      [.309, .071, .059, -.064], [.299, .071, .057, -.062],
    ].map(([y, ...rest]) => [lower(y), ...rest]), [cel("#222637"), trim],
    { bands: [0, 0, 0, 0, 1, 1, 0], frontDip: .012, slit: .16 });
    chest.add(collar);
    const piping = cel("#48536d", { finish: "leather" });
    for (const s of [-1, 1]) {
      pipe(chest, [[s*.004,.215,.098],[s*.007,.238,.089],[s*.011,.265,.081],[s*.013,.296,.074]]
        .map(([x, y, z]) => [x, lower(y), z]), .00165, piping);
    }
    const button = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), cel("#b5a080", { finish: "metal" }));
    button.position.set(.037, .172, .115);
    button.scale.set(.0092, .0092, .0045);
    const stamp = new THREE.Mesh(new THREE.TorusGeometry(.0057, .00065, 5, 16), cel("#655766", { finish: "metal" }));
    stamp.position.copy(button.position).z += .0038;
    trunk.add(button);
    trunk.add(stamp);
  } else {
    const underCollar = loft([
      [.196,.103,.086,-.081],[.230,.096,.076,-.082],[.249,.092,.075,-.081],
      [.273,.085,.070,-.075],[.275,.076,.061,-.065],
    ], [cel("#3b3248"), cel("#50435a")], { bands: [0, 0, 0, 1], frontDip: .012 });
    chest.add(underCollar);
    const sash = loft([
      [-.197,.176,.116,-.124],[-.186,.179,.119,-.128],[-.174,.178,.117,-.128],
      [-.162,.174,.115,-.126],[-.150,.176,.116,-.123],[-.126,.176,.112,-.119],[-.122,.170,.106,-.115],
    ], [cel("#302b42"), cel("#514256"), trim], {
      bands: [1, 0, 1, 0, 0, 2],
      folds: [[-.165,.52,.014,.021,.005],[-.158,-.60,.013,.024,.004]],
    });
    trunk.add(sash);
    const cord = cel("#906371", { finish: "leather" });
    pipe(trunk, [[-.14,-.166,.066],[-.074,-.169,.107],[.008,-.169,.119],[.089,-.178,.105],[.14,-.170,.068]], .004, cord);
    pipe(trunk, [[.070,-.173,.113],[.092,-.163,.111],[.099,-.168,.109],[.082,-.182,.114],[.067,-.175,.113]], .0045, cord);
    pipe(trunk, [[.077,-.173,.114],[.086,-.191,.125],[.080,-.216,.124],[.091,-.240,.124]], .0033, cord);
    pipe(trunk, [[.079,-.173,.116],[.067,-.202,.122],[.062,-.229,.123]], .0032, cord);
  }
  return torso;
}

function jointed(rows, length, halfBlend, surface, bands, folds) {
  const steps = 20;
  const limb = new THREE.Group();
  const joint = new THREE.Group();
  joint.position.y = -length;
  const mesh = loft(rows, surface, { steps, bands, folds });
  mesh.frustumCulled = false; // bind-pose bounds do not contain a fully bent limb
  const attr = mesh.geometry.getAttribute("position");
  const rest = attr.array.slice();
  const weights = rows.map(([y]) => 1 - THREE.MathUtils.smoothstep(y, -length - halfBlend, -length + halfBlend));
  const v = new THREE.Vector3();
  let prevX, prevY, prevZ;
  limb.userData.deform = () => {
    if (joint.rotation.x === prevX && joint.rotation.y === prevY && joint.rotation.z === prevZ) return;
    prevX = joint.rotation.x;
    prevY = joint.rotation.y;
    prevZ = joint.rotation.z;
    for (let i = 0; i < attr.count; i++) {
      const w = weights[Math.floor(i / (steps + 1))];
      if (!w) continue;
      const offset = i * 3;
      const x = rest[offset], y = rest[offset + 1], z = rest[offset + 2];
      v.set(x, y + length, z).applyQuaternion(joint.quaternion);
      attr.setXYZ(i, mix(x, v.x, w), mix(y, v.y - length, w), mix(z, v.z, w));
    }
    attr.needsUpdate = true;
    smoothSeam(mesh.geometry, steps + 1, rows.length);
  };
  limb.add(mesh, joint);
  return { limb, joint };
}

function arm(levy, sleeve, skin, trim, handFactory, sign) {
  const side = -sign;
  const span = levy ? 0 : .003;
  const len = levy ? .313 : .309;
  const wrist = levy ? .293 : .271;
  const profiles = [
    [-len - wrist - .007,.028,.021,-.021,side * .011],
    [-len - wrist + .004,.032,.026,-.024,side * .011],
    [-len - wrist + .016,.034,.028,-.025,side * .010],
    [-len - .197,.037 + span*.36,.034,-.027,side * .010],
    [-len - .129,.044 + span*.48,.041,-.036,side * .008],
    [-len - .067,.049 + span*.5,.046,-.041,side * .005],
    [-len - .028,.047 + span*.4,.043,-.043,side * .003],
    [-len,.044 + span*.4,.042,-.044],
    [-len + .031,.046 + span*.44,.047,-.045],
    [-len + .081,.052 + span*.6,.055,-.051],
    // Upper arm into a rounded deltoid. The cap stays outboard of the torso
    // so the shoulder reads as its own form with a corner at the top.
    [-.163,.055 + span*.6,.058,-.054],
    [-.139,.058 + span*.5,.061,-.057],
    [-.105,(levy ? .064 : .067) + span,.068,-.063],
    [-.060,(levy ? .070 : .074) + span,.074,-.068,-side*.003],
    [-.020,(levy ? .071 : .075) + span,.074,-.069,-side*.006],
    [.012,(levy ? .066 : .070) + span,.066,-.064,-side*.010],
    [.030,.059 + span,.056,-.055,-side*.016],
    [.043,.048 + span,.044,-.043,-side*.023],
    [.052,.035,.031,-.031,-side*.030],
    [.058,.018,.016,-.016,-side*.036],
    [.061,.001,.001,-.001,-side*.040],
  ];
  if (!levy) {
    // A slimmer forearm and wrist for his lighter build.
    for (const row of profiles.slice(0, 8)) for (const k of [1, 2, 3]) row[k] *= .9;
  }
  const bands = profiles.slice(0, -1).map((_, i) => levy ? (i <= 1 ? 2 : 1) : i < 10 ? 0 : 1);
  const { limb, joint } = jointed(profiles, len, .097, [skin, sleeve, trim], bands, levy
    ? [[-len+.020,.4,.037,.023,.004],[-len-.029,-.73,-.029,.015,.003],[-len-wrist+.025,.1,.047,.019,.003]]
    : [[-len-.085,.2,.060,.036,.004]]);
  if (!levy) {
    // Broad, open sleeves end above the elbow blend so they don't bind the forearm.
    // Fitted over the deltoid, then easing out to a loose hem.
    const cuff = loft([
      [-.242,.058,.056,-.058,side*.008],[-.244,.077,.072,-.082,side*.008],
      [-.232,.081,.074,-.086,side*.006],[-.191,.083,.077,-.088,side*.004],
      [-.141,.081,.079,-.080],[-.081,.081,.078,-.074,-side*.004],
      [-.032,.081,.078,-.073,-side*.007],[.012,.075,.070,-.067,-side*.011],
      [.032,.067,.060,-.058,-side*.017],[.046,.055,.048,-.047,-side*.024],
      [.056,.039,.034,-.034,-side*.031],[.062,.020,.018,-.017,-side*.037],
      [.064,.001,.001,-.001,-side*.041],
    ], [sleeve, cel("#343047")], {
      bands: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      folds: [[-.132,.88,.056,.031,.008],[-.176,-.79,.042,.024,.005]],
    });
    limb.add(cuff);
  }
  const hand = handFactory(skin, sign);
  hand.scale.setScalar(1.02);
  hand.position.set(side * .011, -wrist, 0);
  // Relaxed stance: palm turned in toward the thigh, thumb forward.
  hand.rotation.y = side * 1.25;
  hand.userData.neutralYaw = hand.rotation.y;
  joint.add(hand);
  limb.userData.elbow = joint;
  limb.userData.hand = hand;
  return limb;
}

function leg(levy, frame, pants, shoe, sole) {
  const oldThigh = levy ? .440 : .424;
  const oldShin = levy ? .421 : .419;
  const knee = oldThigh + frame.thigh;
  const ankle = oldShin + frame.shin;
  const broad = levy ? 0 : .008;
  const rows = [
    [-knee - ankle - .031,.046,.039,-.041],
    [-knee - ankle + .012,.046,.041,-.041],
    [-knee - ankle + .029,.049,.043,-.043],
    [-knee - .335,.050,.044,-.044],
    [-knee - .270,.050 + broad*.3,.044,-.056],
    [-knee - .204,.054 + broad*.3,.049,-.068],
    [-knee - .136,.061 + broad*.4,.049,-.077],
    [-knee - .076,.062 + broad*.5,.053,-.065],
    [-knee - .036,.055 + broad*.4,.053,-.052],
    [-knee,.054 + broad*.5,.069,-.041],
    [-knee + .044,.058 + broad*.5,.071,-.050],
    [-knee + .087,.063 + broad*.6,.070,-.057],
    [-.259 * knee / oldThigh,.072 + broad,.080,-.070],
    [-.167 * knee / oldThigh,.082 + broad,.090,-.084],
    [-.071 * knee / oldThigh,.092 + broad,.094,-.098],
    [.018,.094 + broad,.099,-.104],
    [.064,.088 + broad,.081,-.089],
    [.095,.057,.061,-.059],
    [.104,.001,.006,.004],
  ];
  const { limb, joint } = jointed(subdivide(rows, .025), knee, .105, pants, null, [
    [-knee+.038,.4,.038,.024,.004],[-knee-.036,-.96,-.042,.022,.005],
    [-knee-ankle+.048,.19,.018,.021,.004],[-knee-ankle+.076,2.08,.031,.022,.004],
  ]);
  const ankleGroup = new THREE.Group();
  ankleGroup.position.y = -ankle;
  const boot = loft([
    [-.103,.005,.074,.065], [-.102,.056,.198,-.058],
    [-.086,.059,.201,-.060], [-.069,.058,.200,-.060],
    [-.054,.057,.189,-.057], [-.044,.054,.161,-.055],
    [-.022,.050,.097,-.050], [.004,.046,.057,-.048],
    [.044,.045,.043,-.046], [.054,.042,.041,-.043], [.057,.001,.003,.001],
  ], [shoe, sole], { bands: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0] });
  ankleGroup.add(boot);
  if (!levy) {
    const uppers = cel("#575461");
    for (let i = 0; i < 3; i++) {
      const z = .076 + i * .018;
      const y = -.010 - i * .008;
      pipe(ankleGroup, [[-.029,y-.013,z],[0,y,z+.004],[.029,y-.014,z]], .0024, uppers);
    }
  }
  joint.add(ankleGroup);
  limb.userData.knee = joint;
  return limb;
}

function addRobePanels(limb, side, cloth, binding) {
  // Long panels that fall past the knee to mid-calf and flare at the hem.
  const n = 32, rows = 18, xyz = [], uv = [], indices = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const inboard = mix(-.106, -.004, t);
    const outboard = mix(.082, .142, t ** 1.3);
    for (let c = 0; c <= n; c++) {
      // The front and rear join around each outer thigh; the centre remains
      // open so the robe can follow a stride without stretching across the legs.
      const arc = THREE.MathUtils.clamp((c - 11) / 10, 0, 1) * Math.PI;
      const u = Math.min(1, c / 11, (n - c) / 11);
      const y = .123 - t * (.66 + (side === 1 ? .03 : 0)) + .04 * t * (u - .5);
      const flare = THREE.MathUtils.smoothstep(t, 0, .28);
      const z = .085 + (.027 + flare * .015) * Math.sin(Math.PI * u)
        + .006 * t * Math.cos(u * Math.PI * 5) + .03 * t;
      xyz.push(side * (mix(inboard, outboard, u) + (.006 + .023 * flare) * Math.sin(arc)), y, z * Math.cos(arc));
      uv.push(c / n, 1 - t);
    }
  }
  const geo = new THREE.BufferGeometry();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * (n + 1) + c;
      const strip = [i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1];
      indices.push(...(side < 0 ? strip : strip.reverse()));
    }
  }
  geo.addGroup(0, (rows - 1) * 6 * n, 0);
  geo.addGroup((rows - 1) * 6 * n, 6 * n, 1);
  geo.setIndex(indices);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const panel = new THREE.Mesh(geo, [cloth, binding]);
  panel.castShadow = true;
  panel.frustumCulled = false;
  limb.add(panel);
  const positions = geo.attributes.position;
  positions.setUsage(THREE.DynamicDrawUsage);
  const rest = positions.array.slice();
  const prevChest = new THREE.Quaternion(), prevLeg = new THREE.Quaternion();
  const inverse = new THREE.Quaternion(), local = new THREE.Vector3();
  limb.userData.fitRobe = (chest) => {
    if (prevChest.equals(chest.quaternion) && prevLeg.equals(limb.quaternion)) return;
    prevChest.copy(chest.quaternion);
    prevLeg.copy(limb.quaternion);
    inverse.copy(limb.quaternion).invert();
    for (let r = 0; r <= Math.ceil(rows * .55); r++) {
      const weight = 1 - THREE.MathUtils.smoothstep(r / rows, .05, .55);
      for (let c = 0; c <= n; c++) {
        const i = r * (n + 1) + c;
        const x = rest[i*3], y = rest[i*3+1], z = rest[i*3+2];
        local.set(x, y, z).add(limb.position).sub(chest.position)
          .applyQuaternion(chest.quaternion).add(chest.position).sub(limb.position).applyQuaternion(inverse);
        positions.setXYZ(i, mix(x, local.x, weight), mix(y, local.y, weight), mix(z, local.z, weight));
      }
    }
    positions.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

export function makeFighter(p, makeHand) {
  const levy = p.charId === "levy";
  const frame = levy ? FRAME.levy : FRAME.hikaru;
  const hipRise = frame.thigh + frame.shin;
  const g = new THREE.Group();
  g.userData.fresh = true;
  const skin = cel(levy ? "#efcebd" : "#e7b08d", { finish: "skin" });
  const cloth = cel("#ffffff", { map: tailoring(levy ? "jacket" : "robe", p.alt) });
  const sleeve = cel(levy ? (p.alt ? "#3b4257" : "#31364a") : (p.alt ? "#e4d8cd" : "#f4eee6"), { map: tailoring("sleeve") });
  const pants = cel(levy ? (p.alt ? "#363c50" : "#2d3144") : "#3b3945", { map: tailoring("pants") });
  const trim = cel(levy ? "#343d56" : "#a12936");
  const shoe = cel(levy ? "#373543" : "#343241", { finish: "leather" });
  const sole = cel(levy ? "#1f1e2b" : "#1d1d28");
  const pelvis = loft([
    [.934,.001,.005,-.004],[.953,.120,.071,-.071],[.990,.171,.102,-.112],
    [1.032,.176,.107,-.119],[1.063,.161,.094,-.095],[1.095,.127,.072,-.075],
    [1.118,.001,.003,-.003],
  ], pants);
  pelvis.position.y = hipRise;
  const legL = leg(levy, frame, pants, shoe, sole);
  const legR = leg(levy, frame, pants, shoe, sole);
  const hip = levy ? .088 : .094;
  legL.position.set(-hip, (levy ? .972 : .953) + hipRise, 0);
  legR.position.set(hip, legL.position.y, 0);
  if (!levy) {
    const panel = cel(p.alt ? "#e4d8cd" : "#f1ebe2", { map: tailoring("sleeve"), side: THREE.DoubleSide });
    const binding = cel("#343047", { side: THREE.DoubleSide });
    addRobePanels(legL, -1, panel, binding);
    addRobePanels(legR, 1, panel, binding);
  }
  const chest = new THREE.Group();
  chest.position.y = 1.065 + hipRise;
  const upper = new THREE.Group();
  upper.position.y = .175 + .415 * (frame.trunk - 1);
  chest.add(upper);
  const jacket = torso(upper, levy, cloth, trim, skin, frame.trunk);
  const head = makeHead(levy, cel);
  head.position.set(0, frame.chin, .008);
  head.scale.set(...frame.head);
  const armL = arm(levy, sleeve, skin, trim, makeHand, 1);
  const armR = arm(levy, sleeve, skin, trim, makeHand, -1);
  const shoulder = levy ? .187 : .193;
  armL.position.set(-shoulder, frame.shoulder, -.006);
  armR.position.set(shoulder, armL.position.y, -.006);
  upper.add(head, armL, armR);
  const pin = new THREE.Mesh(new THREE.TorusGeometry(.55, .015, 8, 24), new THREE.MeshBasicMaterial({ color: "#79c7ff" }));
  pin.rotation.x = Math.PI / 2;
  pin.position.y = .05;
  pin.name = "pin";
  pin.visible = false;
  g.add(legL, legR, pelvis, chest, pin);
  g.userData.parts = {
    legL, legR, armL, armR, torso: jacket, chest, head, trim,
    elbowL: armL.userData.elbow, elbowR: armR.userData.elbow,
    kneeL: legL.userData.knee, kneeR: legR.userData.knee,
  };
  g.userData.levy = levy;
  g.userData.limbs = [armL, armR, legL, legR];
  g.userData.spin = 0;
  return g;
}
