// Stockfish 19 Lite single-threaded loader.
// Preload the matching WASM bytes, then let Stockfish install its own UCI handler.
// Never wrap self.onmessage: doing so can cause recursive message dispatch.
const engineFile = "stockfish-19-lite-single.js";
const wasmFile = "stockfish-19-lite-single.wasm";
const engineBases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/",
  "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/"
];

(async () => {
  const errors = [];
  for (const base of engineBases) {
    try {
      postMessage("[loader] Downloading engine from " + new URL(base).hostname + "…");
      const response = await fetch(base + wasmFile, { mode: "cors", cache: "force-cache" });
      if (!response.ok) throw new Error("WASM HTTP " + response.status + " from " + base);
      const wasmBinary = await response.arrayBuffer();
      if (wasmBinary.byteLength < 1000000) throw new Error("WASM response too small: " + wasmBinary.byteLength);
      self.Module = {
        wasmBinary,
        locateFile: (file) => base + file
      };
      importScripts(base + engineFile);
      postMessage("[loader] Stockfish script loaded; initializing engine…");
      return;
    } catch (error) {
      errors.push(base + " — " + (error && error.message ? error.message : String(error)));
    }
  }
  postMessage("[loader-error] All Stockfish sources failed: " + errors.join(" | "));
})();
