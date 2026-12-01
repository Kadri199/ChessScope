// Stockfish 19 lite, single-threaded WebAssembly worker.
// Single-threaded mode avoids the cross-origin isolation headers unavailable on GitHub Pages.
self.Module = {
  locateFile: (file) => "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/" + file
};
importScripts("https://cdn.jsdelivr.net/npm/stockfish@19.0.1/stockfish-19-lite-single.js");
