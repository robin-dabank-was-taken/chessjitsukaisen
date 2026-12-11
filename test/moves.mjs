// Headless checks for the movesets: node test/moves.mjs
import { createMatch, step, snapshot, CD_LENGTHS, _test } from "../js/arena.js";

const DT = 1 / 30;
let failed = 0;
let passed = 0;

function check(name, ok, detail = "") {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
}

function arena(...chars) {
  const m = createMatch();
  m.players = [];
  const ps = chars.map((c) => _test.spawn(m, c, c, false));
  ps.forEach((p, i) => {
    p.iframe = 0;
    p.pin = 0;
    p.pinCd = 1e9;
    place(p, i * 2, 0);
  });
  if (ps.length > 1) {
    look(ps[0], ps[1]);
    look(ps[1], ps[0]);
  }
  return { m, ps };
}

function place(p, x, z, y = 0) {
  p.x = x;
  p.z = z;
  p.y = y;
  p.vx = p.vy = p.vz = 0;
  p.onGround = y <= 0;
}

function look(p, o) {
  p.yaw = p.input.camYaw = Math.atan2(o.x - p.x, o.z - p.z);
}

function turn(p, deg) {
  p.yaw = p.input.camYaw = p.yaw + (deg * Math.PI) / 180;
}

function run(m, secs, each) {
  const events = [];
  for (let i = 0; i < Math.round(secs / DT); i++) {
    each?.(i * DT);
    _test.advance(m, DT);
    events.push(...m.events);
    m.events = [];
  }
  return events;
}

function texts(events, type = "hit") {
  return events.filter((e) => e.type === type).map((e) => e.text);
}

function notes(events) {
  return events.filter((e) => e.type === "hit" && e.note).map((e) => e.note);
}

/* ---------- block ---------- */
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  b.input.block = true;
  const ev = run(m, 0.4, (t) => t === 0 && (a.input.attack = true));
  check("front hit is blocked", texts(ev).includes("BLOCKED") && b.hp > b.maxHp - 2, `hp ${b.hp.toFixed(1)}`);
}
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  turn(b, 50);
  b.input.block = true;
  const ev = run(m, 0.4, (t) => t === 0 && (a.input.attack = true));
  check("hit 50 degrees off the guard is blocked", texts(ev).includes("BLOCKED"));
}
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  turn(b, 90);
  b.input.block = true;
  const ev = run(m, 0.4, (t) => t === 0 && (a.input.attack = true));
  check("side hit lands and says SIDE", notes(ev).includes("SIDE") && b.hp < b.maxHp - 3, notes(ev).join(","));
}
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  place(a, 0, 0, 2.6);
  a.vy = -1;
  b.input.block = true;
  const ev = run(m, 0.6, (t) => t === 0 && (a.input.attack = true));
  check("downslam from above goes over the guard", texts(ev).includes("DOWNSLAM") && notes(ev).includes("OVER THE GUARD"), notes(ev).join(","));
}
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  place(a, 0, 0, 1);
  a.vy = 5;
  let id = null;
  run(m, 0.1, (t) => {
    if (t === 0) a.input.attack = true;
    else id ??= a.action?.id;
  });
  check("rising tempo press is a normal hit, not a downslam", id === "m1", id);
}
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  let blockedLater = true;
  const ev = run(m, 1.2, (t) => {
    if (Math.abs(t % 0.3) < 1e-6) a.input.attack = true;
    if (t > 0.15) b.input.block = true;
  });
  blockedLater = texts(ev).includes("BLOCKED");
  check("tempo string is a lock after the first hit", !blockedLater && notes(ev).includes("STUNNED"), notes(ev).join(","));
}
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  a.input.jumpHeld = true;
  const ev = run(m, 1.4, (t) => {
    if (Math.abs(t % 0.3) < 1e-6) a.input.attack = true;
  });
  check("holding Space on the fourth tempo hit uppercuts", texts(ev).includes("UPPERCUT") && b.react !== null);
}

/* ---------- every move does something ---------- */
const GAP = { blueMax: 4, redMax: 6, purple: 7, rook: 5, attract: 6, passant: 8, open: 7, dismantle: 6, rush: 5, scramble: 2.5 };
const ROSTER = {
  levy: { base: ["attract", "rook", "scholar", "double", "passant"], awakened: ["blueMax", "redMax", "purple", "infinite", "passant"] },
  hikaru: { base: ["scramble", "fork", "swindle", "zwischen", "takeback"], vessel: ["dismantle", "open", "rush", "castle", "cleave"] },
};
for (const [charId, kits] of Object.entries(ROSTER)) {
  for (const [kit, keys] of Object.entries(kits)) {
    keys.forEach((key, i) => {
      if (key === "takeback") return;
      const { m, ps: [a, b] } = arena(charId, charId === "levy" ? "hikaru" : "levy");
      a.kit = kit;
      a.awakeT = kit === "base" ? 0 : 20;
      place(b, GAP[key] || 1.8, 0);
      look(a, b);
      look(b, a);
      const press = () => (i === 4 ? (a.input.special = true) : (a.input.skill = i));
      if (key === "zwischen") {
        run(m, 3, (t) => {
          if (t === 0) press();
          if (Math.abs(t - 0.1) < 1e-6) b.input.attack = true;
        });
        check(`${charId} ${kit} ${key}`, b.hp < b.maxHp, `foe hp ${b.hp.toFixed(1)}`);
        return;
      }
      let frozen = false;
      run(m, 3, (t) => {
        if (t === 0) press();
        frozen ||= b.freezeT > 0;
      });
      if (key === "infinite") check(`${charId} ${kit} ${key}`, frozen);
      else if (key === "passant") check(`${charId} ${kit} ${key}`, Math.hypot(a.x - b.x, a.z - b.z) < 3, `gap ${Math.hypot(a.x - b.x, a.z - b.z).toFixed(1)}`);
      else check(`${charId} ${kit} ${key}`, b.hp < b.maxHp, `foe hp ${b.hp.toFixed(1)} of ${b.maxHp}`);
      check(`${charId} ${kit} ${key} goes on cooldown`, (a.cds[key] || 0) > 0 || CD_LENGTHS[key] == null);
    });
  }
}

/* ---------- specific rules ---------- */
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  place(b, 5, 0);
  look(a, b);
  look(b, a);
  b.hp = 3;
  b.input.block = true;
  run(m, 2, (t) => t === 0 && (a.input.skill = 1));
  check("Discovered Rook on block can't kill", b.alive && b.hp >= 1, `hp ${b.hp}`);
}
{
  const { m, ps: [a, b] } = arena("levy", "hikaru");
  b.input.block = true;
  const ev = run(m, 2, (t) => t === 0 && (a.input.skill = 2));
  check("Scholar's Mate goes through block", b.hp < b.maxHp - 10 && notes(ev).includes("UNBLOCKABLE"), `hp ${b.hp.toFixed(1)}`);
}
{
  const { m, ps: [h, l] } = arena("hikaru", "levy");
  let brilliant = false;
  const ev = run(m, 1, (t) => {
    if (t === 0) h.input.skill = 2;
    if (Math.abs(t - 0.2) < 1e-6) h.input.skill = 2;
  });
  brilliant = texts(ev).includes("!!");
  check("Brilliant Move on the second press", brilliant && l.hp <= l.maxHp - 10, `hp ${l.hp.toFixed(1)}`);
}
{
  const { m, ps: [h, l] } = arena("hikaru", "levy");
  let cancelled = false;
  run(m, 0.3, (t) => {
    if (t === 0) h.input.skill = 1;
    if (Math.abs(t - 0.1) < 1e-6) h.input.special = true;
    if (t > 0.12 && !h.action) cancelled = true;
  });
  check("Takeback cancels the windup and refunds", cancelled && (h.cds.fork || 0) === 0 && l.hp === l.maxHp);
}
{
  const { m, ps: [l, h] } = arena("levy", "hikaru");
  place(h, 6, 0);
  look(l, h);
  look(h, l);
  run(m, 2, (t) => {
    if (t === 0) l.input.skill = 1;
    if (Math.abs(t - 0.3) < 1e-6) h.input.skill = 3;
  });
  check("Zwischenzug counters a projectile", l.hp < l.maxHp, `levy hp ${l.hp.toFixed(1)}`);
}
{
  const { m, ps: [l, h, x] } = arena("levy", "hikaru", "hikaru");
  l.kit = "awakened";
  l.awakeT = 20;
  place(h, 4, 0);
  place(x, -10, 8);
  look(l, h);
  h.hp = 3;
  run(m, 2.2, (t) => t === 0 && (l.input.skill = 0));
  const orb = m.zones.find((z) => z.kind === "orb");
  check("a Fish kill leaves an orb", !!orb && !h.alive);
  if (orb) {
    l.input.camYaw = l.yaw = Math.atan2(orb.x - l.x, orb.z - l.z);
    const hp = l.hp;
    const ev = run(m, 3.5, (t) => t === 0 && (l.input.skill = 1));
    check("Pawn through the orb flips the board", texts(ev, "banner").includes("BOARD FLIP") && l.kit === "base" && l.hp < hp, `levy ${hp.toFixed(1)} -> ${l.hp.toFixed(1)}`);
  }
}
{
  const { m, ps: [l, h] } = arena("levy", "hikaru");
  l.kit = "awakened";
  l.awakeT = 20;
  place(h, 4, 0);
  look(l, h);
  run(m, 2.5, (t) => t === 0 && (l.input.skill = 2));
  const hp = h.hp;
  run(m, 1, (t) => {
    if (t === 0) l.input.skill = 2;
  });
  check("Queen Promotion only once per awakening", hp < h.maxHp && h.hp === hp);
}
{
  const { m, ps: [l, h] } = arena("levy", "hikaru");
  l.kit = "awakened";
  l.awakeT = 20;
  place(h, 4, 0);
  look(l, h);
  h.hp = 20;
  const ev = run(m, 2.5, (t) => t === 0 && (l.input.skill = 2));
  const ko = ev.find((e) => e.type === "ko");
  check("a Queen Promotion kill is tagged for the death overlay", ko?.cause === "queen" && ko.respawn === 4, JSON.stringify(ko?.cause));
}
{
  const { m, ps: [l, h] } = arena("levy", "hikaru");
  l.meter = 100;
  run(m, 0.2, (t) => t === 0 && (l.input.ult = true));
  check("G awakens Levy", l.kit === "awakened" && l.awakeT > 19);
  h.meter = 100;
  run(m, 0.2, (t) => t === 0 && (h.input.ult = true));
  check("G opens the vessel", h.kit === "vessel");
}

/* ---------- soak ---------- */
{
  const m = createMatch();
  let bad = null;
  const kits = new Set();
  let kos = 0;
  for (let i = 0; i < 30 * 240 && !bad; i++) {
    step(m, DT);
    for (const e of m.events) if (e.type === "ko") kos += 1;
    m.events = [];
    for (const p of m.players) {
      kits.add(`${p.charId}:${p.kit}`);
      for (const k of ["x", "y", "z", "vx", "vy", "vz", "hp"]) if (!Number.isFinite(p[k])) bad = `${p.name}.${k}`;
    }
  }
  JSON.stringify(snapshot(m));
  check("4 minute bot soak stays finite", !bad, bad || `${kos} KOs, kits ${[...kits].join(" ")}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
