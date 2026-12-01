// Stockfish 19 Lite, single-threaded WebAssembly worker.
// The single-threaded build works on GitHub Pages without COOP/COEP headers.
const engineFile = "stockfish-19-lite-single.js";
const engineBases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/",
  "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/"
];

let engineLoaded = false;
let lastError = null;

for (const base of engineBases) {
  try {
    self.Module = {
      locateFile: (file) => base + file
    };
    importScripts(base + engineFile);
    engineLoaded = true;
    break;
  } catch (error) {
    lastError = error;
  }
}

if (!engineLoaded) {
  throw new Error(
    "Unable to load Stockfish 19 from the available CDNs. " +
    (lastError ? lastError.message : "")
  );
}
