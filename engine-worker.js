// Stockfish 19 Lite single-threaded worker.
// Prefer the small, version-pinned files attached to the official stockfish.js
// GitHub release. The matching JS and WASM are served from the same directory.
const engineFile = "stockfish-19-lite-single.js";
const engineBases = [
  "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/",
  "https://unpkg.com/stockfish@19.0.1/bin/",
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/"
];

let loaded = false;
const errors = [];

for (const base of engineBases) {
  try {
    const engineUrl = new URL(engineFile, base).href;
    postMessage("[loader] Loading Stockfish from " + new URL(base).hostname + "…");

    // Emscripten reads the global Module object before starting the WASM runtime.
    // Keep the WASM URL paired with the exact JS build that was loaded.
    var Module = {
      locateFile: function (file) {
        return new URL(file, base).href;
      },
      onRuntimeInitialized: function () {
        postMessage("[loader] Stockfish WASM runtime initialized.");
      },
      onAbort: function (reason) {
        postMessage("[loader-error] Stockfish WASM aborted: " + String(reason));
      },
      printErr: function (message) {
        // Emscripten may write non-fatal diagnostics to stderr.
        postMessage("[engine-log] " + String(message));
      }
    };

    importScripts(engineUrl);
    loaded = true;
    postMessage("[loader] Engine script loaded; waiting for WASM runtime…");
    break;
  } catch (error) {
    errors.push(new URL(base).hostname + ": " + (error && error.message ? error.message : String(error)));
  }
}

if (!loaded) {
  postMessage("[loader-error] Could not load Stockfish JavaScript: " + errors.join(" | "));
}
