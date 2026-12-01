// Cache-busted Stockfish 19 Lite single-threaded loader.
// The npm package stores browser engine assets in /bin/; the GitHub
// release assets are at the release root. The matching WASM is resolved
// from the same base URL by locateFile.
const engineFile = "stockfish-19-lite-single.js";
const engineBases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/",
  "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/"
];

let loaded = false;
let lastError = null;

for (const base of engineBases) {
  try {
    self.Module = { locateFile: (file) => base + file };
    importScripts(base + engineFile);
    loaded = true;
    break;
  } catch (error) {
    lastError = error;
  }
}

if (!loaded) {
  throw new Error("Could not load Stockfish 19 Lite from any configured source. " +
    (lastError?.message || "Unknown script loading error"));
}
