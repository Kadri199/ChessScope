import { Chess } from "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm";

const $ = (id) => document.getElementById(id);
const glyph = {wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"};
const samplePGN = '[Event "Casual Game"]\n[Site "ChessScope"]\n[White "White"]\n[Black "Black"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 *';
let history = [], cursor = 0, flipped = false, worker = null, engineReady = false, searching = false, gameHeaders = {}, activeReview = null, ignoreNextBestMove = false, moveQuality = [], reviewEvals = null, reviewBestMoves = null, liveBestMove = '', autoAnalysisPending = false;

function setMessage(message,error=false){$("import-message").textContent=message;$("import-message").classList.toggle("error",error)}
function setLiquidProgress(buttonId,percent,active=true){
 const button=$(buttonId);if(!button)return;
 button.style.setProperty("--fill",Math.max(0,Math.min(100,percent))+"%");
 button.classList.toggle("liquid-progress",active);
}
function setGameReviewLiquid(percent,active=true){
 setLiquidProgress("load-pgn",percent,active);
 setLiquidProgress("review-btn",percent,active);
}
function positionAt(index){const g=new Chess();for(let i=0;i<index;i++)g.move(history[i]);return g}
function fenAt(index){return positionAt(index).fen()}
function renderBoard(){
 const g=positionAt(cursor), board=g.board(), root=$("board");root.innerHTML="";
 const files=flipped?["h","g","f","e","d","c","b","a"]:["a","b","c","d","e","f","g","h"];
 const ranks=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1], last=cursor?history[cursor-1]:null;
 for(const rank of ranks)for(const file of files){
  const square=document.createElement("div");square.className="square "+(((file.charCodeAt(0)-97)+(rank-1))%2===0?"dark":"light");
  const piece=board[8-rank][file.charCodeAt(0)-97], sq=file+rank;
  if(last&&(last.from===sq||last.to===sq))square.classList.add(last.from===sq?"last-from":"last-to");
  if(piece){const span=document.createElement("span");span.className="piece "+(piece.color==="w"?"white":"black");span.textContent=glyph[piece.color+piece.type];square.append(span)}
  if(last&&last.to===sq&&moveQuality[cursor-1]){const q=moveQuality[cursor-1],badge=document.createElement("span");badge.className="board-quality-icon "+q.key;badge.textContent=q.icon;badge.title=q.label;badge.setAttribute("aria-label",q.label);badge.style.cssText="position:absolute!important;top:2px!important;right:2px!important;left:auto!important;z-index:20!important;width:19px!important;height:19px!important;min-width:19px!important;min-height:19px!important;max-width:19px!important;max-height:19px!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;border-radius:50%!important;padding:0!important;margin:0!important;font:900 11px/1 Manrope,sans-serif!important;pointer-events:none!important;box-shadow:0 1px 3px #0009!important;border:1px solid #ffffffaa!important;background:"+(q.key==="brilliant"?"#18a9c7":q.key==="great"?"#24a66a":q.key==="best"?"#3987dc":q.key==="excellent"?"#36a86a":q.key==="good"?"#78a94b":q.key==="inaccuracy"?"#e0bd36":q.key==="mistake"?"#e18a32":"#dc4b55")+";color:"+(["brilliant","great","excellent","good","inaccuracy","mistake"].includes(q.key)?"#14202b":"#fff")+";";square.append(badge)}
  const coord=document.createElement("span");coord.className="coord";coord.textContent=(rank=== (flipped?1:8))?file:(file===(flipped?"h":"a")?rank:"");square.append(coord);root.append(square);
 }
 // After a reviewed mistake, show the engine's first alternative from the
 // position before the played move (not a suggestion from the current FEN).
 if(cursor>0&&reviewBestMoves?.[cursor-1]){
  const index=cursor-1,q=moveQuality[index],best=reviewBestMoves[index],played=history[index];
  const isError=q&&["inaccuracy","mistake","miss","blunder"].includes(q.key);
  const bestUci=typeof best==="string"?best:"";
  const playedUci=played.from+played.to+(played.promotion||"");
  if(isError&&bestUci.length>=4&&bestUci.slice(0,4)!==playedUci.slice(0,4)){
   const squarePoint=uciSquare=>{
    const file=uciSquare[0],rank=Number(uciSquare[1]),col=files.indexOf(file),row=ranks.indexOf(rank);
    return col<0||row<0?null:{x:(col+.5)*100,y:(row+.5)*100};
   };
   const from=squarePoint(bestUci.slice(0,2)),to=squarePoint(bestUci.slice(2,4));
   if(from&&to){
    const arrow=document.createElementNS("http://www.w3.org/2000/svg","svg");
    arrow.setAttribute("viewBox","0 0 800 800");arrow.setAttribute("class","best-move-arrow");arrow.setAttribute("aria-label","Engine best alternative: "+bestUci.slice(0,4));
    // Knight alternatives follow a curved L-shaped route; other pieces keep a straight arrow.
    const sourcePiece=positionAt(index).get(bestUci.slice(0,2));
    let arrowPath;
    if(sourcePiece?.type==="n"){
     const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy)||1;
     const bend=95,controlX=(from.x+to.x)/2-(dy/length)*bend,controlY=(from.y+to.y)/2+(dx/length)*bend;
     arrowPath='M '+from.x+' '+from.y+' Q '+controlX+' '+controlY+' '+to.x+' '+to.y;
    }else arrowPath='M '+from.x+' '+from.y+' L '+to.x+' '+to.y;
    arrow.innerHTML='<defs><marker id="best-arrow-head" markerWidth="30" markerHeight="30" refX="23" refY="15" orient="auto" markerUnits="userSpaceOnUse"><path d="M2 2 L27 15 L2 28 L8 15 Z" fill="#ffd43b"/></marker></defs><path d="'+arrowPath+'" fill="none" stroke="#ffd43b" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#best-arrow-head)"/>';
    root.append(arrow);
   }
  }
 }
 $("move-counter").textContent=cursor===0?"Start position":"Move "+Math.ceil(cursor/2)+" · "+(cursor%2?"White":"Black")+" played";
 $("first-move").disabled=cursor===0;$("prev-move").disabled=cursor===0;$("next-move").disabled=cursor===history.length;$("last-move").disabled=cursor===history.length;
 $("move-count-label").textContent=history.length+" plies";$("board-white").textContent=gameHeaders.White||"White";$("board-black").textContent=gameHeaders.Black||"Black";renderMoves();updateReviewPositionUI();
}
function renderMoves(){
 const list=$("move-list");list.innerHTML="";
 if(!history.length){list.innerHTML='<div class="empty-moves">No moves in this game.</div>';return}
 for(let i=0;i<history.length;i+=2){
  const row=document.createElement("div");row.className="move-row";
  const no=document.createElement("span");no.className="move-no";no.textContent=(i/2+1)+".";
  const white=document.createElement("span");white.className="move-cell"+(cursor===i+1?" active":"");white.textContent=history[i].san;white.title="Jump to this move";white.addEventListener("click",()=>goTo(i+1));
  const addQuality=(cell,moveIndex)=>{const q=moveQuality[moveIndex];if(q){cell.classList.add("classified",q.key);cell.title=history[moveIndex].san+" · "+q.label;const tag=document.createElement("small");tag.className="move-tag";tag.textContent=q.icon;tag.setAttribute("aria-label",q.label);cell.append(tag)}};
  addQuality(white,i);
  const black=document.createElement("span");black.className="move-cell"+(cursor===i+2?" active":"");black.textContent=history[i+1]?.san||"";black.title="Jump to this move";if(history[i+1]){black.addEventListener("click",()=>goTo(i+2));addQuality(black,i+1)}
  row.append(no,white,black);list.append(row);
 }
}
function resetEnginePanel(){
 $("eval-number").textContent="—";$("eval-caption").textContent="Run the engine to evaluate this position";$("eval-text").textContent="—";$("eval-black").style.height="50%";
 $("pv-line").textContent="Start an analysis to see the engine's best line.";$("depth-label").textContent="Depth —";$("nodes-label").textContent="Waiting";$("engine-progress-bar").style.width="0";$("engine-live").textContent="READY";updateReviewPositionUI();
}
function goTo(n){cursor=Math.max(0,Math.min(history.length,n));stopSearch();liveBestMove="";resetEnginePanel();renderBoard();autoAnalysePosition()}
function loadPgn(pgn, autoAnalyse=false){
 try{
  const next=new Chess();next.loadPgn(pgn,{strict:false});history=next.history({verbose:true});moveQuality=[];reviewEvals=null;reviewBestMoves=null;gameHeaders=next.getHeaders();cursor=history.length;
  $("white-name").textContent=gameHeaders.White||"White";$("black-name").textContent=gameHeaders.Black||"Black";$("game-title").textContent=gameHeaders.Event||"Imported game";
  $("game-event").textContent=[gameHeaders.Site,gameHeaders.Date].filter(Boolean).join(" · ")||"PGN game";$("game-result").textContent=gameHeaders.Result||"*";
  $("pgn-input").value=pgn;setMessage("Loaded successfully · "+history.length+" half-moves.");renderBoard();stopSearch();resetEnginePanel();$("review-status").textContent="Game loaded. Run a full-game review to calculate accuracy and the domination graph.";$("review-progress").style.width="0%";$("review-btn").textContent="✦ Review full game";$("white-accuracy").textContent="—";$("black-accuracy").textContent="—";$("white-estimated-rating").textContent="—";$("black-estimated-rating").textContent="—";$("move-quality-table").innerHTML='<div class="quality-table-empty">Complete a game review to see move counts.</div>';$("white-move-quality").textContent="Not analysed yet";$("black-move-quality").textContent="Not analysed yet";$("game-chart").innerHTML='<div class="chart-placeholder">Your game graph will appear here after review.</div>';
  if(autoAnalyse && history.length) startGameReview(); else autoAnalysePosition();
 }catch(err){setMessage("Could not read this PGN: "+err.message,true)}
}
$("load-pgn").addEventListener("click",()=>loadPgn($("pgn-input").value.trim(),true));
$("pgn-file").addEventListener("change",async e=>{const f=e.target.files?.[0];if(f)loadPgn(await f.text(),true)});
$("file-drop").addEventListener("dragover",e=>{e.preventDefault();$("file-drop").style.borderColor="#26c6b8"});
$("file-drop").addEventListener("drop",async e=>{e.preventDefault();const f=e.dataTransfer.files?.[0];if(f)loadPgn(await f.text(),true)});
$("first-move").addEventListener("click",()=>goTo(0));$("prev-move").addEventListener("click",()=>goTo(cursor-1));$("next-move").addEventListener("click",()=>goTo(cursor+1));$("last-move").addEventListener("click",()=>goTo(history.length));
$("flip-board").addEventListener("click",()=>{flipped=!flipped;renderBoard()});

function engineFailure(message){
 if(worker){try{worker.terminate()}catch(err){} worker=null}
 engineReady=false;searching=false;
 $("engine-status").textContent="Engine unavailable";
 $("engine-live").textContent="OFFLINE";
 if(activeReview){
  activeReview.cancelled=true;
  activeReview=null;
  searching=false;
  $("review-btn").disabled=false;
  $("review-btn").textContent="Try review again";
  $("review-status").textContent=message;
 }
 $("analyse-btn").disabled=false;
 $("analyse-btn").textContent="Analyse position";
 $("load-pgn").disabled=false;$("load-pgn").textContent="Load & Analyse";
 setGameReviewLiquid(0,false);
 setMessage(message,true);
}
function ensureEngine(){
 if(worker)return;
 $("engine-status").textContent="Loading Stockfish 19…";
 try{
  const wasmUrl=new URL("./stockfish-19-lite-single.wasm",import.meta.url).href;
  const workerUrl=new URL("./engine-worker.js?build=14",import.meta.url);
  // Use same-origin assets so the browser does not depend on an external CDN.
  workerUrl.hash=encodeURIComponent(wasmUrl);
  worker=new Worker(workerUrl);
 }catch(err){
  engineFailure("Could not create the Stockfish worker: "+err.message);
  return;
 }
 const startupTimeout=window.setTimeout(()=>{
  if(!engineReady)engineFailure("Stockfish did not become ready. Check your connection, then refresh the page and try again.");
 },30000);
 worker.onmessage=e=>{
  const line=typeof e.data==="string"?e.data:"";
  if(line.startsWith("[loader-error]")){engineFailure("Stockfish loader: "+line.replace("[loader-error]","").trim());return}
  if(line.startsWith("[loader]")){$("engine-status").textContent=line.replace("[loader]","").trim();return}
  if(line==="uciok"){worker.postMessage("isready");return}
  if(line==="readyok"){engineReady=true;window.clearTimeout(startupTimeout);$("engine-status").textContent="Stockfish 19 ready";$("engine-live").textContent="ONLINE";return}
  if(line.startsWith("info ")){
   const d=line.match(/\bdepth (\d+)/),score=line.match(/score (cp|mate) (-?\d+)/),pv=line.match(/\bpv (.+)$/),nodes=line.match(/\bnodes (\d+)/);
   if(d){
    $("depth-label").textContent="Depth "+d[1];$("engine-progress-bar").style.width=Math.min(100,Number(d[1])/30*100)+"%";
    if(activeReview&&!activeReview.cancelled){
     const overall=((activeReview.index+Math.min(1,Number(d[1])/activeReview.depth))/(history.length+1))*100;
     setGameReviewLiquid(overall,true);
    }
   }
   if(score){
    if(activeReview && !activeReview.cancelled){
     const raw=Number(score[2]), turn=fenAt(activeReview.index).split(" ")[1];
     const cp=(score[1]==="mate"?(raw>0?10000:-10000):raw)*(turn==="w"?1:-1);
     const pvIndex=Number(line.match(/\bmultipv (\d+)/)?.[1]||1),depth=Number(d?.[1]||0);
     const previous=activeReview.pvScores[pvIndex];
     if(!previous||depth>=previous.depth)activeReview.pvScores[pvIndex]={depth,score:cp};
     if(pvIndex===1)activeReview.latest=cp;
    } else displayEval(score[1],Number(score[2]));
   }
   if(pv){$("pv-line").textContent=formatPv(pv[1].split(" "));if(!activeReview&&autoAnalysisPending){liveBestMove=pv[1].split(/\s+/)[0]||"";renderBoard()}}
   if(nodes)$("nodes-label").textContent=Number(nodes[1]).toLocaleString()+" nodes";
  }
  if(line.startsWith("bestmove")){
   if(ignoreNextBestMove){ignoreNextBestMove=false;return}
   searching=false;
   if(activeReview && !activeReview.cancelled){activeReview.bestMoves[activeReview.index]=line.split(/\s+/)[1]||"";completeReviewPosition(activeReview);return}
   if(autoAnalysisPending){liveBestMove=line.split(/\s+/)[1]||liveBestMove;autoAnalysisPending=false;renderBoard()}
   $("analyse-btn").disabled=false;$("analyse-btn").innerHTML="<span>✦</span> Analyse again";$("engine-live").textContent="COMPLETE";
  }
 };
 worker.onerror=e=>{window.clearTimeout(startupTimeout);engineFailure("Stockfish failed to load. Check your internet connection and refresh the page. "+(e.message||""))};
 worker.postMessage("uci");
}
function stopSearch(){
 const wasReview=!!activeReview;
 if(activeReview){activeReview.cancelled=true;activeReview=null}
 if(worker&&searching){ignoreNextBestMove=true;worker.postMessage("stop");searching=false}
 if(wasReview)$("review-status").textContent="Review stopped.";
 $("review-btn").disabled=false;
}
function displayEval(type,value){
 const whiteValue=fenAt(cursor).split(" ")[1]==="w"?value:-value;
 const cp=type==="mate"?(whiteValue>0?10000:-10000):whiteValue;
 const score=type==="mate"?(whiteValue>0?"#"+Math.abs(whiteValue):"-#"+Math.abs(whiteValue)):(cp/100).toFixed(2).replace(/^(-?)0\./,"$1.");
 $("eval-number").textContent=score;$("eval-caption").textContent=type==="mate"?"Forced mate detected":(cp>0?"White is better":cp<0?"Black is better":"The position is equal");$("eval-text").textContent=score;
 const whiteShare=100/(1+Math.exp(-cp/260));$("eval-black").style.height=(100-whiteShare)+"%";
}
function updateReviewPositionUI(){
 if(!reviewEvals||!reviewEvals.length)return;
 const cp=reviewEvals[Math.max(0,Math.min(cursor,reviewEvals.length-1))];
 const score=(cp/100).toFixed(2).replace(/^(-?)0\./,"$1.");
 $("eval-number").textContent=score;$("eval-text").textContent=score;
 $("eval-caption").textContent=cp>5?"White is better":cp< -5?"Black is better":"The position is equal";
 const whiteShare=100/(1+Math.exp(-cp/260));$("eval-black").style.height=(100-whiteShare)+"%";
 const marker=$("chart-cursor");
 if(marker){const left=42,right=16,w=760,pw=w-left-right;const x=left+(reviewEvals.length<2?0:cursor/(reviewEvals.length-1)*pw);marker.setAttribute("x1",x);marker.setAttribute("x2",x);}
}
function formatPv(moves){
 const g=positionAt(cursor),out=[];
 for(const uci of moves.slice(0,12)){try{const m=g.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(!m)break;out.push(m.san)}catch{break}}
 return out.length?out.join("  "):"Variation unavailable";
}

function startGameReview(){
 if(!history.length){$("review-status").textContent="Import a game with moves first.";return}
 $("review-status").textContent="Starting Stockfish…";
 $("review-btn").disabled=true;
 $("review-btn").textContent="Starting review…";
 ensureEngine();
 if(!worker){$("review-btn").disabled=false;$("review-btn").textContent="Try review again";return}
 stopSearch();
 const reviewDepth=history.length>100?9:10;
 const review={positions:[],bestMoves:[],positionAlternatives:[],pvScores:{},index:0,latest:null,cancelled:false,depth:reviewDepth};
 activeReview=review;searching=true;
 setGameReviewLiquid(0,true);
 $("load-pgn").disabled=true;$("load-pgn").textContent="Analysing game…";
 $("review-btn").disabled=true;$("review-btn").textContent="Reviewing game…";
 $("review-status").textContent="Preparing full-game review…";$("review-progress").style.width="0%";
 $("white-accuracy").textContent="—";$("black-accuracy").textContent="—";
 $("white-move-quality").textContent="Waiting for analysis";$("black-move-quality").textContent="Waiting for analysis";
 $("game-chart").innerHTML='<div class="chart-placeholder">Stockfish is analysing each position…</div>';
 const waitStarted=Date.now();
 const begin=()=>{if(activeReview!==review||review.cancelled)return;if(!engineReady){if(Date.now()-waitStarted>30000){engineFailure("Stockfish is taking too long to start. Check your connection and refresh the page.");return}window.setTimeout(begin,120);return}worker.postMessage("setoption name MultiPV value 2");worker.postMessage("ucinewgame");runReviewPosition(review)};
 begin();
}
function runReviewPosition(review){
 if(activeReview!==review||review.cancelled)return;
 if(review.index>history.length){finishGameReview(review);return}
 review.latest=null;review.pvScores={};
 $("review-status").textContent="Analysing position "+(review.index+1)+" of "+(history.length+1)+" · depth "+review.depth+" · MultiPV 2";
 worker.postMessage("position fen "+fenAt(review.index));worker.postMessage("go depth "+review.depth);
}
function completeReviewPosition(review){
 if(activeReview!==review||review.cancelled)return;
 review.positions.push(review.latest??0);review.positionAlternatives.push({best:review.pvScores[1]?.score??review.latest??0,second:review.pvScores[2]?.score??review.pvScores[1]?.score??review.latest??0});review.index++;
 $("review-progress").style.width=(review.index/(history.length+1)*100)+"%";
 setGameReviewLiquid(review.index/(history.length+1)*100,true);
 runReviewPosition(review);
}
async function findBookMoves(){
 const bookMoves=new Set(),results=[];
 const maxBookPlies=Math.min(history.length,40);
 // Check Lichess community games and master games; one failed source
 // must not cancel the remaining opening-book checks.
 for(let start=0;start<maxBookPlies;start+=3){
  const batch=[];
  for(let i=start;i<Math.min(start+3,maxBookPlies);i++){
   batch.push((async()=>{
    const uci=history[i].from+history[i].to+(history[i].promotion||"");
    let checked=false;
    for(const database of ["lichess","masters"]){
     try{
      const url="https://explorer.lichess.ovh/"+database+"?variant=standard&fen="+encodeURIComponent(fenAt(i))+"&moves=12";
      const response=await fetch(url,{headers:{Accept:"application/json"}});
      if(!response.ok)continue;
      checked=true;
      const data=await response.json();
      if(Array.isArray(data.moves)&&data.moves.some(move=>move.uci===uci))return {index:i,found:true,checked:true};
     }catch(err){}
    }
    return {index:i,found:false,checked};
   })());
  }
  results.push(...await Promise.all(batch));
 }
 results.sort((a,b)=>a.index-b.index);
 for(const result of results){
  if(!result.found)break;
  bookMoves.add(result.index);
 }
 return {moves:bookMoves,available:results.some(r=>r.checked)};
}
async function finishGameReview(review){
 if(activeReview!==review)return;
 activeReview=null;searching=false;
 const evals=review.positions;reviewEvals=evals;reviewBestMoves=review.bestMoves.slice();
 const classify=(loss,isTop,gap,isSacrifice,best,after)=>{
  if(best>=300&&after<100&&loss>=200)return {key:"miss",label:"Miss",icon:"✕"};
  if(isTop&&isSacrifice&&loss<=10&&gap>=350)return {key:"brilliant",label:"Brilliant",icon:"!!"};
  if(isTop&&loss<=10&&gap>=250)return {key:"great",label:"Great",icon:"★"};
  if(loss<=10)return {key:"best",label:"Best",icon:"✓"};
  if(loss<=25)return {key:"excellent",label:"Excellent",icon:"!"};
  if(loss<=50)return {key:"good",label:"Good",icon:"●"};
  if(loss<=100)return {key:"inaccuracy",label:"Inaccuracy",icon:"?!"};
  if(loss<=200)return {key:"mistake",label:"Mistake",icon:"?"};
  return {key:"blunder",label:"Blunder",icon:"??"};
 };
 moveQuality=[];
 const pieceValue={p:1,n:3,b:3,r:5,q:9};
 const lossesByMove=[];
 for(let i=0;i<history.length;i++){
  const move=history[i],mover=move.color,sign=mover==="w"?1:-1;
  const alternatives=review.positionAlternatives[i]||{best:evals[i],second:evals[i]};
  const best=alternatives.best*sign,second=alternatives.second*sign,after=evals[i+1]*sign;
  const loss=Math.max(0,Math.min(1200,best-after)),gap=Math.max(0,best-second);
  const played=move.from+move.to+(move.promotion||"");
  const isTop=(review.bestMoves[i]||"").slice(0,5)===played;
  let isSacrifice=false;
  if(isTop&&pieceValue[move.piece]>=3){
   const afterPosition=positionAt(i+1);
   isSacrifice=afterPosition.moves({verbose:true}).some(reply=>reply.to===move.to&&reply.captured&&pieceValue[reply.captured]>=3);
  }
  moveQuality[i]=classify(loss,isTop,gap,isSacrifice,best,after);
  lossesByMove[i]=loss;
 }
 $("review-status").textContent="Engine review complete. Checking opening-book moves…";
 let bookMoves=new Set(),bookDatabaseAvailable=false;
 try{const bookResult=await findBookMoves();bookMoves=bookResult.moves;bookDatabaseAvailable=bookResult.available}catch(err){}
 if(activeReview&&activeReview!==review)return;
 for(const i of bookMoves)moveQuality[i]={key:"book",label:"Book",icon:"📖"};
 const stats={w:{},b:{}},whiteLoss=[],blackLoss=[];
 for(let i=0;i<history.length;i++){
  const mover=history[i].color,q=moveQuality[i];
  stats[mover][q.label]=(stats[mover][q.label]||0)+1;
  if(q.key!=="book")(mover==="w"?whiteLoss:blackLoss).push(lossesByMove[i]);
 }
 const accuracy=losses=>losses.length?Math.round(losses.reduce((sum,loss)=>sum+100*Math.exp(-loss/180),0)/losses.length):100;
 $("white-accuracy").textContent=accuracy(whiteLoss)+"%";$("black-accuracy").textContent=accuracy(blackLoss)+"%";
 $("white-move-quality").textContent=whiteLoss.length+" moves analysed";
 $("black-move-quality").textContent=blackLoss.length+" moves analysed";
 const order=["Brilliant","Great","Best","Excellent","Good","Book","Inaccuracy","Mistake","Miss","Blunder"];
 const icons={"Brilliant":"!!","Great":"★","Best":"✓","Excellent":"!","Good":"●","Book":"📖","Inaccuracy":"?!","Mistake":"?","Miss":"✕","Blunder":"??"};
 const rowClass={"Brilliant":"brilliant","Great":"great","Best":"best","Excellent":"excellent","Good":"good","Book":"book","Inaccuracy":"inaccuracy","Mistake":"mistake","Miss":"miss","Blunder":"blunder"};
 $("move-quality-table").innerHTML=order.map(label=>'<div class="quality-table-row '+rowClass[label]+'"><span class="quality-name">'+label+'</span><strong>'+(stats.w[label]||0)+'</strong><span class="quality-symbol">'+icons[label]+'</span><strong>'+(stats.b[label]||0)+'</strong></div>').join("");
 const estimateRating=acc=>{
  const anchors=[[40,600],[50,800],[60,1000],[70,1200],[80,1500],[90,1900],[95,2200],[98,2500],[100,2700]];
  for(let i=1;i<anchors.length;i++){if(acc<=anchors[i][0]){const [a,ra]=anchors[i-1],[b,rb]=anchors[i];return Math.round((ra+(acc-a)/(b-a)*(rb-ra))/50)*50}}
  return 2700;
 };
 const whiteAcc=accuracy(whiteLoss),blackAcc=accuracy(blackLoss);
 $("white-estimated-rating").textContent="~"+estimateRating(whiteAcc);
 $("black-estimated-rating").textContent="~"+estimateRating(blackAcc);
 renderBoard();
 $("review-status").textContent="Review complete · "+evals.length+" positions analysed at depth "+review.depth+" with MultiPV 2 · "+(bookDatabaseAvailable?(bookMoves.size+" opening-book moves found (Lichess database)."):"Opening-book lookup unavailable; check your internet connection.");
 $("review-btn").disabled=false;$("review-btn").textContent="Review game again";
 $("load-pgn").disabled=false;$("load-pgn").innerHTML='Load &amp; Analyse <span>→</span>';
 setGameReviewLiquid(100,true);
 window.setTimeout(()=>setGameReviewLiquid(0,false),900);
 drawDominationChart(evals);updateReviewPositionUI();
}
function drawDominationChart(evals){
 const host=$("game-chart"),w=760,h=250,left=42,right=16,top=14,bottom=32,pw=w-left-right,ph=h-top-bottom,mid=top+ph/2,scale=ph/2/800;
 const x=i=>left+(evals.length<2?0:i/(evals.length-1)*pw),y=v=>mid-Math.max(-800,Math.min(800,v))*scale;
 const white=[],black=[];
 evals.forEach((v,i)=>{white.push(x(i)+","+y(Math.max(0,v)));black.push(x(i)+","+y(Math.min(0,v)))});
 const ticks=[800,400,0,-400,-800];
 const grid=ticks.map(v=>{const yy=y(v);return '<line x1="'+left+'" y1="'+yy+'" x2="'+(w-right)+'" y2="'+yy+'" class="chart-grid"/><text x="'+(left-8)+'" y="'+(yy+4)+'" text-anchor="end" class="chart-axis">'+(v>0?"+":"")+(v/100).toFixed(0)+'</text>'}).join("");
 const step=Math.max(1,Math.ceil((evals.length-1)/8));let xticks="";
 for(let i=0;i<evals.length;i+=step){const label=i===0?"Start":"Move "+Math.ceil(i/2);xticks+='<text x="'+x(i)+'" y="'+(h-9)+'" text-anchor="middle" class="chart-axis">'+label+'</text>'}
 const wp=white.join(" "),bp=black.join(" "),lastX=x(evals.length-1);
 const wa="M "+left+","+mid+" L "+white.join(" L ")+" L "+lastX+","+mid+" Z";
 const ba="M "+left+","+mid+" L "+black.join(" L ")+" L "+lastX+","+mid+" Z";
 host.innerHTML='<svg id="domination-svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="White and Black evaluation advantage across the game"><rect x="'+left+'" y="'+top+'" width="'+pw+'" height="'+ph+'" rx="7" class="chart-bg"/>'+grid+'<path d="'+wa+'" class="white-area"/><path d="'+ba+'" class="black-area"/><polyline points="'+wp+'" class="white-line-outline"/><polyline points="'+wp+'" class="white-line"/><polyline points="'+bp+'" class="black-line"/><line id="chart-cursor" x1="'+x(cursor)+'" y1="'+top+'" x2="'+x(cursor)+'" y2="'+(top+ph)+'" stroke="#ffffff" stroke-width="2" stroke-dasharray="4 3" pointer-events="none"/>'+xticks+'</svg>';
 const svg=$("domination-svg");svg.addEventListener("click",event=>{const rect=svg.getBoundingClientRect(),plotX=(event.clientX-rect.left)/rect.width*w-left;const index=Math.round(Math.max(0,Math.min(1,plotX/pw))*(evals.length-1));goTo(index)});
}

function autoAnalysePosition(){
 if(!history.length||activeReview)return;
 if(reviewBestMoves?.[cursor]){liveBestMove="";return;}
 ensureEngine();if(!worker)return;
 autoAnalysisPending=true;searching=true;
 $("engine-live").textContent="ANALYSING";$("depth-label").textContent="Depth 0";$("nodes-label").textContent="Starting";
 const positionFen=fenAt(cursor);
 const begin=()=>{if(!autoAnalysisPending||positionFen!==fenAt(cursor))return;
  if(!engineReady){window.setTimeout(begin,100);return}
  worker.postMessage("setoption name MultiPV value 1");
  worker.postMessage("position fen "+positionFen);
  worker.postMessage("go depth 14");
 };begin();
}
function analyse(){
 ensureEngine();if(!worker)return;stopSearch();autoAnalysisPending=true;searching=true;
 $("analyse-btn").disabled=true;$("analyse-btn").textContent="Analysing…";$("engine-live").textContent="ANALYSING";$("pv-line").textContent="Searching for the strongest continuation…";$("depth-label").textContent="Depth 0";$("nodes-label").textContent="Starting";
 const begin=()=>{if(!engineReady){window.setTimeout(begin,100);return}worker.postMessage("setoption name MultiPV value 1");worker.postMessage("ucinewgame");worker.postMessage("position fen "+fenAt(cursor));worker.postMessage("go depth 22")};begin();
}
$("analyse-btn").addEventListener("click",analyse);
$("review-btn").addEventListener("click",startGameReview);
$("pgn-input").value=samplePGN;loadPgn(samplePGN);
