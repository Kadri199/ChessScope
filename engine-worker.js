// Stockfish.js 19.0.1 browser-worker bootstrap.
//
// IMPORTANT: the imported Stockfish bundle is itself a complete Worker program.
// Do not intercept or replay its message events, and do not override Module.
// Stockfish resolves its WASM URL from this worker's location hash, so app.js
// supplies the exact matching WASM URL in that hash.
try {
  importScripts("https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/stockfish-19-lite-single.js");
} catch (error) {
  postMessage("[loader-error] Could not import Stockfish 19: " +
    (error && error.message ? error.message : String(error)));
}
