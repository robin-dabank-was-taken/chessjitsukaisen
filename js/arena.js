import { CHARS, HIKARU_TAUNTS, LEVY_TAUNTS } from "./data.js";

export const ARENA_R = 18;
const GRAVITY = 30;
export const PROPS = [
  { x: 7, z: 5, r: 1.15 },
  { x: -6.5, z: 6, r: 1.15 },
  { x: 1.5, z: -8, r: 1.35 },
  { x: -8, z: -4, r: 1.05 },
];
export const SQUARE = 40 / 24; // one square of the floor texture

const REACH_Y = 1.8; // how far above or below the attacker a hit connects
const SLAM_REACH_Y = 3; // a downslam dives, so it reaches a launched target at the top of its arc
const ATTACK_BUFFER = 0.2; // a tempo press during another move still comes out when that move ends
const TRACK_GAP = 1.3; // spacing a tracking move holds from the target it connected with
const CHAIN_RANGE = 4.5; // a chained tempo hit re-aims at its last target inside this distance
const HOLD_SPEED = 22; // how fast a held target is dragged to its spot in front of the holder
const CHEST = 1.3; // chest height above a fighter's feet
const GUARD_OVER = 1.2; // the guard covers sources up to this far above the defender's chest
const GUARD_ARC = Math.PI / 3; // half-width of the 120 degree block cone
const CHIP = 0.16; // share of a blocked hit that still goes through
const SLAM_OVERHEAD = 2.1; // a downslam swings from this far above where the dive started

const AWAKEN = {
  levy: { kit: "awakened", time: 20, heal: 20 },
  hikaru: { kit: "vessel", time: 18, heal: 20 },
};
const ONCE = ["purple", "infinite", "castle"]; // once per awakening

export const CD_LENGTHS = {
  dash: 1,
  attract: 9,
  rook: 12,
  scholar: 13,
  double: 13,
  passant: 12,
  blueMax: 14,
  redMax: 10,
  purple: AWAKEN.levy.time,
  infinite: AWAKEN.levy.time,
  scramble: 12,
  fork: 13,
  swindle: 14,
  zwischen: 14,
  takeback: 2,
  dismantle: 9,
  open: 22,
  rush: 10,
  castle: AWAKEN.hikaru.time,
  cleave: 12,
};

export function createMatch() {
  const match = {
    t: 0,
    players: [],
    nextId: 1,
    events: [],
    projectiles: [],
    zones: [],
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
  p.input.jumpHeld = !!msg.jumpHeld;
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
  balance(match);
  advance(match, dt);
}

function advance(match, dt) {
  match.t += dt;
  for (const p of match.players) if (p.bot) think(match, p, dt);
  botPresses(match);
  for (const p of match.players) {
    updatePlayer(match, p, dt);
    clearEdges(p.input);
  }
  separate(match);
  updateProjectiles(match, dt);
  updateZones(match, dt);
  if (match.events.length > 40) match.events.splice(0, match.events.length - 40);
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
      awakeT: r2(p.awakeT),
      awakeMax: AWAKEN[p.charId].time,
      action: p.action?.id || null,
      pose: p.action?.pose || (p.counterT > 0 ? "counter" : null),
      actionT: r2(p.action?.t || 0),
      react: p.react || null,
      reactT: r2(p.reactT || 0),
      blocking: canBlock(p),
      guarding: !!(p.input.block && p.alive),
      stunned: !!(p.alive && (p.stun > 0 || p.heldBy || p.freezeT > 0)),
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
    zones: match.zones.map((z) => ({
      id: z.id,
      kind: z.kind,
      x: r2(z.x),
      z: r2(z.z),
      r: z.r,
      t: r2(z.t),
      life: z.life,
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
  const id = CHARS[charId] ? charId : "levy";
  const alt = match.players.filter((p) => p.charId === id).length % 2;
  const p = {
    id: match.nextId++,
    charId: id,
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
    hp: id === "hikaru" ? 96 : 104,
    maxHp: id === "hikaru" ? 96 : 104,
    meter: 0,
    alive: true,
    respawn: 0,
    ko: 0,
    deaths: 0,
    kit: "base",
    awakeT: 0,
    cds: {},
    stun: 0,
    iframe: 1.2,
    pin: id === "levy" ? 1 : 0,
    pinCd: 0,
    counterT: 0,
    combo: 0,
    freeT: 1,
    m1: 0,
    m1T: 0,
    atkBuf: 0,
    chain: null,
    action: null,
    heldBy: null,
    heldAction: null,
    heldT: 0,
    holdGap: 1.2,
    freezeT: 0,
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
    jumpHeld: false,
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
  if (p.reactT <= 0 && p.react === "down") {
    p.react = "getup";
    p.reactT = 0.42;
    p.stun = Math.max(p.stun, 0.42);
  } else if (p.reactT <= 0 && p.react !== "held") {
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
  if (p.awakeT > 0) {
    p.awakeT -= dt;
    if (p.awakeT <= 0) endAwakening(match, p);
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

  if (p.freezeT > 0) {
    p.freezeT -= dt;
    p.stun = Math.max(p.stun, 0.05);
    p.action = null;
    p.counterT = 0;
    p.vx = 0;
    p.vz = 0;
    if (p.freezeT <= 0 && p.react === "frozen") p.react = null;
    physics(p, dt, false);
    return;
  }

  if (followHolder(match, p, dt)) return;

  if (p.stun > 0) {
    p.action = null;
    if (!p.react) steer(p, 0.55);
    physics(p, dt, false);
    return;
  }

  if (p.action) {
    pressDuring(match, p);
    if (p.action) {
      stepAction(match, p, dt);
      if (p.action?.walk) steer(p, p.action.walk);
      physics(p, dt, !!p.action?.hover);
      return;
    }
  }

  if (p.counterT > 0) {
    p.yaw = p.input.camYaw;
    physics(p, dt, false);
    return;
  }

  p.yaw = p.input.camYaw;
  const kit = KITS[p.charId][p.kit];
  if (p.input.dash && (p.cds.dash || 0) <= 0) beginDash(match, p);
  else if (p.input.taunt) beginTaunt(match, p);
  else if (p.input.ult) awaken(match, p);
  else if (p.input.special) kit.special(match, p);
  else if (p.input.skill >= 0) kit.skills[p.input.skill](match, p);
  else if (p.atkBuf > 0) tempo(match, p);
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

// Presses that land while a move is running: Takeback, and the Brilliant Move window.
function pressDuring(match, p) {
  const a = p.action;
  if (p.input.skill >= 0 && a.onPress) a.onPress(match, p, a, p.input.skill);
  if (p.input.special && p.charId === "hikaru" && p.kit === "base") takeback(match, p);
}

// A held fighter is carried in front of the holder until the holder's move lets go.
function followHolder(match, p, dt) {
  const by = p.heldBy;
  if (!by) return false;
  p.heldT -= dt;
  if (p.heldT <= 0 || !present(match, by) || by.action !== p.heldAction) {
    release(p);
    p.stun = Math.min(p.stun, 0.2);
    return false;
  }
  const f = forward(by);
  const tx = by.x + f.x * p.holdGap;
  const tz = by.z + f.z * p.holdGap;
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  const stepLen = Math.min(d, HOLD_SPEED * dt);
  if (d > 0.001) {
    p.x += (dx / d) * stepLen;
    p.z += (dz / d) * stepLen;
  }
  p.y += (by.y - p.y) * Math.min(1, dt * 12);
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = Math.atan2(by.x - p.x, by.z - p.z);
  p.stun = Math.max(p.stun, 0.1);
  p.action = null;
  p.counterT = 0;
  physics(p, dt, true);
  return true;
}

function grab(def, by, secs, gap = 1.2) {
  def.heldBy = by;
  def.heldAction = by.action;
  def.heldT = secs;
  def.holdGap = gap;
  def.react = "held";
  def.reactT = secs;
  def.reactOwner = by.id;
  def.stun = Math.max(def.stun, secs);
  def.action = null;
  def.vx = 0;
  def.vz = 0;
}

function release(def) {
  def.heldBy = null;
  def.heldAction = null;
  def.heldT = 0;
  if (def.react === "held") {
    def.react = null;
    def.reactT = 0;
  }
}

function freeze(def, secs) {
  if (!def.alive) return;
  release(def);
  def.freezeT = secs;
  def.action = null;
  def.counterT = 0;
  def.react = "frozen";
  def.reactT = secs;
  def.vx = 0;
  def.vz = 0;
}

function steer(p, scale) {
  p.yaw = p.input.camYaw;
  const speed =
    (p.charId === "hikaru" ? 7.4 : 6.5) *
    (p.kit !== "base" ? 1.12 : 1) *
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
  if (!p.action && p.stun > 0) {
    p.vx *= Math.exp(-3 * dt);
    p.vz *= Math.exp(-3 * dt);
  }
}

function beginDash(match, p) {
  p.cds.dash = p.charId === "hikaru" ? 0.7 : 0.95;
  p.iframe = p.charId === "hikaru" ? 0.16 : 0.12;
  const f = forward(p);
  const speed = p.charId === "hikaru" ? 18 : 16;
  p.vx = f.x * speed;
  p.vz = f.z * speed;
  p.action = { id: "dash", t: 0, dur: 0.18, hits: [], pose: "dash", keep: true };
  sfx(match, "whoosh", p.x, p.y + 1, p.z);
}

function beginTaunt(match, p) {
  const pool = p.charId === "levy" ? LEVY_TAUNTS : HIKARU_TAUNTS;
  say(p, pool[(Math.random() * pool.length) | 0]);
  sfx(match, "taunt", p.x, p.y + 1.4, p.z);
  p.action = { id: "taunt", t: 0, dur: 0.7, hits: [], pose: "taunt" };
  p.vx = 0;
  p.vz = 0;
}

function act(p, a) {
  p.action = { t: 0, hits: [], flags: {}, ...a };
  return p.action;
}

/* ---------------- tempo ---------------- */

const TEMPO = {
  levy: { dmg: [5, 5, 6, 10], notes: ["Nf3", "Bc4", "O-O", "Re1+"] },
  hikaru: { dmg: [4, 4, 4, 5, 9], notes: ["e4", "c5", "Nf3", "d6", "d4"] },
  vessel: { dmg: [5, 5, 6, 9], notes: ["Rxg7", "Rxf7", "Qh7+", "Qf7#"] },
};

function tempo(match, p) {
  const shrine = p.kit === "vessel";
  if (!shrine && !p.onGround && p.vy < 0) return downslam(match, p);
  const chain = p.m1T > 0;
  // A chained hit stays on whoever the last one connected with.
  const target = chain && present(match, p.chain) && dist(p, p.chain) < (shrine ? 8 : CHAIN_RANGE) ? p.chain : null;
  if (target) face(p, target);
  const set = shrine ? TEMPO.vessel : TEMPO[p.charId];
  const max = set.dmg.length;
  const index = chain ? p.m1 % max : 0;
  const last = index === max - 1;
  const upper = last && !shrine && p.input.jumpHeld;
  const fast = p.charId === "hikaru";
  const at = fast ? 0.05 : 0.07;
  act(p, {
    id: upper ? "uppercut" : "m1",
    m1: true,
    dur: upper ? 0.3 : last ? 0.4 : fast ? 0.22 : 0.26,
    pose: shrine ? "swipe" : upper ? "uppercut" : last ? "kick" : index % 2 ? "punch2" : "punch",
    feint: { windup: at },
    speed: shrine ? 0 : upper ? 3 : last ? 2 : 6,
    track: !shrine,
    target,
    hits: [
      {
        at,
        dmg: set.dmg[index] + (upper ? 1 : 0),
        stun: last ? 0.5 : 0.36,
        kb: upper ? 1.5 : last ? 11 : shrine ? 2 : 4.4,
        lift: upper ? 12 : 0,
        range: shrine ? 7 : 2.4,
        arc: shrine ? 0.32 : 1.1,
        anyAngle: shrine,
        popup: upper ? "UPPERCUT" : set.notes[index],
        kind: upper ? "uppercut" : last ? "heavy" : "hit",
        poiseDmg: upper || last ? 18 : 12,
      },
    ],
  });
  if (shrine) sfx(match, "slash", p.x, p.y + 1.2, p.z);
  p.m1 = index + 1;
  p.m1T = 0;
}

function downslam(match, p) {
  const target = p.m1T > 0 && present(match, p.chain) && dist(p, p.chain) < CHAIN_RANGE ? p.chain : null;
  if (target) face(p, target);
  p.m1 = 0;
  p.m1T = 0;
  p.vy = Math.min(p.vy, -14);
  act(p, {
    id: "downslam",
    dur: 0.42,
    pose: "downslam",
    speed: 4,
    track: true,
    target,
    startY: p.y,
    script(match, p, a) {
      if (a.flags.hit || !(p.onGround || a.t >= 0.16)) return;
      a.flags.hit = true;
      strike(match, p, {
        range: 2.9,
        arc: 1.25,
        reachY: SLAM_REACH_Y,
        dmg: 18,
        stun: 1.15,
        kb: 1.4,
        downslam: true,
        hitsLaunched: true,
        poiseDmg: 30,
        popup: "DOWNSLAM",
        kind: "downslam",
        from: { x: p.x, y: a.startY + SLAM_OVERHEAD, z: p.z },
      });
    },
  });
}

/* ---------------- Levy, base ---------------- */

function attract(match, p) {
  if (!ready(p, "attract")) return;
  p.cds.attract = CD_LENGTHS.attract;
  act(p, {
    id: "attract",
    pose: "cast",
    dur: 0.5,
    script(match, p, a) {
      if (!a.flags.cast && a.t >= 0.22) {
        a.flags.cast = true;
        const t = aim(match, p, 9, 0.55);
        const f = forward(p);
        if (!t) {
          fx(match, "piece", { piece: "knight", color: "#79c7ff", x: p.x + f.x * 6, z: p.z + f.z * 6, drop: true });
          return;
        }
        face(p, t);
        fx(match, "squares", { x1: t.x, z1: t.z, x2: p.x, z2: p.z, color: "#79c7ff" });
        fx(match, "piece", { piece: "knight", color: "#79c7ff", x: t.x, z: t.z, drop: true });
        const r = hurt(match, p, t, { dmg: 5, stun: 0.6, kb: 0, popup: "he took the knight" });
        if (r === "hit") {
          grab(t, p, 0.7, 1.4);
          a.flags.held = true;
          a.dur = 0.9;
        }
      }
      if (a.flags.held && !a.flags.kick && a.t >= 0.62) {
        a.flags.kick = true;
        a.pose = "kick";
        hitHeld(match, p, { dmg: 7.5, stun: 0.5, kb: 7, unblockable: true, release: true, popup: "Nxf7", kind: "heavy" });
      }
    },
  });
  banner(match, "ATTRACTION SACRIFICE", "the knight is hanging", p);
}

function rook(match, p) {
  if (!ready(p, "rook")) return;
  p.cds.rook = CD_LENGTHS.rook;
  act(p, {
    id: "rook",
    pose: "cast",
    dur: 0.6,
    script(match, p, a) {
      if (a.flags.fired || a.t < 0.35) return;
      a.flags.fired = true;
      shoot(match, p, {
        kind: "rook",
        speed: 18,
        life: 0.7,
        r: 1.1,
        onHit: (match, pr, def, owner) => redBurst(match, owner, pr.x, pr.z),
        onEnd: (match, pr, owner) => redBurst(match, owner, pr.x, pr.z),
      });
    },
  });
  banner(match, "DISCOVERED ROOK", "it was behind the bishop", p);
}

function redBurst(match, owner, x, z) {
  fx(match, "burst", { x, z, r: 4.5, color: "#ff5a3c" });
  sfx(match, "heavy", x, 1, z);
  for (const def of foes(match, owner)) {
    if (Math.hypot(def.x - x, def.z - z) > 4.5) continue;
    hurt(match, owner, def, {
      dmg: 12.5,
      blockScale: 0.5,
      blockNoKill: true,
      stun: 0.5,
      kb: 14,
      lift: 5,
      from: { x, y: 1, z },
      popup: "THE ROOK",
      kind: "heavy",
    });
  }
}

const SCHOLAR = [
  [0.1, 0.6, "e5"],
  [0.18, 0.6, ""],
  [0.26, 0.6, "Nc6"],
  [0.34, 0.6, ""],
  [0.42, 0.6, "Nf6??"],
  [0.5, 0.6, ""],
  [0.58, 0.6, ""],
  [0.66, 0.6, ""],
  [0.82, 2, "2. Qh5"],
  [1.02, 2, "3. Bc4"],
];

function scholar(match, p) {
  if (!ready(p, "scholar")) return;
  p.cds.scholar = CD_LENGTHS.scholar;
  act(p, {
    id: "scholar",
    pose: "kick",
    dur: 0.45,
    speed: 5,
    script(match, p, a) {
      if (a.flags.opened || a.t < 0.12) return;
      a.flags.opened = true;
      const t = strike(match, p, { range: 2.4, arc: 1.1, dmg: 1.25, stun: 0.5, kb: 0, unblockable: true, popup: "1. e4" });
      if (!t || t.result !== "hit") return;
      grab(t.def, p, 1.6, 1.2);
      a.speed = 0;
      a.pose = "rush";
      a.dur = a.t + 1.45;
      banner(match, "SCHOLAR'S MATE", "four moves. as promised.", p);
      for (const [off, dmg, note] of SCHOLAR) {
        a.hits.push({ at: a.t + off, held: true, dmg, stun: 0.4, noScale: true, unblockable: true, popup: note, quiet: !note, piece: true });
      }
      a.hits.push({
        at: a.t + 1.25,
        held: true,
        dmg: 5,
        stun: 0.6,
        kb: 12,
        lift: 6,
        unblockable: true,
        release: true,
        popup: "4. Qxf7#",
        kind: "heavy",
      });
    },
  });
}

function double(match, p) {
  if (!ready(p, "double")) return;
  p.cds.double = CD_LENGTHS.double;
  act(p, {
    id: "double",
    pose: "kick",
    dur: 0.62,
    speed: 6,
    track: true,
    hits: [
      {
        at: 0.12,
        range: 2.4,
        arc: 1.1,
        dmg: 6,
        stun: 0.6,
        kb: 1.5,
        lift: 7,
        popup: "Bb5+",
        onHit(match, p, a, def, result) {
          if (result !== "hit") return;
          a.flags.kicked = true;
          a.target = def;
          p.vy = 6.5;
          p.onGround = false;
          fx(match, "double", { x: def.x, z: def.z });
        },
      },
      {
        at: 0.34,
        needs: "kicked",
        onTarget: true,
        range: 3.5,
        dmg: 4,
        stun: 0.7,
        kb: 2,
        lift: 9,
        unblockable: true,
        hitsLaunched: true,
        popup: "DOUBLE CHECK",
        kind: "uppercut",
      },
    ],
  });
  banner(match, "DOUBLE CHECK", "you can't block both", p);
}

function passant(match, p) {
  if (!ready(p, "passant")) return;
  const t = aim(match, p, 12, 0.5);
  if (!t) return;
  p.cds.passant = CD_LENGTHS.passant;
  const from = { x: p.x, z: p.z };
  const air = t.y > 0.8 || t.react === "up";
  if (air) {
    const back = norm(from.x - t.x, from.z - t.z);
    p.x = t.x + back.x * 0.6;
    p.z = t.z + back.z * 0.6;
    p.y = t.y + 1.3;
    p.vy = 0;
    face(p, t);
    act(p, {
      id: "passant",
      pose: "downslam",
      dur: 0.38,
      hover: true,
      target: t,
      hits: [
        {
          at: 0.08,
          onTarget: true,
          range: 3,
          dmg: 8,
          stun: 0.7,
          kb: 2,
          unblockable: true,
          hitsLaunched: true,
          slamDown: true,
          popup: "en passant",
          kind: "downslam",
        },
      ],
    });
  } else {
    const back = norm(from.x - t.x, from.z - t.z);
    p.x = t.x + back.x * 1.3;
    p.z = t.z + back.z * 1.3;
    face(p, t);
    act(p, { id: "passant", pose: "cast", dur: 0.2 });
  }
  p.iframe = Math.max(p.iframe, 0.15);
  fx(match, "squares", { x1: from.x, z1: from.z, x2: p.x, z2: p.z, color: "#79c7ff", pair: true });
  fx(match, "piece", { piece: "pawn", color: "#79c7ff", x: from.x, z: from.z, ghost: true });
  banner(match, "GOOGLE EN PASSANT", "holy hell", p);
  sfx(match, "passant", p.x, p.y + 1, p.z);
}

/* ---------------- Levy, awakened ---------------- */

function blueMax(match, p) {
  if (!ready(p, "blueMax")) return;
  p.cds.blueMax = CD_LENGTHS.blueMax;
  const f = forward(p);
  const a = act(p, { id: "blueMax", pose: "cast", dur: 2, walk: 0.7, poise: 20 });
  zone(match, {
    kind: "vortex",
    owner: p.id,
    x: p.x + f.x * 4,
    z: p.z + f.z * 4,
    r: 3.4,
    life: 2,
    every: 0.1,
    action: a,
    update(match, z, dt) {
      const o = byId(match, z.owner);
      if (!o || !o.alive || o.action !== z.action) {
        z.life = z.t;
        return;
      }
      const g = forward(o);
      const goal = norm(o.x + g.x * 5 - z.x, o.z + g.z * 5 - z.z);
      const gap = Math.hypot(o.x + g.x * 5 - z.x, o.z + g.z * 5 - z.z);
      const stepLen = Math.min(gap, 7 * dt);
      z.x += goal.x * stepLen;
      z.z += goal.z * stepLen;
    },
    tick(match, z, n) {
      const o = byId(match, z.owner);
      if (!o) return;
      for (const def of foes(match, o)) {
        if (Math.hypot(def.x - z.x, def.z - z.z) > z.r) continue;
        const r = hurt(match, o, def, {
          dmg: 2,
          stun: 0.3,
          tick: true,
          noScale: true,
          unblockable: true,
          hitsLaunched: true,
          hitsDown: true,
          pullTo: { x: z.x, z: z.z },
          from: { x: z.x, y: 1.4, z: z.z },
          popup: n % 4 === 0 ? "fish" : "",
          quiet: n % 4 !== 0,
        });
        if (r && !def.alive) z.killed = true;
      }
    },
    end(match, z) {
      if (z.killed) zone(match, { kind: "orb", owner: z.owner, x: z.x, z: z.z, r: 1.6, life: 4 });
    },
  });
  banner(match, "LIMITLESS BLUE", "fish", p);
  sfx(match, "ult", p.x, p.y + 1.2, p.z);
}

function redMax(match, p) {
  if (!ready(p, "redMax")) return;
  p.cds.redMax = CD_LENGTHS.redMax;
  act(p, {
    id: "redMax",
    pose: "charge",
    dur: 1.05,
    poise: 40,
    script(match, p, a) {
      if (a.flags.fired || a.t < 0.8) return;
      a.flags.fired = true;
      a.pose = "cast";
      shoot(match, p, {
        kind: "pawn",
        speed: 30,
        life: 1,
        r: 1.2,
        pierce: true,
        onStep(match, pr, owner) {
          for (const orb of match.zones) {
            if (orb.kind !== "orb" || orb.owner !== owner.id || orb.flipped) continue;
            if (Math.hypot(orb.x - pr.x, orb.z - pr.z) < 1.8) boardFlip(match, owner, orb);
          }
        },
        onHit(match, pr, def, owner) {
          const dmg = 30 - 22 * Math.min(1, pr.travel / 30);
          hurt(match, owner, def, {
            dmg,
            stun: 0.5,
            kb: 14,
            lift: 3,
            unblockable: true,
            hitsLaunched: true,
            from: { x: pr.x, y: pr.y, z: pr.z },
            popup: "PAWN",
            kind: "heavy",
          });
        },
      });
    },
  });
  banner(match, "LIMITLESS REVERSAL", "pawn", p);
}

function boardFlip(match, owner, orb) {
  orb.flipped = true;
  orb.life = orb.t;
  endAwakening(match, owner);
  owner.meter = 0;
  banner(match, "BOARD FLIP", "hollow nuke", null);
  zone(match, {
    kind: "nuke",
    owner: owner.id,
    x: orb.x,
    z: orb.z,
    r: 9,
    life: 2,
    end(match, z) {
      fx(match, "burst", { x: z.x, z: z.z, r: 9, color: "#b46cff" });
      sfx(match, "ult", z.x, 1, z.z);
      const o = byId(match, z.owner) || owner;
      for (const def of match.players) {
        if (!def.alive) continue;
        const d = Math.hypot(def.x - z.x, def.z - z.z);
        if (d > z.r) continue;
        hurt(match, o, def, {
          dmg: 60 - 30 * (d / z.r),
          stun: 1,
          kb: 16,
          lift: 8,
          unblockable: true,
          hitsLaunched: true,
          hitsDown: true,
          noScale: true,
          counterable: false,
          from: { x: z.x, y: 1, z: z.z },
          popup: "BOARD FLIP",
          kind: "downslam",
        });
      }
    },
  });
}

function purple(match, p) {
  if (!ready(p, "purple")) return;
  p.cds.purple = CD_LENGTHS.purple;
  act(p, {
    id: "purple",
    pose: "charge",
    dur: 1.85,
    uninterruptible: true,
    script(match, p, a) {
      if (a.flags.fired || a.t < 1.5) return;
      a.flags.fired = true;
      a.pose = "cast";
      shoot(match, p, {
        kind: "queen",
        speed: 22,
        life: 1.3,
        r: 2.3,
        gap: 2.5,
        pierce: true,
        onHit(match, pr, def, owner) {
          hurt(match, owner, def, {
            dmg: 45,
            stun: 0.9,
            kb: 16,
            lift: 6,
            unblockable: true,
            hitsLaunched: true,
            hitsDown: true,
            counterable: false,
            noScale: true,
            from: { x: pr.x, y: pr.y, z: pr.z },
            cause: "queen",
            popup: "QUEEN PROMOTION",
            kind: "downslam",
          });
        },
      });
      sfx(match, "ult", p.x, p.y + 1.2, p.z);
    },
  });
  fx(match, "merge", { owner: p.id });
  banner(match, "QUEEN PROMOTION", "hollow purple", p);
  say(p, { text: "Pawn takes. And it promotes.", mood: "teach" });
}

function infinite(match, p) {
  if (!ready(p, "infinite")) return;
  p.cds.infinite = CD_LENGTHS.infinite;
  act(p, {
    id: "infinite",
    pose: "sign",
    dur: 0.7,
    uninterruptible: true,
    script(match, p, a) {
      if (a.flags.open || a.t < 0.6) return;
      a.flags.open = true;
      zone(match, { kind: "infinite", owner: p.id, x: p.x, z: p.z, r: 9, life: 3.2 });
      for (const def of foes(match, p)) {
        if (dist(p, def) <= 9) freeze(def, 3);
      }
      sfx(match, "ult", p.x, p.y + 1.2, p.z);
    },
  });
  banner(match, "DOMAIN EXPANSION", "64-fold infinite theory · sure checkmate effect", null);
  say(p, { text: "The rook.", mood: "hype" });
}

/* ---------------- Hikaru, base ---------------- */

function scramble(match, p) {
  if (!ready(p, "scramble")) return;
  p.cds.scramble = CD_LENGTHS.scramble;
  act(p, {
    id: "scramble",
    pose: "slide",
    dur: 0.42,
    speed: 12,
    feint: { windup: 0.1, key: "scramble" },
    script(match, p, a) {
      if (a.flags.contact || a.t > 0.36) return;
      const t = nearestFront(match, p, 1.7, 1);
      if (!t) return;
      a.flags.contact = true;
      a.speed = 0;
      const r = hurt(match, p, t, { dmg: 4, stun: 0.5, kb: 0, anyAngle: true, popup: "a4" });
      if (r !== "hit") {
        a.dur = a.t + 0.25;
        return;
      }
      grab(t, p, 1.2, 1.15);
      a.pose = "rush";
      a.dur = a.t + 1.05;
      a.target = t;
      banner(match, "TIME SCRAMBLE", "rook pawns. your clock hates this.", p);
      const notes = ["h4", "a5", "h5", "Ra6", "Rh6", "Rag6"];
      notes.forEach((note, i) => {
        a.hits.push({ at: a.t + 0.1 + i * 0.11, held: true, dmg: 1.75, stun: 0.4, noScale: true, unblockable: true, popup: note });
      });
      a.hits.push({ at: a.t + 0.85, held: true, dmg: 3, stun: 0.85, kb: 0, stand: true, unblockable: true, release: true, slow: true, popup: "FLAG" });
    },
    onEnd(match, p, a) {
      if (!a.target) return;
      p.chain = a.target;
      p.m1T = 0.55;
    },
  });
}

function fork(match, p) {
  if (!ready(p, "fork")) return;
  p.cds.fork = CD_LENGTHS.fork;
  act(p, {
    id: "fork",
    pose: "windup",
    dur: 0.6,
    feint: { windup: 0.33, key: "fork" },
    script(match, p, a) {
      if (a.flags.slam || a.t < 0.35) return;
      a.flags.slam = true;
      a.pose = "slam";
      const f = forward(p);
      const cx = p.x + f.x * 1.2;
      const cz = p.z + f.z * 1.2;
      fx(match, "burst", { x: cx, z: cz, r: 3.2, color: "#e6c15a", cracks: true });
      fx(match, "piece", { piece: "knight", color: "#e6c15a", x: cx, z: cz, hop: true });
      sfx(match, "heavy", cx, 0.5, cz);
      let grabbed = null;
      for (const def of foes(match, p)) {
        const d = Math.hypot(def.x - cx, def.z - cz);
        if (d > 3.2) continue;
        const r = hurt(match, p, def, { dmg: 3, stun: 0.45, kb: 2, unblockable: true, from: { x: cx, y: 0.3, z: cz }, popup: "N" });
        if (r === "hit" && d < 2.3 && (!grabbed || d < Math.hypot(grabbed.x - cx, grabbed.z - cz))) grabbed = def;
      }
      if (!grabbed) return;
      grab(grabbed, p, 1, 1.1);
      a.dur = a.t + 0.8;
      a.hits.push({ at: a.t + 0.25, held: true, dmg: 6, stun: 0.5, unblockable: true, popup: "king", kind: "heavy" });
      a.hits.push({
        at: a.t + 0.55,
        held: true,
        dmg: 6,
        stun: 0.7,
        kb: 2,
        lift: 11,
        unblockable: true,
        release: true,
        popup: "AND ROOK",
        kind: "uppercut",
      });
      banner(match, "KNIGHT FORK", "king and rook. both.", p);
    },
  });
}

function swindle(match, p) {
  if (!ready(p, "swindle")) return;
  p.cds.swindle = CD_LENGTHS.swindle;
  act(p, {
    id: "swindle",
    pose: "windup",
    dur: 0.85,
    feint: { windup: 0.28, key: "swindle" },
    onPress(match, p, a, skill) {
      if (skill !== 2 || a.flags.punched || a.flags.brilliant) return;
      if (a.t >= 0.14 && a.t <= 0.3) {
        a.flags.brilliant = true;
        fx(match, "flash", { x: p.x, y: p.y + 1.2, z: p.z });
      }
    },
    script(match, p, a) {
      if (!a.flags.punched && a.t >= 0.3) {
        a.flags.punched = true;
        a.pose = "punch";
        if (a.flags.brilliant) {
          a.dur = 0.6;
          const t = strike(match, p, {
            range: 2.5,
            arc: 1.1,
            dmg: 10,
            interruptMul: 2,
            stun: 0.6,
            kb: 16,
            lift: 4,
            unblockable: true,
            popup: "!!",
            kind: "brilliant",
          });
          if (t?.result === "hit") {
            banner(match, "BRILLIANT MOVE", "!!", null);
            sfx(match, "brilliant", p.x, p.y + 1.2, p.z);
          }
          return;
        }
        const t = strike(match, p, { range: 2.4, arc: 1.1, dmg: 5, stun: 0.55, kb: 1, popup: "it's winning" });
        if (t) a.target = t.def;
      }
      if (a.flags.punched && !a.flags.brilliant && !a.flags.late && a.t >= 0.55) {
        a.flags.late = true;
        const t = a.target;
        if (!present(match, t) || dist(p, t) > 3.5) return;
        const interrupted = !!t.action && t.action.id !== "dash";
        hurt(match, p, t, {
          dmg: 5,
          unblockable: true,
          popup: "THE SWINDLE",
          kind: "heavy",
          ...(interrupted ? { stun: 1, stand: true, kb: 0 } : { stun: 0.5, kb: 10, lift: 5 }),
        });
      }
    },
  });
}

function zwischen(match, p) {
  if (!ready(p, "zwischen")) return;
  p.cds.zwischen = CD_LENGTHS.zwischen;
  p.counterT = 0.6;
  say(p, { text: "I'm not tilted. I'm not.", mood: "tilt" });
}

function takeback(match, p) {
  const a = p.action;
  if (!ready(p, "takeback") || !a?.feint || a.t > a.feint.windup) return;
  p.cds.takeback = CD_LENGTHS.takeback;
  if (a.feint.key) p.cds[a.feint.key] = 0;
  if (a.m1) p.m1 = Math.max(0, p.m1 - 1);
  p.action = null;
  fx(match, "takeback", { x: p.x, z: p.z });
  match.events.push({ type: "hit", atkId: p.id, defId: null, x: p.x, y: p.y + 2, z: p.z, text: "takeback", note: null, sound: null, kind: "note" });
}

/* ---------------- Hikaru, vessel ---------------- */

function dismantle(match, p) {
  if (!ready(p, "dismantle")) return;
  p.cds.dismantle = CD_LENGTHS.dismantle;
  const a = act(p, { id: "dismantle", pose: "swipe", dur: 0.8 });
  for (let i = 0; i < 10; i++) {
    a.hits.push({
      at: 0.2 + i * 0.05,
      range: 9,
      arc: 0.6,
      aoe: true,
      dmg: 1.75,
      blockScale: 1 / 1.75,
      stun: 0.3,
      tick: true,
      noScale: true,
      anyAngle: true,
      popup: i % 3 === 0 ? "open file" : "",
      quiet: i % 3 !== 0,
    });
  }
  sfx(match, "slash", p.x, p.y + 1.2, p.z);
}

function open(match, p) {
  if (!ready(p, "open")) return;
  p.cds.open = CD_LENGTHS.open;
  p.iframe = Math.max(p.iframe, 0.6);
  act(p, {
    id: "open",
    pose: "clap",
    dur: 0.9,
    script(match, p, a) {
      if (a.flags.fired || a.t < 0.55) return;
      a.flags.fired = true;
      shoot(match, p, {
        kind: "bishop",
        speed: 26,
        life: 0.8,
        r: 1.2,
        onHit: (match, pr, def, owner) => pillar(match, owner, pr.x, pr.z),
        onEnd: (match, pr, owner) => pillar(match, owner, pr.x, pr.z),
      });
    },
  });
  banner(match, "MATE IN ONE", "stockfish says this is the move", p);
}

function pillar(match, owner, x, z) {
  zone(match, { kind: "pillar", owner: owner.id, x, z, r: 4, life: 0.9 });
  sfx(match, "ult", x, 1, z);
  for (const def of foes(match, owner)) {
    if (Math.hypot(def.x - x, def.z - z) > 4) continue;
    hurt(match, owner, def, {
      dmg: 25,
      stun: 0.6,
      kb: 3,
      lift: 11,
      unblockable: true,
      hitsLaunched: true,
      from: { x, y: 0, z },
      popup: "Qh7#",
      kind: "uppercut",
    });
  }
}

function rush(match, p) {
  if (!ready(p, "rush")) return;
  p.cds.rush = CD_LENGTHS.rush;
  act(p, {
    id: "rush",
    pose: "dash",
    dur: 0.5,
    speed: 22,
    script(match, p, a) {
      if (a.flags.hit || a.t > 0.45) return;
      const t = nearestFront(match, p, 1.6, 1.2);
      if (!t) return;
      a.flags.hit = true;
      const r = hurt(match, p, t, { dmg: 5, stun: 0.6, kb: 0, unblockable: true, popup: "Rxa7" });
      if (r !== "hit") {
        a.speed = 0;
        a.dur = a.t + 0.3;
        return;
      }
      grab(t, p, 0.4, 1.2);
      a.target = t;
      a.dur = a.t + 0.95;
      a.hits.push({
        at: a.t + 0.25,
        held: true,
        dmg: 15,
        stun: 0.8,
        kb: 2,
        lift: 10,
        unblockable: true,
        release: true,
        popup: "SEVENTH RANK",
        kind: "uppercut",
        onHit(match, p, a) {
          a.speed = 0;
          p.vy = 10;
          p.onGround = false;
          a.pose = "uppercut";
        },
      });
      a.hits.push({
        at: a.t + 0.62,
        onTarget: true,
        range: 4,
        dmg: 5,
        stun: 1,
        kb: 1,
        unblockable: true,
        hitsLaunched: true,
        downslam: true,
        popup: "mate",
        kind: "downslam",
        onHit(match, p, a) {
          a.pose = "downslam";
          p.vy = -14;
        },
      });
    },
  });
}

function castle(match, p) {
  if (!ready(p, "castle")) return;
  p.cds.castle = CD_LENGTHS.castle;
  act(p, {
    id: "castle",
    pose: "sign",
    dur: 0.7,
    uninterruptible: true,
    script(match, p, a) {
      if (a.flags.open || a.t < 0.6) return;
      a.flags.open = true;
      zone(match, {
        kind: "castle",
        owner: p.id,
        x: p.x,
        z: p.z,
        r: 9,
        life: 5,
        every: 0.25,
        tick(match, z, n) {
          const o = byId(match, z.owner);
          if (!o || !o.alive) return;
          for (const def of foes(match, o)) {
            if (Math.hypot(def.x - z.x, def.z - z.z) > z.r) continue;
            hurt(match, o, def, {
              dmg: 1.5,
              blockScale: 0.25,
              stun: 0.22,
              tick: true,
              noScale: true,
              centered: true,
              hitsLaunched: true,
              hitsDown: true,
              from: { x: z.x, y: 1, z: z.z },
              popup: n % 4 === 0 ? "pre-move" : "",
              quiet: n % 4 !== 0,
            });
          }
        },
      });
      sfx(match, "ult", p.x, p.y + 1.2, p.z);
    },
  });
  banner(match, "DOMAIN EXPANSION", "malevolent castle · sure checkmate effect", null);
  say(p, { text: "Chat. It's over. It's over.", mood: "hype" });
}

function cleave(match, p) {
  if (!ready(p, "cleave")) return;
  p.cds.cleave = CD_LENGTHS.cleave;
  act(p, {
    id: "cleave",
    pose: "grab",
    dur: 0.55,
    speed: 3,
    script(match, p, a) {
      if (a.flags.reached || a.t < 0.25) return;
      a.flags.reached = true;
      a.speed = 0;
      const t = strike(match, p, { range: 2.2, arc: 1, dmg: 1, stun: 0.6, kb: 0, unblockable: true, popup: "Nf7+" });
      if (!t || t.result !== "hit") return;
      grab(t.def, p, 0.9, 1.1);
      a.dur = a.t + 0.85;
      a.pose = "swipe";
      a.hits.push({
        at: a.t + 0.6,
        held: true,
        dmg: (def) => Math.max(10, def.hp * 0.35),
        stun: 0.7,
        kb: 12,
        lift: 5,
        noScale: true,
        unblockable: true,
        release: true,
        popup: "SMOTHERED MATE",
        kind: "heavy",
      });
      banner(match, "SMOTHERED MATE", "his own pieces took the squares", p);
    },
  });
}

/* ---------------- awakening ---------------- */

function awaken(match, p) {
  const cfg = AWAKEN[p.charId];
  if (p.kit !== "base" || p.meter < 100) return;
  p.meter = 0;
  p.kit = cfg.kit;
  p.awakeT = cfg.time;
  p.hp = Math.min(p.maxHp, p.hp + cfg.heal);
  for (const k of ONCE) p.cds[k] = 0;
  p.iframe = Math.max(p.iframe, 0.6);
  act(p, { id: "awaken", pose: "ult", dur: 0.6, uninterruptible: true });
  if (p.charId === "levy") {
    say(p, { text: "Alright. So. Now I can see every line.", mood: "teach" });
    banner(match, "SIXTY-FOUR SQUARES", "the honored one", p);
  } else {
    say(p, { text: "Chat. Engine's in. I'm not tilted.", mood: "hype" });
    banner(match, "STOCKFISH HAS ENTERED", "the vessel is open", p);
  }
  sfx(match, "ult", p.x, p.y + 1.2, p.z);
}

function endAwakening(match, p) {
  if (p.kit === "base") return;
  p.kit = "base";
  p.awakeT = 0;
}

const KITS = {
  levy: {
    base: { skills: [attract, rook, scholar, double], special: passant },
    awakened: { skills: [blueMax, redMax, purple, infinite], special: passant },
  },
  hikaru: {
    base: { skills: [scramble, fork, swindle, zwischen], special: () => {} },
    vessel: { skills: [dismantle, open, rush, castle], special: cleave },
  },
};

/* ---------------- resolving moves ---------------- */

function stepAction(match, p, dt) {
  const a = p.action;
  a.t += dt;
  if (a.keep) {
    /* keep the burst */
  } else if (a.speed) {
    let speed = a.speed;
    const target = a.track && present(match, a.target) ? a.target : null;
    if (target) {
      // Once the move has connected, stay on that target instead of running past it.
      face(p, target);
      speed = clamp((dist(p, target) - TRACK_GAP) / dt, 0, a.speed);
    }
    p.vx = Math.sin(p.yaw) * speed;
    p.vz = Math.cos(p.yaw) * speed;
  } else if (!a.walk) {
    p.vx *= Math.exp(-8 * dt);
    p.vz *= Math.exp(-8 * dt);
  }
  for (const hit of a.hits) {
    if (hit.done || a.t < hit.at) continue;
    hit.done = true;
    if (hit.needs && !a.flags[hit.needs]) continue;
    strike(match, p, hit);
    if (p.action !== a) return;
  }
  a.script?.(match, p, a, dt);
  if (p.action === a && a.t >= a.dur) {
    p.action = null;
    if (a.m1) p.m1T = 0.55;
    a.onEnd?.(match, p, a);
  }
}

// Lands one hit from p. Returns the closest victim and how it resolved, or null.
function strike(match, p, hit) {
  const a = p.action;
  let list;
  if (hit.held) list = match.players.filter((o) => o.heldBy === p && o.heldAction === a && o.alive);
  else if (hit.onTarget) list = present(match, a?.target) && dist(p, a.target) <= (hit.range || 3) ? [a.target] : [];
  else
    list = foes(match, p).filter((o) => inFront(p, o, hit.range || 2.3, hit.arc ?? 1, hit.reachY));
  list.sort((x, y) => dist(p, x) - dist(p, y));
  const victims = hit.aoe ? list : list.slice(0, 1);
  let first = null;
  for (const def of victims) {
    const result = hurt(match, p, def, hit);
    if (!result) continue;
    if (!first) first = { def, result };
    if (a && a.track && !a.target) a.target = def;
    p.chain = def;
    if (hit.piece && result === "hit") fx(match, "piece", { piece: PIECES[(Math.random() * PIECES.length) | 0], color: "#79c7ff", x: def.x, z: def.z, pop: true });
    hit.onHit?.(match, p, a, def, result);
  }
  if (first) p.m1T = Math.max(p.m1T, 0.48);
  return first;
}

const PIECES = ["pawn", "knight", "bishop", "rook", "queen"];

function hitHeld(match, p, spec) {
  return strike(match, p, { ...spec, held: true });
}

// Resolves one hit. Returns false when nothing happened, otherwise how it resolved:
// "counter", "pin", "block", "armor" or "hit". Only "hit" means the target was struck clean.
function hurt(match, atk, def, spec) {
  if (!def.alive || def.iframe > 0) return false;
  if (!canTouch(def, atk, spec)) return false;
  if (def.counterT > 0 && spec.counterable !== false && !spec.tick && atk !== def) {
    counter(match, def, atk, spec);
    return "counter";
  }
  const src = spec.from || { x: atk.x, y: atk.y + CHEST, z: atk.z };
  const guard = guardCheck(def, src, spec);
  const raw = typeof spec.dmg === "function" ? spec.dmg(def) : spec.dmg;
  if (guard.ok && !spec.unblockable) {
    const chip = raw * (spec.blockScale ?? CHIP);
    def.hp = Math.max(spec.blockNoKill ? Math.min(def.hp, 1) : 0, def.hp - chip);
    def.blockT = 0.16;
    if (!spec.quiet) {
      sfx(match, "block", def.x, def.y + 1.2, def.z);
      hitEvent(match, atk, def, "BLOCKED", null, "block", null);
    }
    if (def.hp <= 0) kill(match, atk, def, spec.cause);
    return "block";
  }
  // Tell a blocker why this one got through.
  const note = def.input.block && !spec.quiet ? (spec.unblockable ? "UNBLOCKABLE" : guard.why) : null;
  if (!spec.unblockable && !spec.tick && def.charId === "levy" && def.pin > 0) {
    def.pin = 0;
    def.pinCd = 5;
    banner(match, "ILLEGAL MOVE", "the piece is defended", [atk, def]);
    sfx(match, "illegal", def.x, def.y + 1.2, def.z);
    return "pin";
  }
  if (def.action?.uninterruptible || (def.action?.poise && (spec.poiseDmg || 10) < def.action.poise)) {
    def.hp = Math.max(0, def.hp - raw * (def.action.uninterruptible ? 1 : 0.65));
    if (!spec.quiet) hitEvent(match, atk, def, "armor", note, "hit", null);
    if (def.hp <= 0) kill(match, atk, def, spec.cause);
    return "armor";
  }
  const interrupted = !!def.action && def.action.id !== "dash";
  const scale = spec.noScale ? 1 : Math.max(0.45, 1 - def.combo * 0.055);
  const dmg = raw * scale * (spec.interruptMul && interrupted ? spec.interruptMul : 1);
  def.action = null;
  def.counterT = 0;
  def.hp = Math.max(0, def.hp - dmg);
  if (!spec.noScale) def.combo += 1;
  def.stun = Math.max(def.stun, spec.stun || 0.25);
  const kept = def.heldBy === atk && !spec.release;
  if (spec.release && def.heldBy) release(def);
  if (def.freezeT > 0 || kept) {
    /* stays where it is */
  } else if (spec.tick) {
    if (spec.pullTo) {
      const dir = norm(spec.pullTo.x - def.x, spec.pullTo.z - def.z);
      const gap = Math.hypot(spec.pullTo.x - def.x, spec.pullTo.z - def.z);
      const speed = Math.min(12, gap * 6);
      def.vx = dir.x * speed;
      def.vz = dir.z * speed;
    }
  } else knock(atk, def, spec, src);
  if (spec.slow) def.slow = Math.max(def.slow, 2);
  atk.meter = Math.min(100, atk.meter + (spec.tick ? 1 : 5) + dmg * 0.25);
  def.meter = Math.min(100, def.meter + (spec.tick ? 0.5 : 2) + dmg * 0.1);
  if (!spec.quiet || note) hitEvent(match, atk, def, spec.popup || String(Math.round(dmg)), note, spec.kind || (dmg >= 11 ? "heavy" : "hit"), dmg >= 11 ? "heavy" : "hit");
  if (def.hp <= 0) kill(match, atk, def, spec.cause);
  return "hit";
}

function knock(atk, def, spec, src) {
  if (spec.downslam) {
    def.react = "down";
    def.reactT = 1.25;
  } else if (spec.slamDown) {
    def.react = "back";
    def.reactT = Math.max(0.6, spec.stun || 0.6);
  } else if (spec.stand) {
    def.react = null;
    def.reactT = 0;
  } else if ((spec.lift || 0) > 3) {
    def.react = "up";
    def.reactT = 1.05;
  } else {
    def.react = "back";
    def.reactT = Math.max(0.45, spec.stun || 0.3);
  }
  def.reactOwner = atk.id;
  const dir = norm(def.x - src.x, def.z - src.z, atk.yaw);
  def.vx = dir.x * (spec.kb ?? 3);
  def.vz = dir.z * (spec.kb ?? 3);
  if (spec.lift) {
    def.vy = spec.lift;
    def.onGround = false;
  } else if (spec.slamDown) {
    def.vy = -14;
  } else if (def.onGround || spec.stand) {
    def.vy = Math.min(def.vy, 0);
  }
  if (spec.downslam) {
    def.vx = 0;
    def.vz = 0;
    def.vy = 0;
    def.y = 0;
    def.onGround = true;
  }
}

// Who can be touched while ragdolled: launched targets need a move made to reach them,
// grounded ones need a move made to hit the floor.
function canTouch(def, atk, spec) {
  if (def.freezeT > 0) return true;
  if (def.heldBy) return def.heldBy === atk || !!spec.hitsLaunched;
  if (def.react === "down" || def.react === "getup") return !!spec.hitsDown;
  if (def.react === "up") return !!spec.hitsLaunched;
  if (def.react === "back") return def.reactOwner === atk.id || !!spec.hitsLaunched;
  return true;
}

function counter(match, def, atk, spec) {
  def.counterT = 0;
  if (dist(def, atk) > 2) {
    const dir = norm(def.x - atk.x, def.z - atk.z);
    def.x = atk.x + dir.x * 1.3;
    def.z = atk.z + dir.z * 1.3;
  }
  face(def, atk);
  atk.action = null;
  atk.stun = 0;
  def.iframe = Math.max(def.iframe, 0.3);
  banner(match, "ZWISCHENZUG", "he's not tilted", [atk, def]);
  sfx(match, "counter", def.x, def.y + 1.2, def.z);
  say(def, { text: "I'm not tilted. I'm not.", mood: "tilt" });
  hurt(match, def, atk, {
    dmg: 8.5,
    stun: 0.6,
    kb: 11,
    lift: 2,
    unblockable: true,
    hitsLaunched: true,
    counterable: false,
    popup: "zwischenzug",
    kind: "heavy",
  });
}

function canBlock(p) {
  return !!(
    p.alive &&
    p.input.block &&
    p.stun <= 0 &&
    p.freezeT <= 0 &&
    !p.heldBy &&
    p.onGround &&
    (!p.action || p.action.id === "dash")
  );
}

// The guard is a 120 degree cone in front of the defender, as high as a little over its head.
function guardCheck(def, src, spec) {
  if (!canBlock(def)) return { ok: false, why: def.input.block && def.stun > 0 ? "STUNNED" : null };
  if (src.y > def.y + CHEST + GUARD_OVER) return { ok: false, why: "OVER THE GUARD" };
  if (spec.centered || spec.anyAngle) return { ok: true };
  const dx = src.x - def.x;
  const dz = src.z - def.z;
  if (Math.hypot(dx, dz) < 0.3) return { ok: true };
  return Math.abs(angleDiff(Math.atan2(dx, dz), def.yaw)) <= GUARD_ARC ? { ok: true } : { ok: false, why: "SIDE" };
}

function hitEvent(match, atk, def, text, note, kind, sound) {
  match.events.push({
    type: "hit",
    atkId: atk?.id ?? null,
    defId: def.id,
    x: def.x,
    y: def.y + 1.7,
    z: def.z,
    text,
    note,
    kind,
    sound,
  });
}

function kill(match, atk, def, cause = null) {
  if (!def.alive) return;
  def.alive = false;
  def.hp = 0;
  def.action = null;
  release(def);
  def.freezeT = 0;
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
    killerName: atk && atk !== def ? atk.name : "the clock",
    victimName: def.name,
    cause,
    respawn: def.respawn,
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
  p.awakeT = 0;
  p.combo = 0;
  p.react = null;
  p.reactT = 0;
  p.reactOwner = null;
  p.freezeT = 0;
  release(p);
}

/* ---------------- projectiles and zones ---------------- */

function shoot(match, p, spec) {
  const f = forward(p);
  const gap = spec.gap ?? 0.9;
  match.projectiles.push({
    y: p.y + 1.2,
    yaw: p.yaw,
    owner: p.id,
    travel: 0,
    hitIds: [],
    ...spec,
    x: p.x + f.x * gap,
    z: p.z + f.z * gap,
    vx: f.x * spec.speed,
    vz: f.z * spec.speed,
  });
}

function updateProjectiles(match, dt) {
  for (const pr of match.projectiles) {
    if (pr.dead) continue;
    const owner = byId(match, pr.owner);
    if (!owner) {
      pr.dead = true;
      continue;
    }
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.z += pr.vz * dt;
    pr.travel += Math.hypot(pr.vx, pr.vz) * dt;
    pr.onStep?.(match, pr, owner);
    for (const def of foes(match, owner)) {
      if (pr.hitIds.includes(def.id)) continue;
      if (Math.hypot(def.x - pr.x, def.z - pr.z) > pr.r || Math.abs(def.y + 1 - pr.y) > 1.6) continue;
      pr.hitIds.push(def.id);
      pr.onHit?.(match, pr, def, owner);
      if (!pr.pierce) {
        pr.dead = true;
        break;
      }
    }
    if (!pr.dead && pr.life <= 0) {
      pr.dead = true;
      pr.onEnd?.(match, pr, owner);
    }
  }
  match.projectiles = match.projectiles.filter((pr) => !pr.dead);
}

let zoneId = 1;

function zone(match, spec) {
  const z = { id: zoneId++, t: 0, ticks: 0, ...spec };
  match.zones.push(z);
  return z;
}

function updateZones(match, dt) {
  for (const z of match.zones) {
    if (z.gone) continue;
    z.t += dt;
    z.update?.(match, z, dt);
    if (z.every && z.tick) {
      while (z.ticks * z.every <= z.t && z.t < z.life) {
        z.tick(match, z, z.ticks);
        z.ticks += 1;
      }
    }
    if (z.t >= z.life) {
      z.gone = true;
      z.end?.(match, z);
    }
  }
  match.zones = match.zones.filter((z) => !z.gone);
}

/* ---------------- bots ---------------- */

function think(match, p, dt) {
  p.aiT -= dt;
  if (p.aiT > 0 || !p.alive) return;
  p.aiT = 0.14 + Math.random() * 0.12;
  const others = living(match).filter((o) => o !== p);
  p.input.forward = 0;
  p.input.strafe = 0;
  p.input.jumpHeld = false;
  if (!others.length) return;
  others.sort((a, b) => dist(p, a) - dist(p, b));
  const t = others[0];
  const d = dist(p, t);
  p.input.camYaw = Math.atan2(t.x - p.x, t.z - p.z);
  if (!p.action) p.yaw = p.input.camYaw;
  const threat = (t.action && t.action.id !== "dash" && t.action.id !== "taunt" && d < 3.4) || match.projectiles.some((pr) => pr.owner !== p.id && Math.hypot(pr.x - p.x, pr.z - p.z) < 5);
  p.input.block = !!(threat && Math.random() < 0.45);
  if (p.charId === "hikaru" && p.kit === "base" && p.action?.feint && threat && p.action.t < p.action.feint.windup && Math.random() < 0.5) {
    p.input.special = true;
    return;
  }
  if (p.stun > 0 || p.action || p.counterT > 0 || p.heldBy || p.freezeT > 0) return;
  const r = Math.random();
  if (p.kit === "base" && p.meter >= 100 && d < 9 && r < 0.5) return (p.input.ult = true);
  const launched = t.react === "up";
  const pick = (skill) => (p.input.skill = skill);
  if (p.charId === "levy" && p.kit === "base") {
    if (launched && d < 4 && !p.onGround && p.vy < 0) return (p.input.attack = true);
    if (launched && d < 3 && p.onGround) return (p.input.jump = true);
    if (launched && ready(p, "passant") && r < 0.5) return (p.input.special = true);
    if (d > 3 && d < 9 && ready(p, "attract") && r < 0.35) return pick(0);
    if (d > 3 && d < 10 && ready(p, "rook") && r < 0.25) return pick(1);
    if (d > 6 && d < 12 && ready(p, "passant") && r < 0.2) return (p.input.special = true);
    if (d < 2.4 && ready(p, "double") && r < 0.3) return pick(3);
    if (d < 2.4 && ready(p, "scholar") && r < 0.25) return pick(2);
  } else if (p.charId === "levy") {
    const orb = match.zones.find((z) => z.kind === "orb" && z.owner === p.id);
    if (orb && ready(p, "redMax")) {
      p.input.camYaw = Math.atan2(orb.x - p.x, orb.z - p.z);
      p.yaw = p.input.camYaw;
      return pick(1);
    }
    if (d < 7 && ready(p, "infinite") && others.filter((o) => dist(p, o) < 9).length >= 1 && r < 0.3) return pick(3);
    if (d < 12 && ready(p, "purple") && r < 0.2) return pick(2);
    if (d < 8 && ready(p, "blueMax") && r < 0.35) return pick(0);
    if (d < 16 && ready(p, "redMax") && r < 0.3) return pick(1);
    if (launched && ready(p, "passant") && r < 0.5) return (p.input.special = true);
  } else if (p.kit === "base") {
    if (d < 2.4 && ready(p, "zwischen") && t.action && t.action.id !== "dash" && r < 0.4) return pick(3);
    if (d < 4 && ready(p, "scramble") && r < 0.3) return pick(0);
    if (d < 2.8 && ready(p, "fork") && r < 0.3) return pick(1);
    if (d < 2.4 && ready(p, "swindle") && r < 0.3) {
      p.botBrilliant = Math.random() < 0.35;
      return pick(2);
    }
    if (launched && d < 4 && !p.onGround && p.vy < 0) return (p.input.attack = true);
    if (launched && d < 3 && p.onGround) return (p.input.jump = true);
  } else {
    if (d < 8 && ready(p, "castle") && r < 0.3) return pick(3);
    if (d < 2.2 && ready(p, "cleave") && r < 0.4) return (p.input.special = true);
    if (d < 9 && ready(p, "dismantle") && r < 0.4) return pick(0);
    if (d < 14 && d > 3 && ready(p, "open") && r < 0.25) return pick(1);
    if (d < 10 && d > 2 && ready(p, "rush") && r < 0.3) return pick(2);
    if (d < 7) {
      p.input.attack = true;
      return;
    }
  }
  if (d > 2.2) {
    p.input.forward = 1;
    if (d > 7 && (p.cds.dash || 0) <= 0 && Math.random() < 0.35) p.input.dash = true;
    return;
  }
  if (p.input.block) return;
  const len = TEMPO[p.kit === "vessel" ? "vessel" : p.charId].dmg.length;
  if (p.m1T > 0 && p.m1 % len === len - 1 && Math.random() < 0.4) p.input.jumpHeld = true;
  p.input.attack = true;
  p.input.forward = d > 1.7 ? 1 : 0;
}

// Bots press 3 again inside the Brilliant Move window some of the time.
function botPresses(match) {
  for (const p of match.players) {
    if (!p.bot || p.action?.id !== "swindle" || !p.botBrilliant) continue;
    if (p.action.t >= 0.17) {
      p.botBrilliant = false;
      p.input.skill = 2;
    }
  }
}

/* ---------------- helpers ---------------- */

function separate(match) {
  const list = match.players.filter((p) => p.alive && !p.heldBy);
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

function byId(match, id) {
  return match.players.find((p) => p.id === id) || null;
}

// Still in the match and standing: a disconnected player keeps `alive` set.
function present(match, o) {
  return !!o && o.alive && match.players.includes(o);
}

// The foe closest to where p is looking, inside range and a cone either side of the look.
function aim(match, p, range, arc) {
  let best = null;
  let score = Infinity;
  for (const o of foes(match, p)) {
    const d = dist(p, o);
    if (d > range) continue;
    const off = Math.abs(angleDiff(Math.atan2(o.x - p.x, o.z - p.z), p.input.camYaw));
    if (off > arc) continue;
    const s = d + off * 6;
    if (s < score) {
      best = o;
      score = s;
    }
  }
  return best;
}

function nearestFront(match, p, range, arc) {
  const list = foes(match, p).filter((o) => inFront(p, o, range, arc));
  list.sort((a, b) => dist(p, a) - dist(p, b));
  return list[0] || null;
}

function forward(p) {
  return { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
}

function face(p, o) {
  p.yaw = Math.atan2(o.x - p.x, o.z - p.z);
}

function norm(x, z, fallbackYaw = 0) {
  const len = Math.hypot(x, z);
  if (len < 0.0001) return { x: Math.sin(fallbackYaw), z: Math.cos(fallbackYaw) };
  return { x: x / len, z: z / len };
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

function fx(match, kind, data) {
  match.events.push({ type: "fx", kind, ...data });
}

function inFront(a, b, range, arc, reachY = REACH_Y) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d > range || Math.abs(a.y - b.y) > reachY) return false;
  if (d < 0.35) return true;
  return Math.abs(angleDiff(Math.atan2(dx, dz), a.yaw)) <= arc;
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

export const _test = { advance, spawn, hurt, AWAKEN };
