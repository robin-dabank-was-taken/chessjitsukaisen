import { CD_MAP, CHARS, GROUND, VIEW_H, VIEW_W, WORLD_W } from "./data.js";

const CD_MAX = {
  attract: 6.5,
  rook: 7.5,
  scholar: 10,
  passant: 5.6,
  double: 8,
  swindle: 6.2,
  fork: 7,
  scramble: 9.5,
  zwischen: 7.5,
  sacrifice: 8.2,
  file: 1.7,
  rank: 2.1,
  mate: 3.4,
  engine: 4.6,
  smother: 3.3,
};

export function render(ctx, canvas, game) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#07060b";
  ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w / VIEW_W, h / VIEW_H);
  const ox = (w - VIEW_W * scale) / 2;
  const oy = (h - VIEW_H * scale) / 2;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, VIEW_H);
  ctx.clip();
  if (game.phase === "menu") drawMenu(ctx, game);
  else drawFight(ctx, game);
  ctx.restore();
}

function drawMenu(ctx, game) {
  drawSky(ctx, 0);
  drawHall(ctx, 0);
  drawBoard(ctx, 0);
  const t = game.time || 0;
  const left = preview(game.you || "levy", 470, 1, t);
  const rightId = game.mode === "analysis" ? "king" : game.opp || "hikaru";
  const right = preview(rightId, 810, -1, t + 2);
  if (game.you === game.opp) right.alt = true;
  drawFighter(ctx, left);
  drawFighter(ctx, right);
  ctx.fillStyle = "rgba(7,6,11,0.25)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function preview(id, x, facing, anim) {
  if (id === "king") {
    return {
      dummy: true,
      id: "king",
      x,
      y: GROUND,
      facing,
      pose: "idle",
      anim,
      skin: "#e7d3a1",
      cloth: "#f4efe2",
      hair: "#f7f1e4",
      trim: "#c9a24a",
      accent: "#f3e6d0",
    };
  }
  const c = CHARS[id];
  return {
    id,
    x,
    y: GROUND,
    facing,
    pose: Math.sin(anim * 1.4) > 0.92 ? "punch" : "idle",
    anim,
    pinCharges: id === "levy" ? 1 : 0,
    kit: "base",
    skin: c.skin,
    hair: c.hair,
    cloth: c.cloth,
    trim: c.trim,
    accent: c.accent,
    action: null,
  };
}

function drawFight(ctx, game) {
  const shake = game.shake || 0;
  const sx = (Math.random() - 0.5) * shake * 16;
  const sy = (Math.random() - 0.5) * shake * 10;
  ctx.save();
  ctx.translate(-game.camX + sx, sy);
  drawSky(ctx, game.camX);
  drawHall(ctx, game.camX);
  drawBoard(ctx, game.camX);
  for (const g of game.ghosts) drawFighter(ctx, g, g.life / 0.18 * 0.35);
  for (const p of game.projectiles) drawProjectile(ctx, p);
  for (const b of game.beams) drawBeam(ctx, b);
  for (const a of game.arrows) drawArrow(ctx, a);
  const order = [...game.fighters].sort((a, b) => a.x - b.x);
  for (const f of order) drawFighter(ctx, f, 1);
  for (const p of game.particles) drawParticle(ctx, p);
  for (const f of game.floats) drawFloat(ctx, f);
  ctx.restore();
  drawHud(ctx, game);
  if (game.flash > 0) {
    ctx.fillStyle = game.flashColor || "#fff";
    ctx.globalAlpha = Math.min(0.35, game.flash);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
  }
}

function drawSky(ctx, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, "#241628");
  g.addColorStop(0.55, "#120e16");
  g.addColorStop(1, "#1a120e");
  ctx.fillStyle = g;
  ctx.fillRect(cam - 40, 0, VIEW_W + 80, VIEW_H);
  ctx.save();
  ctx.translate(cam + 980, 120);
  ctx.fillStyle = "#f3e6d0";
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = "#1a120e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -22);
  ctx.moveTo(0, 0);
  ctx.lineTo(14, 6);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawHall(ctx, cam) {
  ctx.save();
  ctx.translate(cam, 0);
  ctx.fillStyle = "#241810";
  for (let i = 0; i < 6; i++) {
    const x = 80 + i * 230;
    ctx.fillRect(x, 250, 28, GROUND - 250);
    ctx.fillStyle = "#3a2418";
    ctx.fillRect(x - 16, 230, 60, 22);
    ctx.fillStyle = "#241810";
  }
  ctx.fillStyle = "rgba(243,230,208,0.05)";
  ctx.fillRect(0, 210, VIEW_W, 18);
  drawSilhouette(ctx, 180, 470, "rook", 150, "rgba(243,230,208,0.06)");
  drawSilhouette(ctx, 1080, 450, "queen", 190, "rgba(243,230,208,0.07)");
  ctx.restore();
}

function drawBoard(ctx, cam) {
  const size = 80;
  const start = Math.floor(cam / size) * size - size;
  for (let x = start; x < cam + VIEW_W + size; x += size) {
    const file = Math.floor(x / size);
    const light = file % 2 === 0;
    ctx.fillStyle = light ? "#e6d3b0" : "#8d6242";
    ctx.fillRect(x, GROUND, size, VIEW_H - GROUND);
    ctx.fillStyle = light ? "#6b442c" : "#f3e6d0";
    ctx.font = "12px ui-monospace, monospace";
    ctx.globalAlpha = 0.55;
    ctx.fillText("abcdefgh"[((file % 8) + 8) % 8], x + 6, GROUND + 16);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = "#3a2418";
  ctx.fillRect(start, GROUND - 8, cam + VIEW_W - start + 100, 8);
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(start, GROUND + 70, cam + VIEW_W, 80);
}

function drawFighter(ctx, f, alpha = 1) {
  if (!f) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, (f.y || GROUND) + (f.visualDy || 0));
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 4, f.dummy ? 40 : 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(f.facing || 1, 1);
  const squash = f.squash || 0;
  ctx.scale(1 + squash * 0.4, 1 - squash);
  if (f.pose === "down" || f.dead) ctx.rotate(-1.15);
  if (f.dummy || f.id === "king") {
    drawKing(ctx, f);
    ctx.restore();
    if (f.speech) drawSpeech(ctx, f);
    return;
  }
  const vessel = f.kit === "vessel";
  const trim = f.alt ? "#ff7b8a" : vessel ? "#7ef0ff" : f.trim;
  const cloth = vessel ? "#12080e" : f.cloth;
  const step = f.pose === "walk" ? Math.sin((f.anim || 0) * 11) : f.pose === "air" ? 0.55 : 0;
  const punching = f.pose === "punch" || f.pose === "rush" || f.pose === "kick" || f.pose === "cast" || f.pose === "ult";
  const extend = punching ? 1 : 0;
  limb(ctx, -8, -46, -14 + step * 10, -8, 9, cloth);
  limb(ctx, 8, -46, 12 - step * 10, -8, 9, cloth);
  ctx.fillStyle = f.skin;
  ctx.beginPath();
  ctx.arc(-14 + step * 10, -6, 5, 0, Math.PI * 2);
  ctx.arc(12 - step * 10, -6, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cloth;
  roundRect(ctx, -24, -92, 48, 50, 8);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-24, -78, 6, 28);
  if (f.id === "levy") {
    ctx.fillStyle = "#f4f7ff";
    ctx.fillRect(-8, -70, 16, 8);
  } else {
    ctx.fillStyle = trim;
    ctx.fillRect(-16, -74, 32, 4);
  }
  const guard = f.pose === "block" || f.pose === "counter";
  const armY = guard ? -88 : -78;
  limb(ctx, -16, -78, guard ? -28 : -26, guard ? -96 : -48, 7, cloth);
  limb(ctx, 16, -78, 20 + extend * 28, armY + (f.pose === "kick" ? 10 : extend * 6), 7, cloth);
  ctx.fillStyle = f.skin;
  ctx.beginPath();
  ctx.arc(guard ? -28 : -26, guard ? -96 : -48, 5, 0, Math.PI * 2);
  ctx.arc(20 + extend * 28, armY + (f.pose === "kick" ? 10 : extend * 6), 5.5, 0, Math.PI * 2);
  ctx.fill();
  if (f.pose === "kick" || f.pose === "slam") {
    limb(ctx, 8, -46, 36, -28, 8, cloth);
  }
  ctx.fillStyle = f.skin;
  ctx.beginPath();
  ctx.arc(0, -108, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a120e";
  ctx.fillRect(-16, -104, 32, 14);
  if (f.id === "levy") drawLevyHead(ctx, f, vessel);
  else drawHikaruHead(ctx, f, vessel);
  if (vessel) {
    ctx.strokeStyle = "rgba(255,51,85,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -70);
    ctx.lineTo(-4, -88);
    ctx.lineTo(6, -64);
    ctx.stroke();
    ctx.fillStyle = "#7ef0ff";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText("M", -4, -132);
  }
  if (f.id === "levy" && f.pinCharges > 0 && !vessel) {
    const a = (f.anim || 0) * 2.2;
    ctx.strokeStyle = "rgba(121,199,255,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -70, 48, a, a + 1.2);
    ctx.stroke();
    ctx.fillStyle = "#79c7ff";
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 48, -70 + Math.sin(a) * 18, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (alpha > 0.9 && f.speech) drawSpeech(ctx, f);
}

function drawLevyHead(ctx, f) {
  ctx.fillStyle = f.hair;
  ctx.beginPath();
  ctx.arc(0, -116, 15, Math.PI, 0);
  ctx.fill();
  for (const [dx, dy, rx] of [
    [-12, -118, 7],
    [-4, -126, 8],
    [6, -124, 8],
    [13, -116, 6],
    [0, -120, 9],
  ]) {
    ctx.beginPath();
    ctx.ellipse(dx, dy, rx, rx + 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = f.hair;
  ctx.beginPath();
  ctx.ellipse(0, -98, 14, 8, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillRect(-12, -104, 24, 6);
  ctx.fillStyle = "#0e0c0a";
  roundRect(ctx, -15, -112, 30, 7, 2);
  ctx.fill();
  ctx.fillStyle = "rgba(121,199,255,0.9)";
  ctx.fillRect(-11, -110, 4, 3);
  ctx.fillRect(7, -110, 4, 3);
}

function drawHikaruHead(ctx, f, vessel) {
  ctx.fillStyle = f.hair;
  ctx.beginPath();
  ctx.arc(0, -114, 16, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  ctx.fillRect(-15, -112, 30, 10);
  ctx.beginPath();
  ctx.moveTo(-16, -112);
  ctx.lineTo(-18, -100);
  ctx.lineTo(-8, -108);
  ctx.fill();
  ctx.fillStyle = "#1a120e";
  ctx.fillRect(-11, -112, 8, 2);
  ctx.fillRect(3, -112, 8, 2);
  ctx.fillStyle = vessel ? "#7ef0ff" : "#1a120e";
  ctx.fillRect(-7, -110, 3, 2);
  ctx.fillRect(4, -110, 3, 2);
  ctx.strokeStyle = "#6a3a28";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(6, -100);
  ctx.quadraticCurveTo(12, -98, 10, -96);
  ctx.stroke();
}

function drawKing(ctx) {
  ctx.fillStyle = "#f7f1e4";
  ctx.fillRect(-16, -78, 32, 56);
  ctx.beginPath();
  ctx.moveTo(-22, -78);
  ctx.lineTo(0, -118);
  ctx.lineTo(22, -78);
  ctx.fill();
  ctx.fillRect(-4, -132, 8, 18);
  ctx.fillRect(-12, -128, 24, 6);
  ctx.fillStyle = "#1a120e";
  ctx.fillRect(-6, -64, 3, 3);
  ctx.fillRect(3, -64, 3, 3);
  ctx.fillRect(-5, -54, 10, 2);
  ctx.fillStyle = "#c9a24a";
  ctx.fillRect(-18, -28, 36, 6);
}

function drawSpeech(ctx, f) {
  const text = f.speech.text;
  ctx.save();
  ctx.font = "14px Georgia, serif";
  const max = 260;
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > max && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3);
  const w = Math.min(max + 22, Math.max(...shown.map((ln) => ctx.measureText(ln).width)) + 22);
  const x = f.x - w / 2;
  const y = f.y - 156 - (shown.length - 1) * 16;
  ctx.fillStyle = "rgba(243,230,208,0.94)";
  roundRect(ctx, x, y, w, 16 + shown.length * 16, 8);
  ctx.fill();
  ctx.fillStyle = "#1a120e";
  shown.forEach((ln, i) => ctx.fillText(ln, x + 11, y + 18 + i * 16));
  ctx.restore();
}

function drawProjectile(ctx, p) {
  if (p.delay > 0) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.kind === "knight") {
    drawSilhouette(ctx, 0, 8, "knight", 28, p.color || "#79c7ff");
  } else if (p.kind === "slash") {
    ctx.strokeStyle = p.color || "#7ef0ff";
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-30, 10);
    ctx.lineTo(34, -16);
    ctx.stroke();
  } else if (p.kind === "arrow") {
    ctx.strokeStyle = p.color || "#c084fc";
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -80);
    ctx.lineTo(0, 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBeam(ctx, b) {
  if (b.delay > 0) return;
  const x = b.dir === 1 ? b.x : b.x - 760;
  ctx.save();
  ctx.globalAlpha = Math.max(0.15, b.life / (b.max || 0.4));
  const grad = ctx.createLinearGradient(x, b.y, x + 760, b.y);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.2, b.color || "#c084fc");
  grad.addColorStop(0.8, b.color || "#c084fc");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(x, b.y - 18, 760, 36);
  ctx.restore();
}

function drawArrow(ctx, a) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, a.life);
  ctx.strokeStyle = "#c084fc";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x - 80, a.y - 160);
  ctx.lineTo(a.x + 20, a.y - 40);
  ctx.stroke();
  ctx.restore();
}

function drawParticle(ctx, p) {
  const a = Math.max(0, p.life / (p.max || 0.5));
  ctx.save();
  ctx.globalAlpha = a;
  if (p.kind === "square") {
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(p.x - 18, GROUND - 8, 36, 36);
  } else if (p.kind === "piece") {
    drawSilhouette(ctx, p.x, p.y, p.piece || "pawn", 16, p.color);
  } else {
    ctx.fillStyle = p.color || "#fff";
    ctx.fillRect(p.x, p.y, p.size || 3, p.size || 3);
  }
  ctx.restore();
}

function drawFloat(ctx, f) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, f.life / (f.max || 0.8));
  ctx.fillStyle = f.color || "#fff";
  ctx.font = f.big ? "bold 22px Georgia, serif" : "bold 14px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(f.text, f.x, f.y);
  ctx.restore();
}

function drawHud(ctx, game) {
  const a = game.fighters[0];
  const b = game.fighters[1];
  if (!a || !b) return;
  bar(ctx, a, 36, false);
  bar(ctx, b, VIEW_W - 456, true);
  drawEval(ctx, a, b);
  if (game.banner) drawBanner(ctx, game.banner);
  if (game.comboLife > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.comboLife);
    ctx.fillStyle = "#f3e6d0";
    ctx.font = "bold 28px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(game.comboText, VIEW_W / 2, 210);
    ctx.restore();
  }
  drawHotbar(ctx, a, 652);
  if (game.mode === "local") drawHotbar(ctx, b, 652, true);
  drawChat(ctx, game);
  if (game.phase === "intro") {
    ctx.fillStyle = "#f3e6d0";
    ctx.font = "bold 42px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(a.name.toUpperCase(), 320, 300);
    ctx.font = "16px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`${a.title} · he/him`, 320, 326);
    ctx.font = "bold 28px Georgia, serif";
    ctx.fillText("VS", VIEW_W / 2, 300);
    ctx.font = "bold 42px Georgia, serif";
    ctx.fillText(b.name.toUpperCase(), 960, 300);
    ctx.font = "16px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(b.dummy ? "he resigned. he stood up." : `${b.title} · he/him`, 960, 326);
  }
  if ((game.hintT || 0) > 0 && game.phase === "fight") {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.hintT);
    ctx.fillStyle = "rgba(20,14,10,0.72)";
    roundRect(ctx, 160, 156, 960, 26, 6);
    ctx.fill();
    ctx.fillStyle = "#f3e6d0";
    ctx.font = "13px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    const local = game.mode === "local" ? "     P2: arrows, K, 7-0, O special, U ult" : "";
    ctx.fillText("E tempo    1 2 3 4    R special    G ult    F block    Shift dash    T taunt" + local, VIEW_W / 2, 174);
    ctx.restore();
  }
}

function bar(ctx, f, x, mirror) {
  ctx.save();
  ctx.textAlign = mirror ? "right" : "left";
  ctx.fillStyle = "#f3e6d0";
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillText(f.name, mirror ? x + 420 : x, 32);
  ctx.font = "12px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = f.accent || "#e6c15a";
  const sub = f.kit === "vessel" ? "THE VESSEL · STOCKFISH" : (f.title || "").toUpperCase();
  ctx.fillText(sub, mirror ? x + 420 : x, 48);
  ctx.fillStyle = "#1a120e";
  roundRect(ctx, x, 56, 420, 16, 4);
  ctx.fill();
  const pct = Math.max(0, f.hp / f.maxHp);
  ctx.fillStyle = pct < 0.28 ? "#e23b3b" : "#f3e6d0";
  const fw = 416 * pct;
  ctx.fillRect(mirror ? x + 420 - 2 - fw : x + 2, 58, fw, 12);
  ctx.fillStyle = "#2a2118";
  roundRect(ctx, x, 78, 420, 8, 3);
  ctx.fill();
  ctx.fillStyle = f.meter >= 100 ? "#3ddc77" : "#e6c15a";
  ctx.fillRect(x + 2, 80, 416 * Math.min(1, f.meter / 100), 4);
  ctx.fillStyle = "rgba(243,230,208,0.7)";
  ctx.font = "11px ui-monospace, monospace";
  ctx.textAlign = mirror ? "left" : "right";
  const secs = Math.ceil(f.clock || 0);
  const m = Math.floor(secs / 60);
  const s = String(secs % 60).padStart(2, "0");
  ctx.fillText(`${f.clockName || "RAPID"} ${m}:${s}`, mirror ? x : x + 420, 100);
  ctx.restore();
}

function drawEval(ctx, a, b) {
  const total = Math.max(1, a.hp + b.hp);
  const w = 220;
  const x = VIEW_W / 2 - w / 2;
  ctx.fillStyle = "rgba(20,14,10,0.8)";
  roundRect(ctx, x, 108, w, 14, 3);
  ctx.fill();
  ctx.fillStyle = "#f3e6d0";
  ctx.fillRect(x, 108, w * (a.hp / total), 14);
  ctx.fillStyle = "#1a120e";
  ctx.fillRect(x + w * (a.hp / total), 108, w * (b.hp / total), 14);
  const pawns = (a.hp - b.hp) / 18;
  let text = `${pawns >= 0 ? "+" : ""}${pawns.toFixed(1)}`;
  if (b.hp <= 0) text = "M1";
  if (a.hp <= 0) text = "-M1";
  ctx.fillStyle = "#f3e6d0";
  ctx.font = "bold 13px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(text, VIEW_W / 2, 132);
  ctx.font = "11px Georgia, serif";
  ctx.fillStyle = "rgba(243,230,208,0.75)";
  const hikaru = a.id === "hikaru" ? a : b.id === "hikaru" ? b : null;
  const opp = hikaru && (hikaru === a ? b : a);
  const lie = hikaru && opp && hikaru.hp + 8 < opp.hp;
  ctx.fillText(lie ? "Hikaru: it's equal. it's equal." : "eval, allegedly", VIEW_W / 2, 148);
}

function drawBanner(ctx, b) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, b.life * 2, (b.max || 1) > 0 ? 1 : 1);
  ctx.textAlign = "center";
  ctx.fillStyle = b.color || "#f3e6d0";
  ctx.font = "bold 54px Georgia, serif";
  ctx.fillText(b.title, VIEW_W / 2, 250);
  ctx.font = "18px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = "#f3e6d0";
  ctx.fillText(b.sub || "", VIEW_W / 2, 278);
  ctx.restore();
}

function drawHotbar(ctx, f, y, mirror = false) {
  if (!f || f.dummy || !CHARS[f.id]) return;
  const moves = f.kit === "vessel" && CHARS[f.id].vessel ? CHARS[f.id].vessel : CHARS[f.id].moves;
  const keys = moves.filter((m) => m.key !== "E");
  const gap = 8;
  const bw = 86;
  const total = keys.length * bw + (keys.length - 1) * gap;
  let x = mirror ? VIEW_W - 40 - total : 40;
  const map = f.kit === "vessel" ? CD_MAP.vessel : CD_MAP[f.id];
  for (const m of keys) {
    const special = m.key === "R";
    const ult = m.key === "G";
    ctx.fillStyle = "rgba(12,9,8,0.82)";
    roundRect(ctx, x, y, bw, 48, 6);
    ctx.fill();
    ctx.strokeStyle = special ? "#e6c15a" : ult ? "#3ddc77" : "rgba(243,230,208,0.25)";
    ctx.lineWidth = special || ult ? 2 : 1;
    ctx.stroke();
    let frac = 0;
    if (ult) frac = f.kit === "vessel" ? (f.tablebaseUsed ? 1 : 0) : 1 - Math.min(1, f.meter / 100);
    else if (map && map[m.key]) {
      const id = map[m.key];
      const max = CD_MAX[id] || 6;
      frac = Math.min(1, (f.cds[id] || 0) / max);
    }
    if (frac > 0.02) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(x, y, bw, 48 * frac);
    }
    ctx.fillStyle = special ? "#e6c15a" : "#f3e6d0";
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(m.key, x + 8, y + 16);
    ctx.font = "11px Georgia, serif";
    wrap(ctx, m.name, x + 8, y + 30, bw - 14, 2);
    x += bw + gap;
  }
}

function wrap(ctx, text, x, y, width, lines) {
  const words = text.split(" ");
  let line = "";
  let n = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > width && line) {
      ctx.fillText(line, x, y + n * 12);
      n += 1;
      line = word;
      if (n >= lines) return;
    } else line = test;
  }
  if (n < lines) ctx.fillText(line, x, y + n * 12);
}

function drawChat(ctx, game) {
  ctx.save();
  let y = VIEW_H - 36;
  const rows = game.chat.slice(-5);
  for (let i = rows.length - 1; i >= 0; i--) {
    const c = rows[i];
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.font = "12px ui-monospace, monospace";
    ctx.fillStyle = "#e6c15a";
    ctx.textAlign = "left";
    ctx.fillText(c.user, 20, y);
    ctx.fillStyle = "#f3e6d0";
    ctx.fillText(c.text, 20 + ctx.measureText(c.user).width + 8, y);
    y -= 16;
  }
  ctx.restore();
}

function drawSilhouette(ctx, x, y, type, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  const u = s / 28;
  if (type === "pawn") {
    ctx.beginPath();
    ctx.arc(0, -16 * u, 6 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-7 * u, -8 * u, 14 * u, 8 * u);
    ctx.fillRect(-10 * u, 0, 20 * u, 4 * u);
  } else if (type === "rook") {
    ctx.fillRect(-8 * u, -20 * u, 16 * u, 20 * u);
    ctx.fillRect(-10 * u, 0, 20 * u, 4 * u);
    ctx.fillRect(-10 * u, -24 * u, 5 * u, 6 * u);
    ctx.fillRect(-2 * u, -24 * u, 4 * u, 6 * u);
    ctx.fillRect(5 * u, -24 * u, 5 * u, 6 * u);
  } else if (type === "knight") {
    ctx.beginPath();
    ctx.moveTo(-8 * u, 2 * u);
    ctx.lineTo(-8 * u, -8 * u);
    ctx.lineTo(0, -10 * u);
    ctx.lineTo(2 * u, -22 * u);
    ctx.lineTo(10 * u, -12 * u);
    ctx.lineTo(6 * u, 2 * u);
    ctx.fill();
  } else if (type === "bishop") {
    ctx.beginPath();
    ctx.moveTo(0, -24 * u);
    ctx.lineTo(8 * u, 2 * u);
    ctx.lineTo(-8 * u, 2 * u);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -8 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === "queen") {
    ctx.beginPath();
    ctx.moveTo(-12 * u, 2 * u);
    ctx.lineTo(-8 * u, -16 * u);
    ctx.lineTo(0, -8 * u);
    ctx.lineTo(8 * u, -18 * u);
    ctx.lineTo(12 * u, 2 * u);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -20 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
