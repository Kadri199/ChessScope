// Load the matching Stockfish 19 single-threaded bundle from this site.
// app.js supplies the local WASM file URL in this worker URL's hash.
try {
  importScripts("./stockfish-19-lite-single.js");
} catch (error) {
  postMessage("[loader-error] Could not import local Stockfish 19: " +
    (error && error.message ? error.message : String(error)));
}
