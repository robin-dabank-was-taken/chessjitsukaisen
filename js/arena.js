import { CHARS, HIKARU_TAUNTS, LEVY_TAUNTS } from "./data.js";

export const ARENA_R = 18;
const GRAVITY = 30;
export const PROPS = [
  { x: 7, z: 5, r: 1.15 },
  { x: -6.5, z: 6, r: 1.15 },
  { x: 1.5, z: -8, r: 1.35 },
  { x: -8, z: -4, r: 1.05 },
];

const REACH_Y = 1.8; // how far above or below the attacker a hit connects
const SLAM_REACH_Y = 3; // a downslam leaps, so it reaches a launched target at the top of its arc
const ATTACK_BUFFER = 0.2; // a tempo press during another move still comes out when that move ends
const TRACK_GAP = 1.3; // spacing a tracking move holds from the target it connected with
const CHAIN_RANGE = 4.5; // a chained tempo hit re-aims at its last target inside this distance
const PULL_MAX = 24; // top speed of an attraction pull
const LOW_HP = 0.45; // share of max hp under which low-health bonuses apply

export const CD_LENGTHS = {
  attract: 6.5,
  rook: 7.4,
  scholar: 9.5,
  passant: 5.6,
  double: 8,
  swindle: 6.2,
  fork: 7,
  scramble: 9,
  zwischen: 7.4,
  sacrifice: 8.2,
  file: 1.8,
  rank: 2.2,
  mate: 3.4,
  engine: 4.8,
  smother: 3.2,
  dash: 1,
};

export function createMatch() {
  const match = {
    t: 0,
    players: [],
    nextId: 1,
    events: [],
    projectiles: [],
    props: PROPS,
  };
  while (match.players.length < 5) addBot(match);
  return match;
}

export function addHuman(match, charId, name) {
  const p = spawn(match, charId, name || CHARS[charId].name, false);
  balance(match);
  return p;
}

export function removeHuman(match, id) {
  const i = match.players.findIndex((p) => p.id === id);
  if (i >= 0) match.players.splice(i, 1);
  balance(match);
}

export function applyInput(p, msg) {
  if (!p || !msg) return;
  p.input.forward = clamp(num(msg.forward), -1, 1);
  p.input.strafe = clamp(num(msg.strafe), -1, 1);
  if (typeof msg.camYaw === "number" && Number.isFinite(msg.camYaw)) p.input.camYaw = msg.camYaw;
  p.input.block = !!msg.block;
  if (msg.attack) p.input.attack = true;
  if (msg.jump) p.input.jump = true;
  if (msg.dash) p.input.dash = true;
  if (msg.special) p.input.special = true;
  if (msg.ult) p.input.ult = true;
  if (msg.taunt) p.input.taunt = true;
  if (msg.skill === 0 || msg.skill === 1 || msg.skill === 2 || msg.skill === 3) p.input.skill = msg.skill;
}

export function step(match, dt) {
  if (dt > 0.05) dt = 0.05;
  match.t += dt;
  balance(match);
  for (const p of match.players) {
    if (p.bot) think(match, p, dt);
    updatePlayer(match, p, dt);
    clearEdges(p.input);
  }
  separate(match);
  updateProjectiles(match, dt);
  if (match.events.length > 24) match.events.splice(0, match.events.length - 24);
}

export function snapshot(match) {
  return {
    t: match.t,
    players: match.players.map((p) => ({
      id: p.id,
      name: p.name,
      charId: p.charId,
      bot: !!p.bot,
      alt: p.alt,
      x: r2(p.x),
      y: r2(p.y),
      z: r2(p.z),
      yaw: r2(p.yaw),
      vx: r2(p.vx),
      vz: r2(p.vz),
      hp: Math.max(0, Math.ceil(p.hp)),
      maxHp: p.maxHp,
      meter: Math.floor(p.meter),
      alive: p.alive,
      ko: p.ko,
      deaths: p.deaths,
      kit: p.kit,
      action: p.action?.id || null,
      actionT: r2(p.action?.t || 0),
      react: p.react || null,
      reactT: r2(p.reactT || 0),
      blocking: !!(p.input.block && p.alive && p.stun <= 0 && !p.action),
      pin: p.pin > 0,
      iframe: p.iframe > 0,
      speech: p.speech ? { text: p.speech.text, mood: p.speech.mood } : null,
      cds: { ...p.cds },
      respawn: r2(p.respawn),
    })),
    projectiles: match.projectiles.map((pr) => ({
      kind: pr.kind,
      x: r2(pr.x),
      y: r2(pr.y),
      z: r2(pr.z),
      yaw: r2(pr.yaw || 0),
    })),
    events: match.events.slice(),
  };
}

export function consumeEvents(match) {
  match.events = [];
}

function balance(match) {
  while (match.players.length > 6) {
    const bot = match.players.find((p) => p.bot);
    if (!bot) break;
    match.players.splice(match.players.indexOf(bot), 1);
  }
  while (match.players.length < 6) addBot(match);
}

function addBot(match) {
  const charId = match.players.length % 2 === 0 ? "levy" : "hikaru";
  const p = spawn(match, charId, CHARS[charId].name, true);
  p.aiT = Math.random();
  return p;
}

function spawn(match, charId, name, bot) {
  const i = match.players.length;
  const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.2;
  const alt = match.players.filter((p) => p.charId === charId).length % 2;
  const p = {
    id: match.nextId++,
    charId: CHARS[charId] ? charId : "levy",
    name,
    bot: !!bot,
    alt,
    x: Math.cos(ang) * 12,
    y: 0,
    z: Math.sin(ang) * 12,
    yaw: Math.atan2(-Math.cos(ang), -Math.sin(ang)),
    vx: 0,
    vy: 0,
    vz: 0,
    hp: charId === "hikaru" ? 96 : 104,
    maxHp: charId === "hikaru" ? 96 : 104,
    meter: 0,
    alive: true,
    respawn: 0,
    ko: 0,
    deaths: 0,
    kit: "base",
    formT: 0,
    cds: {},
    stun: 0,
    iframe: 1.2,
    pin: charId === "levy" ? 1 : 0,
    pinCd: 0,
    counterT: 0,
    combo: 0,
    freeT: 1,
    m1: 0,
    m1T: 0,
    atkBuf: 0,
    chain: null,
    action: null,
    speech: null,
    onGround: true,
    slow: 0,
    input: blank(),
  };
  p.input.camYaw = p.yaw;
  match.players.push(p);
  return p;
}

function blank() {
  return {
    forward: 0,
    strafe: 0,
    camYaw: 0,
    jump: false,
    block: false,
    dash: false,
    attack: false,
    special: false,
    ult: false,
    taunt: false,
    skill: -1,
  };
}

function clearEdges(input) {
  input.jump = false;
  input.dash = false;
  input.attack = false;
  input.special = false;
  input.ult = false;
  input.taunt = false;
  input.skill = -1;
}

function updatePlayer(match, p, dt) {
  p.stun = Math.max(0, p.stun - dt);
  p.iframe = Math.max(0, p.iframe - dt);
  p.counterT = Math.max(0, p.counterT - dt);
  p.m1T = Math.max(0, p.m1T - dt);
  p.slow = Math.max(0, p.slow - dt);
  p.atkBuf = p.input.attack ? ATTACK_BUFFER : Math.max(0, p.atkBuf - dt);
  p.blockT = Math.max(0, (p.blockT || 0) - dt);
  p.reactT = Math.max(0, (p.reactT || 0) - dt);
  if ((p.reactT || 0) <= 0 && p.react === "down") {
    p.react = "getup";
    p.reactT = 0.42;
    p.stun = Math.max(p.stun, 0.42);
  } else if ((p.reactT || 0) <= 0) {
    p.react = null;
    p.reactOwner = null;
  }
  p.pinCd = Math.max(0, p.pinCd - dt);
  if (p.charId === "levy" && p.pin <= 0 && p.pinCd <= 0) p.pin = 1;
  for (const k of Object.keys(p.cds)) p.cds[k] = Math.max(0, p.cds[k] - dt);
  if (p.speech) {
    p.speech.life -= dt;
    if (p.speech.life <= 0) p.speech = null;
  }
  if (p.formT > 0) {
    p.formT -= dt;
    if (p.formT <= 0) p.kit = "base";
  }
  if (p.stun <= 0 && !p.action) p.freeT += dt;
  else p.freeT = 0;
  if (p.freeT > 0.45) p.combo = 0;

  if (!p.alive) {
    p.respawn -= dt;
    p.vx *= 0.9;
    p.vz *= 0.9;
    physics(p, dt, true);
    if (p.respawn <= 0) respawn(p);
    return;
  }

  if (p.input.block && p.action && p.action.id !== "dash" && p.stun <= 0) {
    p.action = null;
  }

  if (p.stun > 0) {
    p.action = null;
    if (!p.react) steer(p, 0.55);
    physics(p, dt, false);
    return;
  }

  if (p.action) {
    stepAction(match, p, dt);
    physics(p, dt, false);
    return;
  }

  if (p.counterT > 0) {
    p.yaw = p.input.camYaw;
    physics(p, dt, false);
    return;
  }

  p.yaw = p.input.camYaw;
  if (p.input.dash && (p.cds.dash || 0) <= 0) beginDash(match, p);
  else if (p.input.taunt) beginTaunt(match, p);
  else if (p.input.ult) beginUlt(match, p);
  else if (p.input.special) beginSpecial(match, p);
  else if (p.input.skill >= 0) beginSkill(match, p, p.input.skill);
  else if (p.atkBuf > 0) beginM1(match, p);
  if (p.action || p.counterT > 0) p.atkBuf = 0;

  if (!p.action && p.counterT <= 0) {
    steer(p, 1);
    if (p.input.jump && p.onGround) {
      p.vy = 9;
      p.onGround = false;
    }
  }
  physics(p, dt, false);
}

function steer(p, scale) {
  p.yaw = p.input.camYaw;
  const speed =
    (p.charId === "hikaru" ? 7.4 : 6.5) *
    (p.kit === "vessel" ? 1.12 : 1) *
    (p.slow > 0 ? 0.62 : 1) *
    (p.input.block ? 0.45 : 1) *
    scale;
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  const rx = Math.cos(p.yaw);
  const rz = -Math.sin(p.yaw);
  const wishX = fx * p.input.forward + rx * p.input.strafe;
  const wishZ = fz * p.input.forward + rz * p.input.strafe;
  const mag = Math.hypot(wishX, wishZ) || 1;
  p.vx = (wishX / mag) * speed * Math.min(1, mag);
  p.vz = (wishZ / mag) * speed * Math.min(1, mag);
  if (p.input.forward === 0 && p.input.strafe === 0) {
    p.vx *= 0.35;
    p.vz *= 0.35;
  }
}

function physics(p, dt, frozen) {
  if (!frozen) p.vy -= GRAVITY * dt;
  p.y += p.vy * dt;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  if (p.y <= 0) {
    p.y = 0;
    if (p.vy < 0) p.vy = 0;
    p.onGround = true;
  } else p.onGround = false;
  const d = Math.hypot(p.x, p.z);
  if (d > ARENA_R) {
    p.x *= ARENA_R / d;
    p.z *= ARENA_R / d;
  }
  for (const prop of PROPS) {
    const dx = p.x - prop.x;
    const dz = p.z - prop.z;
    const dist = Math.hypot(dx, dz);
    if (dist < prop.r + 0.45 && dist > 0.001) {
      const push = prop.r + 0.45 - dist;
      p.x += (dx / dist) * push;
      p.z += (dz / dist) * push;
    }
  }
  if (p.react === "up" && p.onGround && p.y <= 0) {
    p.react = "down";
    p.reactT = 0.6;
    p.stun = Math.max(p.stun, 0.6);
    p.vx *= 0.35;
    p.vz *= 0.35;
  }
  if (p.action?.id !== "dash") {
    const drag = p.stun > 0 ? 3 : 1.2;
    if (!p.action || p.action.speed) {
      /* velocity is owned by the action or the wish */
    } else {
      p.vx *= Math.exp(-drag * dt);
      p.vz *= Math.exp(-drag * dt);
    }
  }
}

function beginDash(match, p) {
  p.cds.dash = p.charId === "hikaru" ? 0.7 : 0.95;
  p.iframe = p.charId === "hikaru" ? 0.16 : 0.12;
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  p.vx = fx * (p.charId === "hikaru" ? 18 : 16);
  p.vz = fz * (p.charId === "hikaru" ? 18 : 16);
  p.action = { id: "dash", t: 0, dur: 0.18, hits: [], pose: "dash" };
  sfx(match, "whoosh", p.x, p.y + 1, p.z);
}

function beginTaunt(match, p) {
  const pool = p.charId === "levy" ? LEVY_TAUNTS : HIKARU_TAUNTS;
  const line = pool[(Math.random() * pool.length) | 0];
  say(p, line);
  sfx(match, "taunt", p.x, p.y + 1.4, p.z);
  p.action = { id: "taunt", t: 0, dur: 0.7, hits: [], pose: "taunt" };
  p.vx = 0;
  p.vz = 0;
}

function beginM1(match, p) {
  const chain = p.m1T > 0;
  // A chained hit stays on whoever the last one connected with.
  const target = chain && present(match, p.chain) && dist(p, p.chain) < CHAIN_RANGE ? p.chain : null;
  if (target) p.yaw = Math.atan2(target.x - p.x, target.z - p.z);
  const air = foes(match, p).some((o) => o.y > 0.75 && inFront(p, o, 2.8, 1.2, SLAM_REACH_Y));
  if (air) return beginDownslam(p, target);
  const max = p.charId === "hikaru" && p.kit === "base" ? 5 : 4;
  const index = chain ? p.m1 % max : 0;
  const upper = index === max - 2;
  const last = index === max - 1;
  const fast = p.charId === "hikaru";
  const dmgs = p.kit === "vessel" ? [6, 6, 8, 14] : fast ? [5, 5, 5, 7, 12] : [6, 6, 8, 13];
  const notes = p.charId === "levy" ? ["Nf3", "Bc4", "O-O", "Re1+"] : p.kit === "vessel" ? ["Rxg7", "Rxf7", "Qh7+", "Qf7#"] : ["e4", "c5", "Nf3", "d6", "d4"];
  p.action = {
    id: upper ? "uppercut" : "m1",
    t: 0,
    dur: upper ? 0.26 : last ? 0.4 : fast ? 0.22 : 0.26,
    pose: upper ? "uppercut" : last ? "kick" : "punch",
    hits: [
      {
        at: fast ? 0.05 : 0.07,
        done: false,
        dmg: dmgs[index] + (upper ? 2 : 0),
        // Chain hits stun until the next one can land, so the string is a true combo.
        stun: upper ? 0.4 : 0.36,
        kb: upper ? 1.5 : last ? 11 : 4.4,
        lift: upper ? 12 : 0,
        range: 2.4,
        arc: 1.1,
        popup: upper ? "UPPERCUT" : notes[index] || "check",
        poiseDmg: upper ? 18 : 12,
      },
    ],
    speed: upper ? 3 : last ? 2 : 6,
    track: true,
    target,
  };
  p.m1 = index + 1;
  p.m1T = 0;
}

function beginDownslam(p, target) {
  p.m1 = 0;
  p.m1T = 0;
  p.vy = Math.max(p.vy, 4);
  p.action = {
    id: "downslam",
    t: 0,
    dur: 0.42,
    pose: "downslam",
    track: true,
    target,
    hits: [
      {
        at: 0.16,
        done: false,
        dmg: 18,
        stun: 1.15,
        kb: 1.4,
        lift: 0,
        downslam: true,
        range: 2.9,
        arc: 1.25,
        reachY: SLAM_REACH_Y,
        popup: "DOWNSLAM",
        poiseDmg: 30,
        guardBreak: true,
      },
    ],
    speed: 4,
  };
}

function beginSkill(match, p, index) {
  if (p.charId === "levy") return levySkill(match, p, index);
  if (p.kit === "vessel") return vesselSkill(match, p, index);
  return hikaruSkill(match, p, index);
}

function levySkill(match, p, index) {
  if (index === 0 && ready(p, "attract")) {
    p.cds.attract = CD_LENGTHS.attract;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    match.projectiles.push({
      kind: "knight",
      x: p.x + fx * 0.8,
      y: 1.2,
      z: p.z + fz * 0.8,
      vx: fx * 12,
      vz: fz * 12,
      yaw: p.yaw,
      life: 0.65,
      owner: p.id,
      hit: false,
    });
    p.action = { id: "attract", t: 0, dur: 0.35, hits: [], pose: "cast" };
    banner(match, "ATTRACTION SACRIFICE", "the knight is hanging", p);
    return;
  }
  if (index === 1 && ready(p, "rook")) {
    p.cds.rook = CD_LENGTHS.rook;
    p.action = {
      id: "rook",
      t: 0,
      dur: 0.48,
      pose: "cast",
      hits: [
        {
          at: 0.28,
          done: false,
          dmg: 16,
          stun: 0.45,
          kb: 12,
          lift: 3,
          range: 3.4,
          arc: 0.8,
          bypass: true,
          popup: "THE ROOK",
          poiseDmg: 80,
        },
      ],
    };
    banner(match, "THE ROOK", "it was behind the bishop", p);
    return;
  }
  if (index === 2 && ready(p, "scholar")) {
    p.cds.scholar = CD_LENGTHS.scholar;
    const notes = [
      [5, "1. e4"],
      [5, "2. Qh5"],
      [6, "3. Bc4"],
      [12, "4. Qxf7"],
    ];
    p.action = {
      id: "scholar",
      t: 0,
      dur: 0.9,
      pose: "rush",
      speed: 8,
      track: true,
      poise: 26,
      hits: notes.map((n, i) => ({
        at: 0.1 + i * 0.18,
        done: false,
        dmg: n[0],
        stun: i === 3 ? 0.42 : 0.3,
        kb: i === 3 ? 10 : 1.5,
        lift: i === 3 ? 5 : 0,
        range: 2.4,
        arc: 1.1,
        popup: n[1],
        poiseDmg: 14,
      })),
    };
    banner(match, "SCHOLAR'S MATE", "four moves. as promised.", p);
    return;
  }
  if (index === 3 && ready(p, "passant")) {
    p.cds.passant = CD_LENGTHS.passant;
    p.iframe = 0.2;
    p.action = {
      id: "passant",
      t: 0,
      dur: 0.24,
      pose: "kick",
      speed: 22,
      hits: [
        {
          at: 0.12,
          done: false,
          dmg: 13,
          stun: 0.4,
          kb: 8,
          lift: 2,
          range: 2.5,
          arc: 1.4,
          through: { x: p.x, z: p.z },
          bypass: true,
          popup: "en passant",
          poiseDmg: 40,
        },
      ],
    };
    banner(match, "GOOGLE EN PASSANT", "holy hell", p);
    sfx(match, "passant", p.x, p.y + 1, p.z);
  }
}

function hikaruSkill(match, p, index) {
  if (index === 0 && ready(p, "swindle")) {
    p.cds.swindle = CD_LENGTHS.swindle;
    p.action = {
      id: "swindle",
      t: 0,
      dur: 0.55,
      pose: "punch",
      speed: 4,
      track: true,
      hits: [
        { at: 0.08, done: false, dmg: 8, stun: 0.32, kb: 2, lift: 0, range: 2.3, arc: 1, popup: "it's winning" },
      ],
      follow: { at: 0.4, dmg: 11, stun: 0.42, kb: 7, lift: 5, range: 2.5, arc: 1.1, bypass: true, popup: "THE SWINDLE" },
    };
    return;
  }
  if (index === 1 && ready(p, "fork")) {
    p.cds.fork = CD_LENGTHS.fork;
    p.vy = 7;
    p.onGround = false;
    p.action = {
      id: "fork",
      t: 0,
      dur: 0.55,
      pose: "kick",
      speed: 9,
      track: true,
      hits: [
        { at: 0.12, done: false, dmg: 7, stun: 0.28, kb: 2, range: 2.4, arc: 1.1, popup: "N fork" },
        { at: 0.3, done: false, dmg: 11, stun: 0.42, kb: 9, lift: 4, range: 2.5, arc: 1.2, popup: "king AND rook" },
      ],
    };
    banner(match, "FORK", "king and rook. both.", p);
    return;
  }
  if (index === 2 && ready(p, "scramble")) {
    p.cds.scramble = CD_LENGTHS.scramble;
    const notes = ["a4", "h4", "a5", "h5", "Ra6", "FLAG"];
    p.action = {
      id: "scramble",
      t: 0,
      dur: 0.85,
      pose: "rush",
      speed: 7,
      track: true,
      poise: 16,
      hits: notes.map((n, i) => ({
        at: 0.06 + i * 0.12,
        done: false,
        dmg: i === notes.length - 1 ? 8 : 3,
        stun: i === notes.length - 1 ? 0.4 : 0.24,
        kb: i === notes.length - 1 ? 8 : 1,
        lift: i === notes.length - 1 ? 3 : 0,
        range: 2.3,
        arc: 1.15,
        popup: n,
        slow: i === notes.length - 1,
      })),
    };
    banner(match, "TIME SCRAMBLE", "rook pawns. your clock hates this.", p);
    return;
  }
  if (index === 3 && ready(p, "zwischen")) {
    p.cds.zwischen = CD_LENGTHS.zwischen;
    p.counterT = 0.45;
    say(p, { text: "I'm not tilted. I'm not.", mood: "tilt" });
    banner(match, "ZWISCHENZUG", "he's not tilted", p);
  }
}

function vesselSkill(match, p, index) {
  if (index === 0 && ready(p, "file")) {
    p.cds.file = CD_LENGTHS.file;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    match.projectiles.push({
      kind: "slash",
      x: p.x + fx,
      y: 1.2,
      z: p.z + fz,
      vx: fx * 16,
      vz: fz * 16,
      yaw: p.yaw,
      life: 0.35,
      owner: p.id,
      hit: false,
      dmg: 13,
    });
    p.action = { id: "file", t: 0, dur: 0.28, hits: [], pose: "cast" };
    return;
  }
  if (index === 1 && ready(p, "rank")) {
    p.cds.rank = CD_LENGTHS.rank;
    p.action = {
      id: "rank",
      t: 0,
      dur: 0.48,
      pose: "rush",
      speed: 5,
      track: true,
      hits: [0, 1, 2, 3].map((i) => ({
        at: 0.06 + i * 0.09,
        done: false,
        dmg: i === 3 ? 8 : 4,
        lowBonus: 1.5,
        stun: i === 3 ? 0.4 : 0.24,
        kb: i === 3 ? 7 : 1,
        lift: i === 3 ? 3 : 0,
        range: 2.2,
        arc: 1.2,
        bypass: true,
        popup: i === 3 ? "seventh rank" : "rank",
        lowPopup: i === 3 ? "it's mate anyway" : "rank",
      })),
    };
    return;
  }
  if (index === 2 && ready(p, "mate")) {
    p.cds.mate = CD_LENGTHS.mate;
    p.action = {
      id: "mate",
      t: 0,
      dur: 0.55,
      pose: "cast",
      hits: [
        {
          at: 0.32,
          done: false,
          dmg: 18,
          stun: 0.48,
          kb: 11,
          lift: 3,
          range: 8,
          arc: 0.35,
          bypass: true,
          guardBreak: true,
          popup: "Qh7#",
          poiseDmg: 70,
        },
      ],
    };
    banner(match, "MATE IN ONE", "stockfish says this is the move", p);
    return;
  }
  if (index === 3 && ready(p, "engine")) {
    p.cds.engine = CD_LENGTHS.engine;
    p.action = {
      id: "engine",
      t: 0,
      dur: 0.62,
      pose: "cast",
      poise: 40,
      hits: [
        {
          at: 0.4,
          done: false,
          dmg: 20,
          stun: 0.5,
          kb: 13,
          lift: 2,
          range: 11,
          arc: 0.55,
          bypass: true,
          guardBreak: true,
          groundedOnly: true,
          popup: "ENGINE LINE",
          poiseDmg: 90,
        },
      ],
    };
    banner(match, "THE ENGINE LINE", "jump it. or don't.", p);
  }
}

function beginSpecial(match, p) {
  if (p.charId === "levy") {
    if (!ready(p, "double")) return;
    p.cds.double = CD_LENGTHS.double;
    p.action = {
      id: "double",
      t: 0,
      dur: 0.62,
      pose: "kick",
      speed: 6,
      track: true,
      hits: [
        { at: 0.1, done: false, dmg: 8, stun: 0.3, kb: 2, range: 2.5, arc: 1.15, popup: "check, the bishop" },
        {
          at: 0.34,
          done: false,
          dmg: 14,
          stun: 0.48,
          kb: 11,
          lift: 5,
          range: 2.7,
          arc: 1.2,
          bypass: true,
          guardBreak: true,
          popup: "DOUBLE CHECK",
          poiseDmg: 80,
        },
      ],
    };
    banner(match, "DOUBLE CHECK", "you can't block both. the king has to move.", p);
    return;
  }
  if (p.kit === "vessel") {
    if (!ready(p, "smother")) return;
    p.cds.smother = CD_LENGTHS.smother;
    p.action = {
      id: "smother",
      t: 0,
      dur: 0.48,
      pose: "kick",
      speed: 6,
      hits: [
        {
          at: 0.16,
          done: false,
          dmg: 18,
          stun: 0.5,
          kb: 6,
          lift: 3,
          range: 2.2,
          arc: 1,
          bypass: true,
          guardBreak: true,
          popup: "Nxf7#",
        },
      ],
    };
    banner(match, "SMOTHERED MATE", "his own pieces took the squares", p);
    return;
  }
  if (!ready(p, "sacrifice")) return;
  p.cds.sacrifice = CD_LENGTHS.sacrifice;
  p.action = {
    id: "sacrifice",
    t: 0,
    dur: 0.5,
    pose: "punch",
    speed: 5,
    hits: [
      {
        at: 0.2,
        done: false,
        dmg: 16,
        stun: 0.5,
        kb: 10,
        lift: 6,
        range: 2.5,
        arc: 1,
        bypass: true,
        guardBreak: true,
        bonus: 8,
        popup: "Qxh7!!",
      },
    ],
  };
  say(p, { text: "I hung it. On purpose. I knew that.", mood: "flat" });
  banner(match, "BRILLIANT SACRIFICE", "he hung the queen on purpose", p);
  sfx(match, "brilliant", p.x, p.y + 1.2, p.z);
}

function beginUlt(match, p) {
  if (p.kit === "vessel") {
    if (p.formT < 0.6) return;
    p.kit = "base";
    p.formT = 0;
    p.action = {
      id: "tablebase",
      t: 0,
      dur: 0.7,
      pose: "ult",
      poise: 60,
      hits: [
        {
          at: 0.28,
          done: false,
          dmg: 14,
          stun: 0.7,
          kb: 4,
          lift: 2,
          range: 4.5,
          arc: Math.PI,
          aoe: true,
          bypass: true,
          guardBreak: true,
          popup: "KQvK",
        },
        {
          at: 0.5,
          done: false,
          dmg: 16,
          stun: 0.7,
          kb: 12,
          lift: 6,
          range: 4.8,
          arc: Math.PI,
          aoe: true,
          bypass: true,
          guardBreak: true,
          popup: "FORCED MATE",
        },
      ],
    };
    banner(match, "TABLEBASE", "there is no defense", p);
    sfx(match, "ult", p.x, p.y + 1.2, p.z);
    return;
  }
  if (p.meter < 100) return;
  p.meter = 0;
  if (p.charId === "levy") {
    say(p, { text: "Alright. So. In this position, every defense loses.", mood: "teach" });
    p.action = {
      id: "domain",
      t: 0,
      dur: 0.7,
      pose: "ult",
      poise: 80,
      hits: [
        {
          at: 0.4,
          done: false,
          dmg: 30,
          stun: 1.15,
          kb: 7,
          lift: 4,
          range: 8.5,
          arc: Math.PI,
          aoe: true,
          bypass: true,
          guardBreak: true,
          popup: "BRILLIANT",
        },
      ],
    };
    banner(match, "UNLIMITED ANALYSIS", "domain expansion", p);
    sfx(match, "ult", p.x, p.y + 1.2, p.z);
  } else {
    say(p, { text: "Chat. Engine's in. I'm not tilted.", mood: "hype" });
    p.kit = "vessel";
    p.formT = 12;
    p.action = { id: "vessel", t: 0, dur: 0.45, hits: [], pose: "ult", poise: 70 };
    banner(match, "STOCKFISH HAS ENTERED", "the vessel is open", p);
    sfx(match, "ult", p.x, p.y + 1.2, p.z);
  }
}

function stepAction(match, p, dt) {
  const a = p.action;
  a.t += dt;
  if (a.id === "dash") {
    /* keep the burst */
  } else if (a.speed) {
    let speed = a.speed;
    const target = a.track && present(match, a.target) ? a.target : null;
    if (target) {
      // Once the move has connected, stay on that target instead of running past it.
      p.yaw = Math.atan2(target.x - p.x, target.z - p.z);
      speed = clamp((dist(p, target) - TRACK_GAP) / dt, 0, a.speed);
    }
    p.vx = Math.sin(p.yaw) * speed;
    p.vz = Math.cos(p.yaw) * speed;
  } else {
    p.vx *= Math.exp(-8 * dt);
    p.vz *= Math.exp(-8 * dt);
  }
  for (const hit of a.hits) {
    if (!hit.done && a.t >= hit.at) {
      hit.done = true;
      strike(match, p, hit);
    }
  }
  if (a.follow && !a.follow.done && a.t >= a.follow.at) {
    a.follow.done = true;
    strike(match, p, a.follow);
  }
  if (a.t >= a.dur) {
    if (a.id === "m1" || a.id === "uppercut") p.m1T = 0.55;
    p.action = null;
  }
}

function strike(match, p, hit) {
  const list = foes(match, p).filter((o) => {
    if (hit.groundedOnly && o.y > 0.95) return false;
    if (inFront(p, o, hit.range || 2.3, hit.arc ?? 1, hit.reachY)) return true;
    return !!hit.through && inWake(p, o, hit.through, 1.2);
  });
  list.sort((a, b) => dist(p, a) - dist(p, b));
  const victims = hit.aoe ? list : list.slice(0, 1);
  let landed = false;
  for (const def of victims) {
    const low = hit.lowBonus && def.hp < def.maxHp * LOW_HP;
    const spec = low ? { ...hit, dmg: hit.dmg + hit.lowBonus, popup: hit.lowPopup || hit.popup } : hit;
    const result = hurt(match, p, def, spec);
    if (!result) continue;
    landed = true;
    if (result === "hit" && hit.bonus && def.alive) {
      def.hp = Math.max(0, def.hp - hit.bonus);
      if (def.hp <= 0) kill(match, p, def);
    }
    if (p.action?.track && !p.action.target) p.action.target = def;
    p.chain = def;
  }
  if (landed) p.m1T = Math.max(p.m1T, 0.48);
}

// Resolves one hit. Returns false when nothing happened, otherwise how it resolved:
// "counter", "pin", "block", "armor" or "hit". Only "hit" means the target was struck clean.
function hurt(match, atk, def, spec) {
  if (!def.alive || def.iframe > 0) return false;
  if (ragdollBlocks(def, atk, spec)) return false;
  if (def.counterT > 0 && spec.counterable !== false) {
    def.counterT = 0;
    atk.action = null;
    atk.stun = 0;
    banner(match, "ZWISCHENZUG", "he's not tilted", [atk, def]);
    sfx(match, "counter", def.x, def.y + 1.2, def.z);
    say(def, { text: "I'm not tilted. I'm not.", mood: "tilt" });
    hurt(match, def, atk, {
      dmg: 16,
      stun: 0.55,
      kb: 11,
      lift: 5,
      bypass: true,
      guardBreak: true,
      counterable: false,
      popup: "zwischenzug",
    });
    return "counter";
  }
  const bypass = !!(spec.bypass || spec.guardBreak);
  if (!bypass && def.charId === "levy" && def.kit !== "vessel" && def.pin > 0) {
    def.pin = 0;
    def.pinCd = 5;
    banner(match, "ILLEGAL MOVE", "the piece is defended", [atk, def]);
    sfx(match, "illegal", def.x, def.y + 1.2, def.z);
    return "pin";
  }
  if (isBlocking(def, atk) && !spec.guardBreak && !spec.bypass) {
    def.hp = Math.max(0, def.hp - spec.dmg * 0.16);
    def.blockT = 0.16;
    sfx(match, "block", def.x, def.y + 1.2, def.z);
    if (def.hp <= 0) kill(match, atk, def);
    return "block";
  }
  if (def.action?.poise && (spec.poiseDmg || 10) < def.action.poise && !spec.guardBreak) {
    def.hp = Math.max(0, def.hp - spec.dmg * 0.65);
    if (def.hp <= 0) kill(match, atk, def);
    return "armor";
  }
  const scale = Math.max(0.45, 1 - def.combo * 0.055);
  const dmg = spec.dmg * scale;
  def.action = null;
  def.counterT = 0;
  def.hp = Math.max(0, def.hp - dmg);
  def.combo += 1;
  def.stun = Math.max(def.stun, spec.stun || 0.25);
  if (spec.downslam) {
    def.react = "down";
    def.reactT = 1.25;
    def.y = 0;
    def.vy = 0;
    def.onGround = true;
    def.vx *= 0.12;
    def.vz *= 0.12;
  } else if ((spec.lift || 0) > 3) {
    def.react = "up";
    def.reactT = 1.05;
  } else {
    def.react = "back";
    def.reactT = Math.max(0.45, spec.stun || 0.3);
    def.vy = 0;
    def.onGround = true;
  }
  def.reactOwner = atk?.id ?? null;
  const dx = def.x - atk.x;
  const dz = def.z - atk.z;
  const len = Math.hypot(dx, dz) || 1;
  if (spec.pull) {
    // Drag the target in so it arrives `pull` units from the attacker as its stun runs out.
    const speed = Math.min(PULL_MAX, Math.max(0, len - spec.pull) / def.stun);
    def.vx = -(dx / len) * speed;
    def.vz = -(dz / len) * speed;
  } else {
    def.vx = (dx / len) * (spec.kb || 3);
    def.vz = (dz / len) * (spec.kb || 3);
  }
  if (spec.lift) {
    def.vy = spec.lift;
    def.onGround = false;
  }
  if (spec.downslam) {
    def.vx = 0;
    def.vz = 0;
    def.vy = 0;
    def.y = 0;
    def.onGround = true;
  }
  if (spec.slow) def.slow = Math.max(def.slow, 2);
  atk.meter = Math.min(100, atk.meter + 5 + dmg * 0.25);
  def.meter = Math.min(100, def.meter + 2 + dmg * 0.1);
  match.events.push({
    type: "hit",
    atkId: atk?.id ?? null,
    defId: def.id,
    x: def.x,
    y: def.y + 1.7,
    z: def.z,
    text: spec.popup || String(Math.round(dmg)),
    sound: dmg >= 11 ? "heavy" : "hit",
  });
  if (def.hp <= 0) kill(match, atk, def);
  return "hit";
}

function ragdollBlocks(def, atk, spec) {
  if (def.react !== "up" && def.react !== "back" && def.react !== "down" && def.react !== "getup") return false;
  if (def.react === "down" || def.react === "getup") return true;
  if (!atk || def.reactOwner !== atk.id) return true;
  if (def.react === "up") return !spec.downslam;
  return false;
}

function kill(match, atk, def) {
  if (!def.alive) return;
  def.alive = false;
  def.hp = 0;
  def.action = null;
  def.respawn = 4;
  def.deaths += 1;
  if (atk && atk !== def) {
    atk.ko += 1;
    atk.meter = Math.min(100, atk.meter + 18);
  }
  sfx(match, "ko", def.x, def.y + 1.4, def.z);
  match.events.push({
    type: "ko",
    killerId: atk?.id,
    victimId: def.id,
    killerChar: atk?.charId,
    victimChar: def.charId,
    killerName: atk?.name || "the clock",
    victimName: def.name,
  });
}

function respawn(p) {
  const ang = Math.random() * Math.PI * 2;
  p.alive = true;
  p.hp = p.maxHp;
  p.x = Math.cos(ang) * 13;
  p.z = Math.sin(ang) * 13;
  p.y = 0;
  p.vy = 0;
  p.vx = 0;
  p.vz = 0;
  p.yaw = Math.atan2(-Math.cos(ang), -Math.sin(ang));
  p.input.camYaw = p.yaw;
  p.iframe = 1.6;
  p.stun = 0;
  p.action = null;
  p.atkBuf = 0;
  p.chain = null;
  p.kit = "base";
  p.formT = 0;
  p.combo = 0;
  p.react = null;
  p.reactT = 0;
  p.reactOwner = null;
}

function updateProjectiles(match, dt) {
  for (const pr of match.projectiles) {
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.z += pr.vz * dt;
    if (pr.hit || pr.life <= 0) {
      if (pr.kind === "knight" && !pr.expired) {
        pr.expired = true;
        knightPop(match, pr);
      }
      continue;
    }
    const owner = match.players.find((p) => p.id === pr.owner);
    if (!owner) continue;
    for (const def of foes(match, owner)) {
      const d = Math.hypot(def.x - pr.x, def.z - pr.z);
      if (d < 1.15 && Math.abs(def.y - pr.y) < 1.6) {
        pr.hit = true;
        pr.life = 0;
        if (pr.kind === "knight") knightPop(match, pr);
        else {
          hurt(match, owner, def, {
            dmg: pr.dmg || 12,
            stun: 0.35,
            kb: 9,
            lift: 2,
            bypass: true,
            popup: "open file",
            counterable: true,
          });
        }
        break;
      }
    }
  }
  match.projectiles = match.projectiles.filter((pr) => pr.life > 0);
}

function knightPop(match, pr) {
  pr.expired = true;
  const owner = match.players.find((p) => p.id === pr.owner);
  if (!owner) return;
  for (const def of foes(match, owner)) {
    if (Math.hypot(def.x - pr.x, def.z - pr.z) < 4.2) {
      hurt(match, owner, def, {
        dmg: 10,
        stun: 0.35,
        pull: 1.6,
        lift: 1,
        popup: "he took the knight",
        counterable: true,
      });
    }
  }
}

function think(match, p, dt) {
  p.aiT -= dt;
  if (p.aiT > 0 || !p.alive) return;
  p.aiT = 0.14 + Math.random() * 0.12;
  const foes = living(match).filter((o) => o !== p);
  if (!foes.length) {
    p.input.forward = 0;
    return;
  }
  foes.sort((a, b) => dist(p, a) - dist(p, b));
  const t = foes[0];
  const dx = t.x - p.x;
  const dz = t.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  p.input.camYaw = Math.atan2(dx, dz);
  p.yaw = p.input.camYaw;
  p.input.block = !!(t.action && d < 3.2 && Math.random() < 0.4);
  p.input.forward = 0;
  p.input.strafe = 0;
  if (p.stun > 0 || p.action || p.counterT > 0) return;
  if (p.meter >= 100 && d < 8 && Math.random() < 0.45) {
    p.input.ult = true;
    return;
  }
  if (d > 2.8) {
    p.input.forward = 1;
    if (d > 7 && (p.cds.dash || 0) <= 0 && Math.random() < 0.35) p.input.dash = true;
    if (p.charId === "levy" && ready(p, "attract") && Math.random() < 0.5) p.input.skill = 0;
    else if (p.charId === "hikaru" && p.kit === "base" && ready(p, "fork") && d < 7 && Math.random() < 0.4) p.input.skill = 1;
    else if (p.kit === "vessel" && ready(p, "file")) p.input.skill = 0;
    return;
  }
  if (p.input.block) return;
  if (p.charId === "levy") {
    if (ready(p, "double") && Math.random() < 0.45) return (p.input.special = true);
    if (ready(p, "scholar") && Math.random() < 0.4) return (p.input.skill = 2);
    if (ready(p, "rook") && Math.random() < 0.45) return (p.input.skill = 1);
    if (ready(p, "passant") && Math.random() < 0.3) return (p.input.skill = 3);
  } else if (p.kit === "vessel") {
    if (ready(p, "smother") && d < 2.4 && Math.random() < 0.5) return (p.input.special = true);
    if (ready(p, "rank") && d < 2.4) return (p.input.skill = 1);
    if (ready(p, "mate") && Math.random() < 0.4) return (p.input.skill = 2);
    if (ready(p, "engine") && Math.random() < 0.25) return (p.input.skill = 3);
  } else {
    if (ready(p, "sacrifice") && Math.random() < 0.4) return (p.input.special = true);
    if (ready(p, "zwischen") && t.action && Math.random() < 0.5) return (p.input.skill = 3);
    if (ready(p, "scramble") && Math.random() < 0.35) return (p.input.skill = 2);
    if (ready(p, "swindle") && Math.random() < 0.45) return (p.input.skill = 0);
  }
  p.input.attack = true;
  p.input.forward = d > 1.7 ? 1 : 0;
}

function separate(match) {
  const list = match.players.filter((p) => p.alive);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.iframe > 0 || b.iframe > 0) continue;
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.9 && d > 0.001) {
        const push = (0.9 - d) / 2;
        a.x += (dx / d) * push;
        a.z += (dz / d) * push;
        b.x -= (dx / d) * push;
        b.z -= (dz / d) * push;
      }
    }
  }
}

function living(match) {
  return match.players.filter((p) => p.alive);
}

function foes(match, p) {
  return match.players.filter((o) => o !== p && o.alive);
}

// Still in the match and standing: a disconnected player keeps `alive` set.
function present(match, o) {
  return !!o && o.alive && match.players.includes(o);
}

function ready(p, key) {
  return (p.cds[key] || 0) <= 0;
}

function say(p, line) {
  const text = typeof line === "string" ? line : line.text;
  const mood = typeof line === "string" ? "default" : line.mood || "default";
  p.speech = { text, mood, life: 2.3 };
}

function banner(match, text, sub, who) {
  let ids = null;
  if (Array.isArray(who)) ids = who.map((w) => (w && typeof w === "object" ? w.id : w));
  else if (who && typeof who === "object") ids = [who.id];
  else if (who != null) ids = [who];
  match.events.push({ type: "banner", text, sub, ids });
}

function sfx(match, sound, x, y, z) {
  match.events.push({ type: "sfx", sound, x, y, z });
}

function isBlocking(def, atk) {
  if (!def.input.block || def.stun > 0 || !def.onGround) return false;
  if (def.action && def.action.id !== "dash") return false;
  const dx = atk.x - def.x;
  const dz = atk.z - def.z;
  const ang = Math.atan2(dx, dz);
  return Math.abs(angleDiff(ang, def.yaw)) < 1.15;
}

function inFront(a, b, range, arc, reachY = REACH_Y) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  if (dist > range || Math.abs(a.y - b.y) > reachY) return false;
  const ang = Math.atan2(dx, dz);
  return Math.abs(angleDiff(ang, a.yaw)) <= arc;
}

// True when b stands in the lane a has travelled from `from` to where it is now.
function inWake(a, b, from, width) {
  const lx = a.x - from.x;
  const lz = a.z - from.z;
  const len = Math.hypot(lx, lz);
  if (len < 0.001 || Math.abs(a.y - b.y) > REACH_Y) return false;
  const along = ((b.x - from.x) * lx + (b.z - from.z) * lz) / len;
  const side = Math.abs((b.x - from.x) * lz - (b.z - from.z) * lx) / len;
  return along >= 0 && along <= len && side <= width;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function r2(n) {
  return Math.round(n * 100) / 100;
}
