// Stockfish 19 Lite single-threaded worker loader.
// Load the individual npm asset from jsDelivr (not the oversized package root).
const base = "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/";
const engineFile = "stockfish-19-lite-single.js";

try {
  postMessage("[loader] Loading Stockfish JavaScript from jsDelivr…");
  importScripts(new URL(engineFile, base).href);
  postMessage("[loader] Stockfish JavaScript loaded; starting WASM download…");
} catch (primaryError) {
  postMessage("[loader] jsDelivr failed; trying unpkg…");
  try {
    importScripts("https://unpkg.com/stockfish@19.0.1/bin/stockfish-19-lite-single.js");
    postMessage("[loader] Stockfish JavaScript loaded from unpkg; starting WASM download…");
  } catch (fallbackError) {
    postMessage("[loader-error] Could not load Stockfish JavaScript. jsDelivr: " +
      (primaryError && primaryError.message ? primaryError.message : String(primaryError)) +
      " | unpkg: " +
      (fallbackError && fallbackError.message ? fallbackError.message : String(fallbackError)));
  }
}
