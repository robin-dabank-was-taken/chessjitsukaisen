// Where the game server lives. Empty means the server that served this page.
// GitHub Pages can't run the server, so the Pages copy talks to the hosted one.
// Add ?server=https://example.com to the page URL to point at any other server.
const HOSTED = "https://chessjitsukaisen.onrender.com";

const loc = typeof location !== "undefined" ? location : null;
const override = loc ? new URLSearchParams(loc.search).get("server") : null;

export const SERVER = (override || (loc?.hostname.endsWith("github.io") ? HOSTED : "")).replace(/\/$/, "");

export function httpUrl(path) {
  return `${SERVER}${path}`;
}

export function wsUrl(path) {
  if (SERVER) return SERVER.replace(/^http/, "ws") + path;
  return `${loc.protocol === "https:" ? "wss" : "ws"}://${loc.host}${path}`;
}
