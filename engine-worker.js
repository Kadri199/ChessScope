// Stockfish 19 Lite single-threaded worker loader.
// Fetch the WASM explicitly before importing the engine so it cannot stall
// while looking for the wrong default filename (stockfish.wasm).
const assets = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/"
];
const jsName = "stockfish-19-lite-single.js";
const wasmName = "stockfish-19-lite-single.wasm";
const pending = [];
let engineLoaded = false;

self.addEventListener("message", (event) => {
  if (!engineLoaded) {
    pending.push(event.data);
    event.stopImmediatePropagation();
  }
});

(async () => {
  const failures = [];
  for (const base of assets) {
    try {
      postMessage("[loader] Downloading Stockfish WASM from " + new URL(base).hostname + "…");
      const response = await fetch(base + wasmName, { mode: "cors" });
      if (!response.ok) throw new Error("WASM HTTP " + response.status);
      const wasmBinary = await response.arrayBuffer();
      if (wasmBinary.byteLength < 1000000) throw new Error("Invalid WASM size: " + wasmBinary.byteLength);

      self.Module = {
        wasmBinary,
        locateFile: (file) => base + (file.endsWith(".wasm") ? wasmName : file)
      };
      postMessage("[loader] WASM downloaded (" + Math.round(wasmBinary.byteLength / 1024) + " KB); importing engine…");
      importScripts(base + jsName);
      engineLoaded = true;
      postMessage("[loader] Stockfish loaded; initializing engine…");

      for (const data of pending.splice(0)) {
        self.dispatchEvent(new MessageEvent("message", { data }));
      }
      return;
    } catch (error) {
      failures.push(new URL(base).hostname + ": " + (error && error.message ? error.message : String(error)));
    }
  }
  postMessage("[loader-error] Could not initialize Stockfish assets. " + failures.join(" | "));
})();
