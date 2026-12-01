// Stockfish 19 Lite single-threaded worker loader.
// The WASM file is fetched explicitly, then UCI commands are released only
// after Emscripten confirms that the WASM runtime has actually initialized.
const assets = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/",
  "https://unpkg.com/stockfish@19.0.1/bin/"
];
const jsName = "stockfish-19-lite-single.js";
const wasmName = "stockfish-19-lite-single.wasm";
const pending = [];
let runtimeReady = false;

self.addEventListener("message", (event) => {
  if (!runtimeReady) {
    pending.push(event.data);
    event.stopImmediatePropagation();
  }
});

function releaseCommands() {
  if (runtimeReady) return;
  runtimeReady = true;
  postMessage("[loader] WASM runtime initialized; starting UCI handshake…");
  for (const data of pending.splice(0)) {
    self.dispatchEvent(new MessageEvent("message", { data }));
  }
}

(async () => {
  const failures = [];
  for (const base of assets) {
    try {
      postMessage("[loader] Downloading Stockfish WASM from " + new URL(base).hostname + "…");
      const response = await fetch(base + wasmName, { mode: "cors", cache: "force-cache" });
      if (!response.ok) throw new Error("WASM HTTP " + response.status);
      const wasmBinary = await response.arrayBuffer();
      if (wasmBinary.byteLength < 1000000) throw new Error("Invalid WASM size: " + wasmBinary.byteLength);

      self.Module = {
        wasmBinary,
        locateFile: (file) => base + (file.endsWith(".wasm") ? wasmName : file),
        onRuntimeInitialized: releaseCommands,
        onAbort: (reason) => postMessage("[loader-error] Stockfish WASM aborted: " + reason)
      };

      postMessage("[loader] WASM downloaded (" + Math.round(wasmBinary.byteLength / 1024) + " KB); importing engine…");
      importScripts(base + jsName);
      postMessage("[loader] Engine script loaded; waiting for WASM runtime…");
      // Do not release queued UCI commands here. importScripts() returns
      // before asynchronous WebAssembly compilation/initialization completes.
      return;
    } catch (error) {
      failures.push(new URL(base).hostname + ": " + (error && error.message ? error.message : String(error)));
    }
  }
  postMessage("[loader-error] Could not load Stockfish assets. " + failures.join(" | "));
})();
