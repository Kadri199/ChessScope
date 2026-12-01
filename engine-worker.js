// Stockfish 19 Lite single-threaded worker.
// Let the upstream loader fetch its matching WASM file. Avoid manual
// WASM prefetching and synthetic message dispatch.
const engineFile = "stockfish-19-lite-single.js";
const engineBases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/",
  "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/"
];
let loaded = false;
const errors = [];
for (const base of engineBases) {
  try {
    postMessage("[loader] Loading Stockfish from " + new URL(base).hostname + "…");
    self.Module = { locateFile: file => new URL(file, base).href };
    importScripts(base + engineFile);
    loaded = true;
    postMessage("[loader] Stockfish script loaded; WASM initialization in progress…");
    break;
  } catch (error) {
    errors.push(new URL(base).hostname + ": " + (error?.message || String(error)));
  }
}
if (!loaded) postMessage("[loader-error] Could not load Stockfish JavaScript: " + errors.join(" | "));
