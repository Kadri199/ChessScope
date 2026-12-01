// Stockfish 19 Lite single-threaded worker.
// The JavaScript glue and its matching WASM must come from the same CDN folder.
const engineFile = "stockfish-19-lite-single.js";
const engineBases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/"
];
let loaded = false;
const errors = [];

for (const base of engineBases) {
  try {
    const engineUrl = new URL(engineFile, base).href;
    postMessage("[loader] Loading Stockfish from " + new URL(base).hostname + "…");

    // Emscripten reads the global Module object before starting the WASM runtime.
    // Explicitly route the companion .wasm file to the same versioned CDN folder.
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
        postMessage("[loader-error] " + String(message));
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
