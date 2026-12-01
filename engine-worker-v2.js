// Stockfish 19 Lite single-threaded loader.
// Buffer UCI messages while the engine assets load, then replay them.
// Do not replace or wrap Stockfish's own onmessage handler.
const engineFile = "stockfish-19-lite-single.js";
const wasmFile = "stockfish-19-lite-single.wasm";
const engineBases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/",
  "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/"
];

const pendingMessages = [];
let engineLoaded = false;

self.addEventListener("message", (event) => {
  if (!engineLoaded) {
    pendingMessages.push(event.data);
    event.stopImmediatePropagation();
  }
});

(async () => {
  const errors = [];
  for (const base of engineBases) {
    try {
      postMessage("[loader] Downloading engine from " + new URL(base).hostname + "…");
      const response = await fetch(base + wasmFile, { mode: "cors", cache: "force-cache" });
      if (!response.ok) throw new Error("WASM HTTP " + response.status + " from " + base);
      const wasmBinary = await response.arrayBuffer();
      if (wasmBinary.byteLength < 1000000) {
        throw new Error("WASM response too small: " + wasmBinary.byteLength);
      }

      self.Module = {
        wasmBinary,
        locateFile: (file) => base + file
      };

      importScripts(base + engineFile);
      engineLoaded = true;
      postMessage("[loader] Stockfish script loaded; initializing engine…");

      // Replay messages (usually the initial "uci") only after Stockfish has
      // installed its own message handler. dispatchEvent does not send them
      // back to the page; it delivers them to this worker's message listeners.
      for (const data of pendingMessages.splice(0)) {
        self.dispatchEvent(new MessageEvent("message", { data }));
      }
      return;
    } catch (error) {
      errors.push(base + " — " + (error && error.message ? error.message : String(error)));
    }
  }
  postMessage("[loader-error] All Stockfish sources failed: " + errors.join(" | "));
})();
