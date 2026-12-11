import { CHARS, TITLE_TICKER } from "./data.js";
import { isMuted, setMuted, unlock } from "./audio.js";
import { speakLine, stopVoice } from "./voice.js";
import { render } from "./draw.js";
import { Game, blankInput } from "./sim.js";

const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");
const menu = document.getElementById("menu");
const ko = document.getElementById("ko");
const pause = document.getElementById("pause");
const how = document.getElementById("how");
const kit = document.getElementById("kit");
const ticker = document.getElementById("ticker");

const game = new Game();
const down = new Set();
const pressed = new Set();
let click = false;

const P1 = {
  left: "KeyA",
  right: "KeyD",
  jump: "KeyW",
  down: "KeyS",
  attack: "KeyE",
  block: "KeyF",
  dash: "ShiftLeft",
  ult: "KeyG",
  special: "KeyR",
  taunt: "KeyT",
  skills: ["Digit1", "Digit2", "Digit3", "Digit4"],
};
const P2 = {
  left: "ArrowLeft",
  right: "ArrowRight",
  jump: "ArrowUp",
  down: "ArrowDown",
  attack: "KeyK",
  block: "Period",
  dash: "Quote",
  ult: "KeyU",
  special: "KeyO",
  taunt: "Semicolon",
  skills: ["Digit7", "Digit8", "Digit9", "Digit0"],
};

ticker.textContent = TITLE_TICKER.join("    ·    ");

function sample(map, extraJump) {
  const input = blankInput();
  input.axis = (down.has(map.right) ? 1 : 0) - (down.has(map.left) ? 1 : 0);
  input.jump = pressed.has(map.jump) || (!!extraJump && pressed.has("Space"));
  input.down = down.has(map.down);
  input.attack = pressed.has(map.attack) || (!!extraJump && click);
  input.block = down.has(map.block);
  input.dash = pressed.has(map.dash);
  input.ult = pressed.has(map.ult);
  input.special = pressed.has(map.special);
  input.taunt = pressed.has(map.taunt);
  input.skills = map.skills.map((k) => pressed.has(k));
  return input;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  down.add(e.code);
  pressed.add(e.code);
  if (e.code === "Escape") {
    if (!how.classList.contains("hidden")) {
      how.classList.add("hidden");
      return;
    }
    if (game.phase === "fight" || game.phase === "intro") {
      game.phase = "pause";
      pause.classList.remove("hidden");
    } else if (game.phase === "pause") resume();
  }
  if (e.code === "KeyM") toggleMute();
});
window.addEventListener("keyup", (e) => down.delete(e.code));
window.addEventListener("blur", () => {
  down.clear();
  pressed.clear();
});
canvas.addEventListener("mousedown", (e) => {
  if (e.button === 0) click = true;
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

function inputs() {
  return {
    p1: sample(P1, true),
    p2: sample(P2, false),
  };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt, inputs());
  pressed.clear();
  click = false;
  render(ctx, canvas, game);
  if (game.phase === "ko" && game.koT > 0.85) showKo();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function showKo() {
  if (!ko.classList.contains("hidden")) return;
  document.getElementById("ko-kicker").textContent = game.koTitle || "CHECKMATE";
  document.getElementById("ko-title").textContent = game.winner ? `${game.winner.name} wins` : "Stalemate";
  document.getElementById("ko-line").textContent = game.koLine || "And that is mate.";
  ko.classList.remove("hidden");
}

function resume() {
  if (game.phase === "pause") game.phase = "fight";
  pause.classList.add("hidden");
}

function toggleMute() {
  unlock();
  setMuted(!isMuted());
  if (isMuted()) stopVoice();
  for (const el of document.querySelectorAll(".mute")) el.textContent = isMuted() ? "Sound off" : "Sound on";
}

function selectedChar(role) {
  const el = document.querySelector(`.card[data-role="${role}"].selected`);
  return el ? el.dataset.char : "levy";
}

function renderKit() {
  const id = selectedChar("you");
  const c = CHARS[id];
  const rows = c.moves
    .map((m) => `<li><b>${m.key}</b> ${m.name}<span>${m.blurb}</span></li>`)
    .join("");
  kit.innerHTML = `
    <p class="kicker">${c.title}</p>
    <h3>${c.name}</h3>
    <p class="meta">${c.honor} · ${c.pronouns}</p>
    <p>${c.blurb}</p>
    <p class="passive"><b>${c.passive.name}.</b> ${c.passive.blurb}</p>
    <ul>${rows}</ul>
    ${
      c.vessel
        ? `<p class="passive">In the vessel, R becomes <b>Smothered Mate</b> and G cashes out <b>Tablebase</b>. 1 through 4 become the engine line.</p>`
        : ""
    }
  `;
}

document.querySelectorAll(".card").forEach((card) => {
  card.addEventListener("click", () => {
    unlock();
    const role = card.dataset.role;
    document.querySelectorAll(`.card[data-role="${role}"]`).forEach((el) => el.classList.remove("selected"));
    card.classList.add("selected");
    game.you = selectedChar("you");
    game.opp = selectedChar("opp");
    if (role === "you") renderKit();
  });
});

document.querySelectorAll(".mode").forEach((btn) => {
  btn.addEventListener("click", () => {
    unlock();
    document.querySelectorAll(".mode").forEach((el) => el.classList.remove("selected"));
    btn.classList.add("selected");
    game.mode = btn.dataset.mode;
  });
});

document.getElementById("fight").addEventListener("click", () => {
  unlock();
  const you = selectedChar("you");
  const opp = selectedChar("opp");
  const mode = document.querySelector(".mode.selected").dataset.mode;
  menu.classList.add("hidden");
  ko.classList.add("hidden");
  how.classList.add("hidden");
  game.start(you, opp, mode);
});

document.getElementById("rematch").addEventListener("click", () => {
  unlock();
  ko.classList.add("hidden");
  game.start(game.you, game.opp, game.mode);
});

document.getElementById("back").addEventListener("click", () => {
  ko.classList.add("hidden");
  menu.classList.remove("hidden");
  game.phase = "menu";
  game.fighters = [];
});

document.getElementById("resume").addEventListener("click", resume);
document.getElementById("quit").addEventListener("click", () => {
  pause.classList.add("hidden");
  menu.classList.remove("hidden");
  game.phase = "menu";
  game.fighters = [];
});

document.getElementById("howto-open").addEventListener("click", () => how.classList.remove("hidden"));
document.getElementById("howto-close").addEventListener("click", () => how.classList.add("hidden"));
document.querySelectorAll(".mute").forEach((el) => el.addEventListener("click", toggleMute));
document.getElementById("hear-levy").addEventListener("click", () => {
  unlock();
  speakLine("levy", "Oh no. No. No no no. He hung the queen.", "panic", 3);
});
document.getElementById("hear-hikaru").addEventListener("click", () => {
  unlock();
  speakLine("hikaru", "Chat. This guy is so, so bad. I'm not tilted. I'm not.", "tilt", 3);
});

game.you = "levy";
game.opp = "hikaru";
game.mode = "cpu";
renderKit();
