import http from "http";
import fs from "fs";
import os from "os";
import path from "path";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import { WebSocketServer } from "ws";
import { addHuman, applyInput, consumeEvents, createMatch, removeHuman, snapshot, step } from "./js/arena.js";
import { planLine } from "./js/voice.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8780;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

const ESPEAK = process.env.ESPEAK || path.join(__dirname, "bin", "espeak-ng");
// The GitHub Pages copy of the client calls this server from another origin.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 4000) {
        reject(new Error("too long"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function escapeXml(text) {
  return String(text).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
}

function sayWav(body) {
  const id = body.id === "hikaru" ? "hikaru" : "levy";
  const text = String(body.text || "").slice(0, 280);
  if (!text.trim()) return Promise.reject(new Error("empty"));
  const plan = planLine(id, text, body.mood || "default");
  const ssml = `<speak>${plan
    .map((step) => {
      const pitch = Math.max(-70, Math.min(70, Math.round((step.pitch - 1) * 100)));
      const rate = Math.max(60, Math.min(180, Math.round(step.rate * 100)));
      const sign = pitch >= 0 ? "+" : "";
      return `<prosody pitch="${sign}${pitch}%" rate="${rate}%">${escapeXml(step.part)}</prosody>`;
    })
    .join(" ")}</speak>`;
  const voice = id === "hikaru" ? "en-gb+m2" : "en-us+m3";
  const wavPath = path.join(os.tmpdir(), `cjk-${process.pid}-${Date.now()}.wav`);
  return new Promise((resolve, reject) => {
    const child = spawn(ESPEAK, ["-v", voice, "-m", "-w", wavPath, ssml], { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (chunk) => {
      err += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(err || `espeak ${code}`));
        return;
      }
      fs.readFile(wavPath, (readErr, data) => {
        fs.unlink(wavPath, () => {});
        if (readErr) reject(readErr);
        else resolve(data);
      });
    });
  });
}

const match = createMatch();
const sockets = new Map();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === "OPTIONS" && (url.pathname === "/say" || url.pathname === "/status")) {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  if (url.pathname === "/say" && req.method === "POST") {
    readBody(req)
      .then(sayWav)
      .then((wav) => {
        res.writeHead(200, { ...CORS, "content-type": "audio/wav" });
        res.end(wav);
      })
      .catch((err) => {
        res.writeHead(500, { ...CORS, "content-type": "text/plain" });
        res.end(String(err.message || err));
      });
    return;
  }
  if (url.pathname === "/status") {
    const humans = match.players.filter((p) => !p.bot).length;
    res.writeHead(200, { ...CORS, "content-type": "application/json" });
    res.end(JSON.stringify({ players: match.players.length, humans }));
    return;
  }
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.resolve(__dirname, "." + rel);
  if (!file.startsWith(__dirname)) {
    res.writeHead(403);
    res.end("no");
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    const type = TYPES[path.extname(file)] || "application/octet-stream";
    res.writeHead(200, { "content-type": type, "cache-control": "no-cache" });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (ws) => {
  let player = null;
  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (msg.t === "join") {
      if (player) return;
      const charId = msg.charId === "hikaru" ? "hikaru" : "levy";
      player = addHuman(match, charId);
      sockets.set(player.id, ws);
      ws.send(JSON.stringify({ t: "welcome", id: player.id }));
      return;
    }
    if (msg.t === "input" && player) applyInput(player, msg);
  });
  ws.on("close", () => {
    if (!player) return;
    sockets.delete(player.id);
    removeHuman(match, player.id);
    player = null;
  });
});

setInterval(() => {
  step(match, 1 / 30);
  const snap = snapshot(match);
  const payload = JSON.stringify({ t: "state", snap });
  for (const ws of sockets.values()) {
    if (ws.readyState === 1) ws.send(payload);
  }
  consumeEvents(match);
}, 1000 / 30);

server.listen(PORT, () => {
  console.log(`ffa server http://127.0.0.1:${PORT}`);
});
