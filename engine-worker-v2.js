// Stockfish 19 Lite single-threaded loader.
// Fetch the matching WASM explicitly so it cannot resolve relative to this wrapper.
const engineFile = 'stockfish-19-lite-single.js';
const wasmFile = 'stockfish-19-lite-single.wasm';
const engineBases = [
  'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/',
  'https://unpkg.com/stockfish@19.0.1/bin/',
  'https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/'
];
(async () => {
  let lastError;
  for (const base of engineBases) {
    try {
      postMessage('[loader] Downloading Stockfish engine files…');
      const response = await fetch(base + wasmFile, { mode: 'cors', cache: 'force-cache' });
      if (!response.ok) throw new Error('WASM download returned HTTP ' + response.status);
      const wasmBinary = await response.arrayBuffer();
      if (wasmBinary.byteLength < 1000000) throw new Error('WASM file is unexpectedly small (' + wasmBinary.byteLength + ' bytes)');
      self.Module = { wasmBinary, locateFile: (file) => base + file };
      importScripts(base + engineFile);
      postMessage('[loader] Engine script loaded; waiting for UCI handshake…');
      return;
    } catch (error) { lastError = error; }
  }
  throw lastError || new Error('No Stockfish source could be loaded');
})().catch(error => postMessage('[loader-error] ' + (error && error.message ? error.message : String(error))));
