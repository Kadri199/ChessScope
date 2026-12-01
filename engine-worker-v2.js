// Stockfish 19 Lite single-threaded loader.
// Keep this wrapper deliberately simple: Stockfish installs its own UCI message
// handler. Do not wrap or reassign self.onmessage here (that caused recursion).
const engineFile = "stockfish-19-lite-single.js";
const engineBases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/"
];

let loaded = false;
let lastError = null;

for (const base of engineBases) {
  try {
    self.Module = {
      locateFile: (file) => base + file
    };
    importScripts(base + engineFile);
    loaded = true;
    break;
  } catch (error) {
    lastError = error;
  }
}

if (!loaded) {
  postMessage("[loader-error] Could not import Stockfish 19: " +
    (lastError && lastError.message ? lastError.message : String(lastError)));
}
