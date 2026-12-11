import { isMuted, playSpeech, stopSpeech } from "./audio.js";
import { httpUrl } from "./config.js";

// Stock browser voices only. Pitch and speed are shifted off either real
// speaking voice so the impression stays a caricature, not a clone.
const LEVY = {
  greet: { rate: 1.02, steps: [1.18, 1.04] },
  teach: { rate: 0.93, steps: [1.06, 1.14, 1.0] },
  hype: { rate: 1.18, steps: [1.24, 1.42, 1.3] },
  panic: { rate: 1.24, steps: [1.22, 1.4, 1.56] },
  mate: { rate: 0.9, steps: [1.2, 0.94] },
  default: { rate: 1.0, steps: [1.1, 1.16] },
};

const HIKARU = {
  flat: { rate: 1.4, steps: [0.7, 0.68] },
  tilt: { rate: 1.55, steps: [0.76, 0.94, 0.68] },
  ask: { rate: 1.06, steps: [0.82, 1.04] },
  clip: { rate: 1.48, steps: [0.66] },
  hype: { rate: 1.5, steps: [0.78, 0.96, 0.72] },
  default: { rate: 1.36, steps: [0.72, 0.76] },
};

const KING = {
  default: { rate: 0.86, steps: [0.8] },
};

const PROFILES = { levy: LEVY, hikaru: HIKARU, king: KING };

let current = 0;
let talking = false;
let token = 0;
let buzzCtx = null;

export function planLine(id, text, mood = "default") {
  const book = PROFILES[id] || KING;
  const profile = book[mood] || book.default;
  const shift = id === "levy" ? 0.04 : id === "hikaru" ? -0.06 : 0;
  const parts = String(text)
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
  return parts.map((part, i) => ({
    part,
    pitch: profile.steps[Math.min(i, profile.steps.length - 1)],
    rate: profile.rate + shift,
  }));
}

function buzzContext() {
  if (buzzCtx) return buzzCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  buzzCtx = new AC();
  return buzzCtx;
}

function buzzPlan(plan) {
  const ac = buzzContext();
  if (!ac) return;
  if (ac.state === "suspended") ac.resume();
  let at = ac.currentTime + 0.02;
  for (const step of plan) {
    const dur = Math.max(0.16, Math.min(0.55, step.part.length * 0.045)) / step.rate;
    const o = ac.createOscillator();
    const filter = ac.createBiquadFilter();
    const g = ac.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(128 * step.pitch, at);
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(780 + step.pitch * 220, at);
    filter.Q.value = 5;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.07, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    o.start(at);
    o.stop(at + dur + 0.02);
    at += dur + 0.04;
  }
}

function englishVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  return window.speechSynthesis.getVoices().filter((v) => /^en\b/i.test(v.lang));
}

function stockVoices() {
  const all = window.speechSynthesis.getVoices();
  const english = all.filter((v) => /^en\b/i.test(v.lang));
  const stock = english.filter((v) => /david|mark|guy|alex|daniel|fred|google|microsoft|samantha|male/i.test(v.name));
  return stock.length ? stock : english;
}

function chooseVoice(id) {
  const pool = stockVoices();
  if (!pool.length) return null;
  if (id === "hikaru") return pool[Math.min(1, pool.length - 1)];
  return pool[0];
}

export function stopVoice() {
  token += 1;
  talking = false;
  current = 0;
  stopSpeech();
  if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
}

export function speakLine(id, text, mood = "default", priority = 1) {
  if (typeof window === "undefined" || isMuted() || !text) return;
  if (talking && priority < current) return;
  if (talking && priority === current && priority < 2) return;
  const my = ++token;
  stopSpeech();
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  current = priority;
  talking = true;
  const plan = planLine(id, text, mood);
  const done = (seconds) => {
    window.setTimeout(() => {
      if (my === token) {
        talking = false;
        current = 0;
      }
    }, Math.max(500, (seconds || 1.2) * 1000));
  };
  fetch(httpUrl("/say"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, text, mood }),
  })
    .then((res) => {
      if (my !== token) return null;
      if (!res.ok) throw new Error("say");
      return res.arrayBuffer();
    })
    .then((buf) => {
      if (!buf || my !== token) return 0;
      return playSpeech(buf);
    })
    .then((seconds) => {
      if (my === token) done(seconds);
    })
    .catch(() => {
      if (my !== token) return;
      if (englishVoices().length) speakStock(id, plan, my);
      else {
        buzzPlan(plan);
        done(1.6);
      }
    });
}

function speakStock(id, plan, my) {
  window.speechSynthesis.resume();
  plan.forEach((step, i) => {
    const u = new SpeechSynthesisUtterance(step.part);
    u.pitch = step.pitch;
    u.rate = step.rate;
    u.volume = 1;
    const voice = chooseVoice(id);
    if (voice) u.voice = voice;
    u.onerror = () => {
      if (i === 0 && my === token) buzzPlan(plan);
    };
    if (i === plan.length - 1) {
      u.onend = () => {
        if (my === token) {
          talking = false;
          current = 0;
        }
      };
    }
    window.speechSynthesis.speak(u);
  });
}
