import { Chess } from "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm";

const $ = (id) => document.getElementById(id);
const glyph = {wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"};
const samplePGN = '[Event "Casual Game"]\n[Site "ChessScope"]\n[White "White"]\n[Black "Black"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 *';
let history = [], cursor = 0, flipped = false, worker = null, engineReady = false, searching = false, gameHeaders = {};

function setMessage(message,error=false){$("import-message").textContent=message;$("import-message").classList.toggle("error",error)}
function positionAt(index){const g=new Chess();for(let i=0;i<index;i++)g.move(history[i]);return g}
function fenAt(index){return positionAt(index).fen()}
function renderBoard(){
 const g=positionAt(cursor), board=g.board(), root=$("board");root.innerHTML="";
 const files=flipped?["h","g","f","e","d","c","b","a"]:["a","b","c","d","e","f","g","h"];
 const ranks=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1], last=cursor?history[cursor-1]:null;
 for(const rank of ranks)for(const file of files){
  const square=document.createElement("div");square.className="square "+(((file.charCodeAt(0)-97)+(rank-1))%2===0?"light":"dark");
  const piece=board[8-rank][file.charCodeAt(0)-97], sq=file+rank;
  if(last&&(last.from===sq||last.to===sq))square.classList.add(last.from===sq?"last-from":"last-to");
  if(piece){const span=document.createElement("span");span.className="piece "+(piece.color==="w"?"white":"black");span.textContent=glyph[piece.color+piece.type];square.append(span)}
  const coord=document.createElement("span");coord.className="coord";coord.textContent=(rank=== (flipped?1:8))?file:(file===(flipped?"h":"a")?rank:"");square.append(coord);root.append(square);
 }
 $("move-counter").textContent=cursor===0?"Start position":"Move "+Math.ceil(cursor/2)+" · "+(cursor%2?"White":"Black")+" played";
 $("first-move").disabled=cursor===0;$("prev-move").disabled=cursor===0;$("next-move").disabled=cursor===history.length;$("last-move").disabled=cursor===history.length;
 $("move-count-label").textContent=history.length+" plies";$("board-white").textContent=gameHeaders.White||"White";$("board-black").textContent=gameHeaders.Black||"Black";renderMoves();
}
function renderMoves(){
 const list=$("move-list");list.innerHTML="";
 if(!history.length){list.innerHTML='<div class="empty-moves">No moves in this game.</div>';return}
 for(let i=0;i<history.length;i+=2){
  const row=document.createElement("div");row.className="move-row";
  const no=document.createElement("span");no.className="move-no";no.textContent=(i/2+1)+".";
  const white=document.createElement("span");white.className="move-cell"+(cursor===i+1?" active":"");white.textContent=history[i].san;white.title="Jump to this move";white.addEventListener("click",()=>goTo(i+1));
  const black=document.createElement("span");black.className="move-cell"+(cursor===i+2?" active":"");black.textContent=history[i+1]?.san||"";black.title="Jump to this move";if(history[i+1])black.addEventListener("click",()=>goTo(i+2));
  row.append(no,white,black);list.append(row);
 }
}
function resetEnginePanel(){
 $("eval-number").textContent="—";$("eval-caption").textContent="Run the engine to evaluate this position";$("eval-text").textContent="—";$("eval-black").style.height="50%";
 $("pv-line").textContent="Start an analysis to see the engine's best line.";$("depth-label").textContent="Depth —";$("nodes-label").textContent="Waiting";$("engine-progress-bar").style.width="0";$("engine-live").textContent="READY";
}
function goTo(n){cursor=Math.max(0,Math.min(history.length,n));renderBoard();stopSearch();resetEnginePanel()}
function loadPgn(pgn){
 try{
  const next=new Chess();next.loadPgn(pgn,{strict:false});history=next.history({verbose:true});gameHeaders=next.getHeaders();cursor=history.length;
  $("white-name").textContent=gameHeaders.White||"White";$("black-name").textContent=gameHeaders.Black||"Black";$("game-title").textContent=gameHeaders.Event||"Imported game";
  $("game-event").textContent=[gameHeaders.Site,gameHeaders.Date].filter(Boolean).join(" · ")||"PGN game";$("game-result").textContent=gameHeaders.Result||"*";
  $("pgn-input").value=pgn;setMessage("Loaded successfully · "+history.length+" half-moves.");renderBoard();stopSearch();resetEnginePanel();
 }catch(err){setMessage("Could not read this PGN: "+err.message,true)}
}
$("load-pgn").addEventListener("click",()=>loadPgn($("pgn-input").value.trim()));
$("pgn-file").addEventListener("change",async e=>{const f=e.target.files?.[0];if(f)loadPgn(await f.text())});
$("file-drop").addEventListener("dragover",e=>{e.preventDefault();$("file-drop").style.borderColor="#26c6b8"});
$("file-drop").addEventListener("drop",async e=>{e.preventDefault();const f=e.dataTransfer.files?.[0];if(f)loadPgn(await f.text())});
$("first-move").addEventListener("click",()=>goTo(0));$("prev-move").addEventListener("click",()=>goTo(cursor-1));$("next-move").addEventListener("click",()=>goTo(cursor+1));$("last-move").addEventListener("click",()=>goTo(history.length));
$("flip-board").addEventListener("click",()=>{flipped=!flipped;renderBoard()});

function ensureEngine(){
 if(worker)return;
 $("engine-status").textContent="Loading Stockfish 19…";
 worker=new Worker("./engine-worker.js");
 worker.onmessage=e=>{
  const line=typeof e.data==="string"?e.data:"";
  if(line==="uciok"){worker.postMessage("isready");return}
  if(line==="readyok"){engineReady=true;$("engine-status").textContent="Stockfish 19 ready";$("engine-live").textContent="ONLINE";return}
  if(line.startsWith("info ")){
   const d=line.match(/\bdepth (\d+)/),score=line.match(/score (cp|mate) (-?\d+)/),pv=line.match(/\bpv (.+)$/),nodes=line.match(/\bnodes (\d+)/);
   if(d){$("depth-label").textContent="Depth "+d[1];$("engine-progress-bar").style.width=Math.min(100,Number(d[1])/30*100)+"%"}
   if(score)displayEval(score[1],Number(score[2]));
   if(pv)$("pv-line").textContent=formatPv(pv[1].split(" "));
   if(nodes)$("nodes-label").textContent=Number(nodes[1]).toLocaleString()+" nodes";
  }
  if(line.startsWith("bestmove")){searching=false;$("analyse-btn").disabled=false;$("analyse-btn").innerHTML="<span>✦</span> Analyse again";$("engine-live").textContent="COMPLETE"}
 };
 worker.onerror=()=>{$("engine-status").textContent="Engine failed to load";setMessage("Stockfish could not start. Refresh and try again.",true);searching=false;$("analyse-btn").disabled=false};
 worker.postMessage("uci");
}
function stopSearch(){if(worker&&searching){worker.postMessage("stop");searching=false}}
function displayEval(type,value){
 const whiteValue=fenAt(cursor).split(" ")[1]==="w"?value:-value;
 const cp=type==="mate"?(whiteValue>0?10000:-10000):whiteValue;
 const score=type==="mate"?(whiteValue>0?"#"+Math.abs(whiteValue):"-#"+Math.abs(whiteValue)):(cp/100).toFixed(2).replace(/^(-?)0\\./,"$1.");
 $("eval-number").textContent=score;$("eval-caption").textContent=type==="mate"?"Forced mate detected":(cp>0?"White is better":cp<0?"Black is better":"The position is equal");$("eval-text").textContent=score;
 const whiteShare=100/(1+Math.exp(-cp/260));$("eval-black").style.height=(100-whiteShare)+"%";
}
function formatPv(moves){
 const g=positionAt(cursor),out=[];
 for(const uci of moves.slice(0,12)){try{const m=g.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(!m)break;out.push(m.san)}catch{break}}
 return out.length?out.join("  "):"Variation unavailable";
}
function analyse(){
 ensureEngine();if(!worker)return;stopSearch();searching=true;
 $("analyse-btn").disabled=true;$("analyse-btn").textContent="Analysing…";$("engine-live").textContent="ANALYSING";$("pv-line").textContent="Searching for the strongest continuation…";$("depth-label").textContent="Depth 0";$("nodes-label").textContent="Starting";
 const begin=()=>{if(!engineReady){window.setTimeout(begin,100);return}worker.postMessage("ucinewgame");worker.postMessage("position fen "+fenAt(cursor));worker.postMessage("go depth 22")};begin();
}
$("analyse-btn").addEventListener("click",analyse);
$("pgn-input").value=samplePGN;loadPgn(samplePGN);
