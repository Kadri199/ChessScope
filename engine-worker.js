// Stockfish 19 Lite single-threaded worker loader.
const base = "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/";
const engineFile = "stockfish-19-lite-single.js";
const wasmFile = "stockfish-19-lite-single.wasm";

var Module = {
  locateFile: function (file) {
    // This release names its WASM asset differently from the internal
    // default ("stockfish.wasm"). Map it to the exact published asset.
    if (file.endsWith(".wasm")) return new URL(wasmFile, base).href;
    return new URL(file, base).href;
  },
  onRuntimeInitialized: function () {
    postMessage("[loader] Stockfish WASM runtime initialized.");
  },
  onAbort: function (reason) {
    postMessage("[loader-error] Stockfish WASM aborted: " + String(reason));
  },
  printErr: function (message) {
    postMessage("[engine-log] " + String(message));
  }
};

try {
  postMessage("[loader] Loading Stockfish JavaScript…");
  importScripts(new URL(engineFile, base).href);
  postMessage("[loader] JavaScript loaded; downloading matching WASM…");
} catch (error) {
  postMessage("[loader-error] " + (error && error.message ? error.message : String(error)));
}
