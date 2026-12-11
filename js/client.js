import { CD_LENGTHS } from "./arena.js";
import { httpUrl, SERVER, wsUrl } from "./config.js";
import { CHARS, KIT_CDS, KO_LINES } from "./data.js";
import { isMuted, play, setMuted, unlock } from "./audio.js";
import { createWorld } from "./render3d.js";
import { speakLine, stopVoice } from "./voice.js";

const canvas = document.getElementById("c");
const menu = document.getElementById("menu");
const hud = document.getElementById("hud");
const feedEl = document.getElementById("feed");
const boardEl = document.getElementById("board");
const tagsEl = document.getElementById("tags");
const bannerEl = document.getElementById("banner");
const selfHp = document.getElementById("self-hp");
const selfMeter = document.getElementById("self-meter");
const selfName = document.getElementById("self-name");
const targetEl = document.getElementById("target");
const hotbarEl = document.getElementById("hotbar");
const statusEl = document.getElementById("status");
const hintEl = document.getElementById("hint");
const kit = document.getElementById("kit");
const ticker = document.getElementById("ticker");

const world = createWorld(canvas);
const pressed = new Set();
const held = { w: false, a: false, s: false, d: false, up: false, down: false, f: false, space: false };
let blockBtn = false;
let yawReady = false;
let yaw = 0;
let pitch = 0;
let ws = null;
let myId = null;
let snap = null;
let charId = "levy";
let lastSpeech = "";
let hintT = 0;
let bannerT = 0;
let linesT = 0;
const feed = [];
const floats = [];
const promotedEl = document.getElementById("promoted");
let promotedFrom = 0; // respawn time at the moment a Queen Promotion killed you, 0 when not showing

ticker.textContent = "ffa · the plaza is already full · en passant is forced · i'm not tilted";

function selectedChar() {
  const el = document.querySelector('.card[data-role="you"].selected');
  return el ? el.dataset.char : "levy";
}

function renderKit() {
  charId = selectedChar();
  const c = CHARS[charId];
  kit.innerHTML = `
    <p class="kicker">${c.title}</p>
    <h3>${c.name}</h3>
    <p class="meta">${c.honor} · ${c.pronouns}</p>
    <p>${c.blurb}</p>
    <ul>${c.kits.base.map((m) => `<li><b>${m.key}</b> ${m.name}<span>${m.blurb}</span></li>`).join("")}</ul>
    <p class="kicker">${charId === "levy" ? "Awakened" : "Vessel"}</p>
    <ul>${Object.values(c.kits)[1].filter((m) => m.key !== "E").map((m) => `<li><b>${m.key}</b> ${m.name}<span>${m.blurb}</span></li>`).join("")}</ul>
  `;
}

document.querySelectorAll('.card[data-role="you"]').forEach((card) => {
  card.addEventListener("click", () => {
    document.querySelectorAll('.card[data-role="you"]').forEach((el) => el.classList.remove("selected"));
    card.classList.add("selected");
    renderKit();
  });
});

function wire() {
  return {
    t: "input",
    forward: (held.w || held.up ? 1 : 0) - (held.s || held.down ? 1 : 0),
    strafe: (held.a ? 1 : 0) - (held.d ? 1 : 0),
    camYaw: yaw,
    block: held.f || blockBtn,
    jumpHeld: held.space,
    attack: pressed.has("attack"),
    jump: pressed.has("jump"),
    dash: pressed.has("dash"),
    special: pressed.has("special"),
    ult: pressed.has("ult"),
    taunt: pressed.has("taunt"),
    skill: pressed.has("s0") ? 0 : pressed.has("s1") ? 1 : pressed.has("s2") ? 2 : pressed.has("s3") ? 3 : -1,
  };
}

function holdKey(e, on) {
  const code = e.code || "";
  const key = (e.key || "").toLowerCase();
  if (code === "KeyW" || key === "w") held.w = on;
  if (code === "KeyA" || key === "a") held.a = on;
  if (code === "KeyS" || key === "s") held.s = on;
  if (code === "KeyD" || key === "d") held.d = on;
  if (code === "ArrowUp") held.up = on;
  if (code === "ArrowDown") held.down = on;
  if (code === "KeyF" || key === "f") held.f = on;
  if (code === "Space") held.space = on;
}

function releaseAll() {
  held.w = held.a = held.s = held.d = held.up = held.down = held.f = held.space = false;
  held.turnL = false;
  held.turnR = false;
  blockBtn = false;
  pressed.clear();
  document.getElementById("block-btn")?.classList.remove("on");
}

function sendInput() {
  if (!ws || ws.readyState !== 1 || myId == null) return;
  ws.send(JSON.stringify(wire()));
  pressed.clear();
}

document.getElementById("fight").addEventListener("click", join);
document.getElementById("hear-levy").addEventListener("click", () => {
  unlock();
  speakLine("levy", "Hey. What's up, everybody. Alright. So. In this position, white is just winning.", "teach", 3);
});
document.getElementById("hear-hikaru").addEventListener("click", () => {
  unlock();
  speakLine("hikaru", "Chat. This guy is so, so bad. I'm not tilted. I'm not.", "tilt", 3);
});
document.getElementById("leave").addEventListener("click", leave);
document.getElementById("howto-open").addEventListener("click", () => document.getElementById("how").classList.remove("hidden"));
document.getElementById("howto-close").addEventListener("click", () => document.getElementById("how").classList.add("hidden"));
document.querySelector(".mute").addEventListener("click", () => {
  unlock();
  setMuted(!isMuted());
  if (isMuted()) stopVoice();
  document.querySelector(".mute").textContent = isMuted() ? "Sound off" : "Sound on";
});

function join() {
  unlock();
  canvas.requestPointerLock?.();
  charId = selectedChar();
  if (ws) ws.close();
  ws = new WebSocket(wsUrl("/ws"));
  ws.addEventListener("open", () => {
    ws.send(JSON.stringify({ t: "join", charId }));
  });
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.t === "welcome") {
      myId = msg.id;
      menu.classList.add("hidden");
      hud.classList.remove("hidden");
      hintT = 8;
    }
    if (msg.t === "state") onSnap(msg.snap);
  });
  ws.addEventListener("close", () => {
    if (myId != null) leave();
  });
}

function leave() {
  myId = null;
  snap = null;
  promotedFrom = 0;
  promotedEl.style.opacity = "0";
  yawReady = false;
  if (ws) ws.close();
  ws = null;
  document.exitPointerLock?.();
  hud.classList.add("hidden");
  menu.classList.remove("hidden");
}

function onSnap(next) {
  const prevSpeech = snap?.players?.find((p) => p.id === myId)?.speech?.text;
  snap = next;
  for (const ev of next.events || []) {
    if (ev.type === "sfx" && nearMe(ev)) play(ev.sound);
    if (ev.type === "hit" && ev.sound && nearMe(ev)) play(ev.sound);
    if (ev.type === "ko") {
      if (ev.victimId === myId && ev.cause === "queen") promotedFrom = ev.respawn || 4;
      feed.unshift(`${ev.killerName} flagged ${ev.victimName}`);
      if (feed.length > 5) feed.pop();
      if (ev.killerId === myId) {
        const key = `${ev.killerChar}:${ev.victimChar}`;
        const pool = KO_LINES[key] || KO_LINES[`${ev.killerChar}:${ev.killerChar}`];
        if (pool?.length) {
          const line = pool[(Math.random() * pool.length) | 0];
          speakLine(ev.killerChar, line.text, line.mood, 4);
        }
      }
    }
    if (ev.type === "banner" && (!ev.ids || ev.ids.includes(myId))) showBanner(ev.text, ev.sub);
    if (ev.type === "fx" && nearMe(ev)) world.fx(ev);
    if (ev.type === "hit") {
      const tagged = ev.atkId != null || ev.defId != null;
      const mine = !tagged || ev.atkId === myId || ev.defId === myId;
      const kind = ev.kind || "hit";
      if (mine) {
        if (ev.text) floats.push({ ...ev, life: 0.85 });
        if (ev.note) floats.push({ ...ev, text: ev.note, cls: "note", y: ev.y - 0.35, life: 1.1 });
        world.impact(ev.x, ev.z, kind, true);
        if (kind !== "block" && kind !== "note") {
          linesT = kind === "hit" ? 0.16 : 0.34;
          const impact = document.getElementById("impact");
          if (impact) impact.className = kind === "downslam" || kind === "brilliant" ? "slam" : "show";
        }
      } else if (nearMe(ev)) {
        world.impact(ev.x, ev.z, kind, false);
      }
    }
  }
  const me = next.players.find((p) => p.id === myId);
  if (me && !yawReady) {
    yaw = me.yaw;
    yawReady = true;
  }
  if (me?.speech && me.speech.text !== prevSpeech && me.speech.text !== lastSpeech) {
    lastSpeech = me.speech.text;
    speakLine(me.charId, me.speech.text, me.speech.mood || "default", 2);
  }
}

function nearMe(ev) {
  const me = snap?.players?.find((p) => p.id === myId);
  if (!me || ev.x == null) return true;
  return Math.hypot(ev.x - me.x, ev.z - me.z) < 16;
}

function showBanner(text, sub) {
  bannerEl.innerHTML = `<b>${text}</b><span>${sub || ""}</span>`;
  bannerEl.classList.add("show");
  bannerT = 1.3;
}

const MOVE_CODES = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];

window.addEventListener("keydown", (e) => {
  if (MOVE_CODES.includes(e.code)) e.preventDefault();
  holdKey(e, true);
  if (e.code === "ArrowLeft") held.turnL = true;
  if (e.code === "ArrowRight") held.turnR = true;
  if (e.repeat) {
    sendInput();
    return;
  }
  const code = e.code || "";
  const key = (e.key || "").toLowerCase();
  if (code === "Space") pressed.add("jump");
  if (code === "ShiftLeft" || code === "ShiftRight" || key === "shift") pressed.add("dash");
  if (code === "KeyR" || key === "r") pressed.add("special");
  if (code === "KeyG" || key === "g") pressed.add("ult");
  if (code === "KeyT" || key === "t") pressed.add("taunt");
  if (code === "KeyE" || key === "e" || code === "KeyJ" || key === "j") pressed.add("attack");
  if (code === "Digit1" || key === "1") pressed.add("s0");
  if (code === "Digit2" || key === "2") pressed.add("s1");
  if (code === "Digit3" || key === "3") pressed.add("s2");
  if (code === "Digit4" || key === "4") pressed.add("s3");
  if (code === "Escape") document.exitPointerLock?.();
  sendInput();
});
window.addEventListener("keyup", (e) => {
  holdKey(e, false);
  if (e.code === "ArrowLeft") held.turnL = false;
  if (e.code === "ArrowRight") held.turnR = false;
  sendInput();
});
window.addEventListener("blur", () => {
  if (document.pointerLockElement) return;
  releaseAll();
  sendInput();
});
canvas.addEventListener("mousedown", (e) => {
  if (myId == null) return;
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
    return;
  }
  if (e.button === 0) pressed.add("attack");
  if (e.button === 2) held.f = true;
  sendInput();
});
window.addEventListener("mouseup", (e) => {
  if (e.button === 2) held.f = false;
  sendInput();
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas) return;
  yaw -= e.movementX * 0.0022;
  pitch = Math.max(-0.45, Math.min(0.55, pitch - e.movementY * 0.0015));
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (held.turnL) yaw += dt * 2.2;
  if (held.turnR) yaw -= dt * 2.2;
  if (myId != null && yawReady) sendInput();
  try {
    const cam = world.render(snap, myId, yaw, pitch);
    paintHud(cam, dt);
  } catch (err) {
    hintEl.style.opacity = "1";
    hintEl.textContent = String(err && err.stack ? err.stack : err);
  }
}
function loop(now) {
  frame(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
setInterval(() => {
  if (document.hidden) frame(performance.now());
}, 50);

function paintHud(camera, dt) {
  hintT = Math.max(0, hintT - dt);
  linesT = Math.max(0, linesT - dt);
  const lines = document.getElementById("lines");
  const impact = document.getElementById("impact");
  if (lines) lines.style.opacity = String(linesT > 0 ? Math.min(0.85, linesT * 2.2) : 0);
  if (impact) impact.style.opacity = linesT > 0 ? String(Math.min(0.72, linesT * 1.8)) : "0";
  hintEl.style.opacity = hintT > 0 ? "1" : "0";
  bannerT = Math.max(0, bannerT - dt);
  if (bannerT <= 0) bannerEl.classList.remove("show");
  feedEl.innerHTML = feed.map((line) => `<div>${line}</div>`).join("");
  if (!snap || myId == null) {
    tagsEl.innerHTML = "";
    return;
  }
  const me = snap.players.find((p) => p.id === myId);
  const ranked = [...snap.players].sort((a, b) => b.ko - a.ko || a.deaths - b.deaths);
  boardEl.innerHTML = ranked
    .map((p) => `<div class="${p.id === myId ? "me" : ""}"><span>${p.ko}</span> ${p.name}${p.id === myId ? " · you" : p.bot ? " · cpu" : ""}</div>`)
    .join("");
  if (!me) return;
  const awake = me.kit !== "base";
  const kitTitle = me.kit === "vessel" ? "STOCKFISH" : me.kit === "awakened" ? "SIXTY-FOUR SQUARES" : CHARS[me.charId].title;
  selfName.textContent = `${me.name} · ${kitTitle}${me.stunned ? " · STUNNED" : ""}`;
  // Holding block while stunned does nothing, so the button says so.
  const wantBlock = !!(held.f || blockBtn);
  blockEl.classList.toggle("on", wantBlock && !!me.blocking);
  blockEl.classList.toggle("dim", wantBlock && !me.blocking);
  selfHp.style.width = `${Math.max(0, (me.hp / me.maxHp) * 100)}%`;
  selfMeter.style.width = awake ? `${Math.min(100, (me.awakeT / me.awakeMax) * 100)}%` : `${Math.min(100, me.meter)}%`;
  selfMeter.classList.toggle("awake", awake);
  const moves = CHARS[me.charId].kits[me.kit] || CHARS[me.charId].kits.base;
  const map = KIT_CDS[me.charId][me.kit] || KIT_CDS[me.charId].base;
  hotbarEl.innerHTML = moves
    .filter((m) => m.key !== "E")
    .map((m) => {
      let frac = 0;
      let name = m.name;
      if (m.key === "G") {
        frac = awake ? 1 - me.awakeT / me.awakeMax : 1 - me.meter / 100;
        if (awake && me.charId === "hikaru") name = `${Math.ceil(me.awakeT)}s left`;
      } else if (map[m.key]) frac = Math.min(1, (me.cds[map[m.key]] || 0) / (CD_LENGTHS[map[m.key]] || 8));
      const cls = m.key === "R" ? "special" : m.key === "G" ? "ult" : "";
      return `<div class="slot ${cls}${awake ? " awake" : ""}"><b>${m.key}</b><em>${name}</em><i style="height:${frac * 100}%"></i></div>`;
    })
    .join("");

  let best = null;
  let bestScore = 99;
  for (const p of snap.players) {
    if (p.id === myId || !p.alive) continue;
    const dx = p.x - me.x;
    const dz = p.z - me.z;
    const d = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    let diff = ang - yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (d < 9 && Math.abs(diff) < 0.7 && d < bestScore) {
      best = p;
      bestScore = d;
    }
  }
  if (best) {
    targetEl.classList.remove("hidden");
    targetEl.querySelector("b").textContent = best.name;
    targetEl.querySelector("i").style.width = `${(best.hp / best.maxHp) * 100}%`;
  } else targetEl.classList.add("hidden");

  const bits = [];
  for (const p of snap.players) {
    const pos = world.project(camera, p.x, p.y + (p.alive ? 2.45 : 0.4), p.z);
    if (pos.behind) continue;
    const talk = p.speech ? `<q>${p.speech.text}</q>` : "";
    const stun = p.alive && p.stunned ? `<b class="stun">STUNNED</b>` : "";
    bits.push(`<div class="nametag" style="left:${pos.x}px;top:${pos.y}px">${stun}<span>${p.name}</span>${talk}</div>`);
  }
  for (const f of floats) f.life -= dt;
  for (const f of floats) {
    if (f.life <= 0) continue;
    const pos = world.project(camera, f.x, f.y, f.z);
    if (!pos.behind) {
      const cls =
        f.cls ||
        (f.kind === "downslam" || f.kind === "brilliant" ? "big" : f.kind === "uppercut" ? "up" : f.kind === "block" ? "blocked" : f.kind === "heavy" ? "heavy" : "");
      const rise = (0.85 - f.life) * 46;
      bits.push(`<div class="float ${cls}" style="left:${pos.x}px;top:${pos.y - rise}px">${f.text}</div>`);
    }
  }
  while (floats.length && floats[0].life <= 0) floats.shift();
  tagsEl.innerHTML = bits.join("");
  if (promotedFrom && me.alive) promotedFrom = 0;
  promotedEl.style.opacity = promotedFrom ? String(0.75 * Math.max(0, Math.min(1, me.respawn / promotedFrom))) : "0";
  if (!me.alive) {
    hintEl.style.opacity = "1";
    hintEl.textContent = `You resigned. Back in ${Math.ceil(me.respawn)}s.`;
  } else if (hintT > 0) {
    hintEl.textContent = "WASD move · mouse look · E or click tempo · hold Space on the last hit to uppercut · E while falling to downslam · 1 2 3 4 · R special · G awaken · F block · Shift dash";
  }
}

async function poll() {
  try {
    const res = await fetch(httpUrl("/status"));
    const data = await res.json();
    statusEl.textContent = `${data.players} in the plaza · ${data.humans} seated at a keyboard`;
  } catch {
    statusEl.textContent = SERVER ? "waking the server up, this can take a minute…" : "server offline";
  }
}
poll();
setInterval(poll, 2000);

const blockEl = document.getElementById("block-btn");
blockEl.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  blockEl.setPointerCapture?.(e.pointerId);
  unlock();
  blockBtn = true;
  blockEl.classList.add("on");
  sendInput();
});
function releaseBlockBtn() {
  if (!blockBtn) return;
  blockBtn = false;
  if (!held.f) blockEl.classList.remove("on");
  sendInput();
}
blockEl.addEventListener("pointerup", releaseBlockBtn);
blockEl.addEventListener("pointercancel", releaseBlockBtn);

renderKit();
