let ac = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;
let step = 0;
let speechSrc = null;

function ctx() {
  if (typeof window === "undefined") return null;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.8;
    master.connect(ac.destination);
    musicGain = ac.createGain();
    musicGain.gain.value = 0.09;
    musicGain.connect(master);
  }
  return ac;
}

export function unlock() {
  const c = ctx();
  if (c && c.state === "suspended") c.resume();
  if (!muted) startMusic();
}

export function setMuted(next) {
  muted = next;
  if (!ac) return;
  if (muted) {
    master.gain.value = 0;
    stopMusic();
    stopSpeech();
  } else {
    master.gain.value = 0.8;
    startMusic();
  }
}

export function isMuted() {
  return muted;
}

function envGain(duration, peak = 0.2) {
  const c = ctx();
  if (!c || muted) return null;
  const g = c.createGain();
  g.connect(master);
  const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  return g;
}

function tone(freq, duration, type, peak) {
  const c = ctx();
  const g = envGain(duration, peak);
  if (!c || !g) return;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  o.connect(g);
  o.start();
  o.stop(c.currentTime + duration + 0.02);
}

function noise(duration, peak, hp = 800) {
  const c = ctx();
  const g = envGain(duration, peak);
  if (!c || !g) return;
  const n = c.createBuffer(1, Math.floor(c.sampleRate * duration), c.sampleRate);
  const data = n.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = n;
  const filter = c.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = hp;
  src.connect(filter);
  filter.connect(g);
  src.start();
}

export function stopSpeech() {
  if (!speechSrc) return;
  try {
    speechSrc.stop();
  } catch {
    /* already stopped */
  }
  speechSrc = null;
}

export function playSpeech(arrayBuffer) {
  if (muted) return Promise.resolve(0);
  const c = ctx();
  if (!c) return Promise.resolve(0);
  const resume = c.state === "suspended" ? c.resume() : Promise.resolve();
  return resume
    .then(() => c.decodeAudioData(arrayBuffer.slice(0)))
    .then((buf) => {
      if (muted) return 0;
      stopSpeech();
      const src = c.createBufferSource();
      speechSrc = src;
      src.buffer = buf;
      src.connect(master);
      src.onended = () => {
        if (speechSrc === src) speechSrc = null;
      };
      src.start();
      return buf.duration;
    });
}

export function play(name) {
  if (muted) return;
  const c = ctx();
  if (c && c.state === "suspended") c.resume();
  switch (name) {
    case "hit":
      noise(0.08, 0.18, 400);
      tone(180, 0.07, "square", 0.06);
      break;
    case "heavy":
      noise(0.16, 0.28, 180);
      tone(90, 0.18, "sawtooth", 0.08);
      tone(220, 0.12, "square", 0.05);
      break;
    case "block":
      tone(320, 0.08, "triangle", 0.08);
      noise(0.05, 0.08, 1200);
      break;
    case "illegal":
      tone(880, 0.09, "square", 0.06);
      tone(660, 0.14, "square", 0.05);
      break;
    case "whoosh":
      noise(0.12, 0.08, 1400);
      break;
    case "brilliant":
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(f, 0.18, "triangle", 0.07), i * 55);
      });
      break;
    case "passant":
      tone(520, 0.08, "square", 0.06);
      tone(780, 0.12, "square", 0.06);
      tone(1040, 0.16, "triangle", 0.05);
      break;
    case "ult":
      tone(110, 0.4, "sawtooth", 0.09);
      tone(165, 0.45, "triangle", 0.06);
      noise(0.3, 0.12, 200);
      break;
    case "counter":
      tone(440, 0.06, "square", 0.07);
      tone(880, 0.1, "square", 0.05);
      break;
    case "ko":
      tone(392, 0.2, "triangle", 0.08);
      setTimeout(() => tone(311, 0.28, "triangle", 0.08), 140);
      setTimeout(() => tone(233, 0.4, "triangle", 0.08), 300);
      break;
    case "taunt":
      tone(494, 0.07, "square", 0.04);
      break;
    case "jackpot":
      tone(523, 0.1, "square", 0.06);
      break;
    default:
      break;
  }
}

const BASS = [0, 7, 3, 10, 7, 3, 5, 7];
const LEAD = [12, 15, 19, 15, 12, 10, 12, 7];

function startMusic() {
  const c = ctx();
  if (!c || muted || musicTimer) return;
  const beat = () => {
    if (muted || !ac) return;
    const semi = BASS[step % BASS.length];
    const freq = 130.81 * 2 ** (semi / 12);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "triangle";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.9, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.28);
    o.connect(g);
    g.connect(musicGain);
    o.start();
    o.stop(c.currentTime + 0.3);
    if (step % 2 === 0) {
      const leadSemi = LEAD[(step / 2) % LEAD.length | 0];
      const lo = c.createOscillator();
      const lg = c.createGain();
      lo.type = "square";
      lo.frequency.value = 261.63 * 2 ** (leadSemi / 12);
      lg.gain.setValueAtTime(0.18, c.currentTime);
      lg.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.16);
      lo.connect(lg);
      lg.connect(musicGain);
      lo.start();
      lo.stop(c.currentTime + 0.18);
    }
    step = (step + 1) % 16;
  };
  beat();
  musicTimer = setInterval(beat, 280);
}

function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
