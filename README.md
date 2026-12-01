# ChessScope

**Professional chess game review and analysis, powered by Stockfish 19.**

ChessScope is a free, browser-based chess analysis workspace. The first milestone provides PGN import, interactive move review, and local Stockfish analysis.

## Technology
- Static website hosted on GitHub Pages
- [chess.js](https://github.com/jhlywa/chess.js) for legal chess rules and PGN parsing (BSD-2-Clause)
- [Stockfish.js 19](https://github.com/nmrugg/stockfish.js) WebAssembly engine (GPL-3.0)
- No account or analysis server required

## Run locally
Serve this folder with a static HTTP server and open its local address. Do not open `index.html` directly as a file.

## License
ChessScope's original interface code is MIT-licensed. Stockfish.js is GPL-3.0; see `THIRD_PARTY_NOTICES.md` and the upstream source repository for license and source information.

## Roadmap
- [x] Project foundation
- [ ] PGN import and multi-game handling
- [ ] Interactive board and move navigation
- [ ] Stockfish 19 browser analysis
- [ ] Full-game review and conservative move classifications
- [ ] English / French / Arabic interface
- [ ] PWA and mobile packaging
- [ ] Optional compliant rewarded-ad access
