const $=id=>document.getElementById(id);const money=x=>new Intl.NumberFormat('cs-CZ',{style:'currency',currency:'CZK',maximumFractionDigits:2}).format(x||0);
const teams=['Anaheim Ducks','Boston Bruins','Buffalo Sabres','Calgary Flames','Carolina Hurricanes','Chicago Blackhawks','Colorado Avalanche','Columbus Blue Jackets','Dallas Stars','Detroit Red Wings','Edmonton Oilers','Florida Panthers','Los Angeles Kings','Minnesota Wild','Montreal Canadiens','Nashville Predators','New Jersey Devils','New York Islanders','New York Rangers','Ottawa Senators','Philadelphia Flyers','Pittsburgh Penguins','San Jose Sharks','Seattle Kraken','St. Louis Blues','Tampa Bay Lightning','Toronto Maple Leafs','Utah Mammoth','Vancouver Canucks','Vegas Golden Knights','Washington Capitals','Winnipeg Jets'];
const systems={green:{name:'Zelená TOP 6',color:'#32d583',odds:2.8,stakes:[21,63,189,567,1701],trigger:0},yellow:{name:'Žlutá TOP 7–16',color:'#f6c344',odds:2,stakes:[5,10,30,60,120,240,480,960,1920],trigger:1},red:{name:'Červená 17–27',color:'#ff6677',odds:3,stakes:[5,5,10,20,40,80,160,320,640,1280,2560],trigger:2},out:{name:'Mimo systém 28–32',color:'#93a9c2',odds:0,stakes:[0],trigger:99}};
const defaults={games:[],opening:{stake:0,ret:0},groups:{}};let db;try{db=JSON.parse(localStorage.getItem('nhlSystem')||JSON.stringify(defaults))}catch{db=structuredClone(defaults)};db.games??=[];db.opening??={stake:0,ret:0};db.groups??={};db.schemaVersion=57;
function save(){try{localStorage.setItem('nhlSystem',JSON.stringify(db))}catch{};$('saveState').textContent='uloženo v zařízení';render()}
function totals(){const stake=db.opening.stake+db.games.reduce((n,g)=>n+(g.sH||0)+(g.sA||0),0),ret=db.opening.ret+db.games.reduce((n,g)=>n+(g.rH||0)+(g.rA||0),0);return{stake,ret,p:ret-stake,roi:stake?(ret-stake)/stake*100:0}}
function render(){const t=totals();$('kStake').textContent=money(t.stake);$('kReturn').textContent=money(t.ret);$('kProfit').textContent=money(t.p);$('kProfit').className=t.p>=0?'good':'bad';$('kRoi').textContent=t.roi.toFixed(2)+' %';$('kRoi').className=t.roi>=0?'good':'bad';renderDashboardV54()}

function parseCSV(text){const rows=[];let row=[],cell='',quoted=false;const sep=(text.split(/\r?\n/,1)[0].match(/;/g)||[]).length>=(text.split(/\r?\n/,1)[0].match(/,/g)||[]).length?';':',';for(let i=0;i<text.length;i++){const c=text[i],n=text[i+1];if(c==='"'&&quoted&&n==='"'){cell+='"';i++}else if(c==='"'){quoted=!quoted}else if(c===sep&&!quoted){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&n==='\n')i++;row.push(cell);if(row.some(v=>v.trim()!==''))rows.push(row);row=[];cell=''}else cell+=c}row.push(cell);if(row.some(v=>v.trim()!==''))rows.push(row);return rows}
function nval(v){const text=String(v??'').trim();if(text.includes('+')){const match=text.match(/^\s*(\d+)\s*\+\s*(\d+)/);if(match)return Number(match[1])+Number(match[2]);return 0}return Number(text.replace(/\s/g,'').replace(',','.').replace(/[^0-9.\-]/g,''))||0}
function greenParts(raw){const match=String(raw??'').match(/^\s*(\d+)\s*\+\s*(\d+)/);return match?{win:Number(match[1]),draw:Number(match[2])}:null}
function greenSplitForState(team,loc){const state=locState(team,loc),parts=greenParts(state.raw);if(parts)return parts;const step=Math.max(1,Math.min(5,state.step||1));const win=systems.green.stakes[step-1];return {win,draw:win/3}}
function greenDisplay(team,loc){const state=locState(team,loc);if(db.groups[team]!=='green'||!state.active)return state.text;const p=greenSplitForState(team,loc);return state.text+' (výhra '+money(p.win)+' + remíza '+money(p.draw)+')'}

function detectTeamRows(rows){const out=[];for(let r=0;r<rows.length;r++){const joined=rows[r].join(' | ').toLowerCase();const team=teams.find(t=>joined.includes(t.toLowerCase()));if(team&&!out.some(x=>x.team===team))out.push({team,row:r})}return out}
function parseMark(v){v=(v||'').trim().toLowerCase();if(!v||!/^\d/.test(v))return null;let status=null;if(v.endsWith('rv'))status='rv';else if(v.endsWith('rp'))status='rp';else if(v.endsWith('v'))status='v';else if(v.endsWith('p'))status='p';else return {pending:true,raw:v};return {pending:false,status,raw:v}}
function importCSVRows(rows){let found=0;db.importedTeams={};db.importSchema=33;for(let r=0;r<rows.length;r++){const row=rows[r];if((row[2]||'').trim()!=='DOMA'||!(row[0]||'').trim())continue;const team=(row[0]||'').trim();if(!teams.includes(team))continue;const home=row.slice(3,87),away=(rows[r+1]||[]).slice(3,87),stakeRow=rows[r+2]||[],retRow=rows[r+3]||[],seriesRow=rows[r+4]||[];const val=x=>nval(x);let stake=val(stakeRow[86]),ret=val(retRow[86]);let lastHome=null,lastAway=null,lastOverall=null;for(let k=0;k<84;k++){const hm=parseMark(home[k]),am=parseMark(away[k]);if(hm){lastHome={round:k+1,...hm};if(!lastOverall||k+1>=lastOverall.round)lastOverall={loc:'DOMA',round:k+1,...hm}}if(am){lastAway={round:k+1,...am};if(!lastOverall||k+1>=lastOverall.round)lastOverall={loc:'VONKU',round:k+1,...am}}}let lastSeries=1;for(let k=0;k<84;k++)if(val(seriesRow[k+3]))lastSeries=val(seriesRow[k+3]);const hm=home.map(parseMark),am=away.map(parseMark),sr=seriesRow.slice(3,87).map(v=>nval(v));const latestPending=(arr)=>{for(let z=arr.length-1;z>=0;z--)if(arr[z])return arr[z].pending?{...arr[z],index:z}:null;return null};db.importedTeams[team]={stake,ret,profit:ret-stake,lastHome,lastAway,lastOverall,lastSeries,home:hm,away:am,series:sr,pendingHome:latestPending(hm),pendingAway:latestPending(am)};found++}if(found!==32)throw new Error(`Nalezeno ${found} týmů místo 32.`);db.opening={stake:44697,ret:42982.42};db.importedAt=new Date().toISOString();save();refreshSuggestedRound();return found}
function locState(t,loc){const d=db.importedTeams?.[t],g=db.groups[t]||'yellow',sy=systems[g];if(!d)return{text:'bez dat',next:0,active:false};const marks=(loc==='h'?d.home:d.away)||[],series=d.series||[],snap=(loc==='h'?d.pendingHome:d.pendingAway),post=d.postState?.[loc==='h'?'home':'away'];if(post)return post;if(snap){const raw=(snap.raw||'').trim();if(raw!=='0'){const step=series[snap.index]||d.lastSeries||1;return{text:`ROZEHRÁNO • série ${step} • vklad ${raw} Kč`,next:nval(raw),active:true,raw,step}}}let latest=null,latestIndex=-1;for(let i=marks.length-1;i>=0;i--){if(marks[i]){latest=marks[i];latestIndex=i;break}}if(latest?.pending){const raw=(latest.raw||'').trim();if(raw==='0')return{text:'BEZ SÁZKY • čeká na výsledek',next:0,active:false};const step=series[latestIndex]||d.lastSeries||1;return{text:`ROZEHRÁNO • série ${step} • vklad ${raw} Kč`,next:nval(raw),active:true,raw,step}}if(g==='out')return{text:'MIMO SYSTÉM',next:0,active:false};let recent=[];for(let i=marks.length-1;i>=0&&recent.length<2;i--){const m=marks[i];if(m&&!m.pending)recent.push(m.status)}const nonWin=x=>x&&x!=='v';if(g==='green')return{text:`PŘIPRAVENO • série 1 • vklad ${sy.stakes[0]} Kč`,next:sy.stakes[0],step:1,active:true};if(g==='yellow'){const go=nonWin(recent[0]);return go?{text:`START SÉRIE • série 1 • vklad ${sy.stakes[0]} Kč`,next:sy.stakes[0],step:1,active:true}:{text:'čeká na 1 ne-výhru',next:0,active:false}}const count=(nonWin(recent[0])?1:0)+(nonWin(recent[0])&&nonWin(recent[1])?1:0);return count>=2?{text:`START SÉRIE • série 3 • vklad ${sy.stakes[0]} Kč`,next:sy.stakes[0],step:3,active:true}:{text:`čeká • chybí ${2-count} ne-výhra`,next:0,active:false}}
function seriesText(t,loc){return locState(t,loc).text}

function importedProposal(team,loc){const st=locState(team,loc);return st.active?st.next:0}

function stateClass(x){if(/^POKRAČUJE|^ROZEHRÁNO/.test(x))return 'state-active';if(/^START/.test(x))return 'state-start';if(/čeká|ČEKÁ/.test(x))return 'state-wait';return ''}
function isActiveTeam(t){return /POKRAČUJE|ROZEHRÁNO|START/.test(seriesText(t,'h')+' '+seriesText(t,'a'))}
function teamRows(){if(!$('teamRows'))return;const q=($('search')?.value||'').toLowerCase(),only=$('activeOnly')?.checked;$('teamRows').innerHTML=teams.filter(t=>t.toLowerCase().includes(q)&&(!only||isActiveTeam(t))).sort((a,b)=>(isActiveTeam(b)?1:0)-(isActiveTeam(a)?1:0)).map(t=>{const g=db.groups[t]||'yellow',sy=systems[g],imp=db.importedTeams?.[t]||{},p=(imp.ret||0)-(imp.stake||0),roi=imp.stake?p/imp.stake*100:0,lastGame=[...db.games].reverse().find(x=>x.home===t||x.away===t),lastView=lastGame?{loc:lastGame.home===t?'DOMA':'VONKU',round:lastGame.round,raw:lastGame.home===t?(lastGame.sH?String(lastGame.sH):'0'):(lastGame.sA?String(lastGame.sA):'0')}:imp.lastOverall;return `<tr><td><b>${t}</b><br><span class="muted">poslední: ${lastView?.loc||'-'} ${lastView?.round||''}. kolo ${lastView?.raw||''}</span></td><td><select class="groupSel" data-team="${t}" style="border-color:${sy.color};color:${sy.color}"><option value="green" ${g==='green'?'selected':''}>Zelená TOP 6</option><option value="yellow" ${g==='yellow'?'selected':''}>Žlutá 7–16</option><option value="red" ${g==='red'?'selected':''}>Červená 17–27</option><option value="out" ${g==='out'?'selected':''}>Mimo systém 28–32</option></select></td><td><span class="stateBadge ${stateClass(seriesText(t,'h'))}">${seriesText(t,'h')}</span></td><td><span class="stateBadge ${stateClass(seriesText(t,'a'))}">${seriesText(t,'a')}</span></td><td>${money(imp.stake||0)}</td><td>${money(imp.ret||0)}</td><td class="${p>=0?'good':'bad'}">${money(p)}</td><td>${roi.toFixed(1)} %</td></tr>`}).join('');document.querySelectorAll('.groupSel').forEach(x=>x.addEventListener('change',()=>{db.groups[x.dataset.team]=x.value;save();teamRows()}))}
async function importCSV(){const f=$('seasonCsv')?.files?.[0];if(!f){$('importStatus').textContent='Nejdřív vyber CSV soubor.';return}try{const count=importCSVRows(parseCSV(await f.text()));$('importStatus').innerHTML=`<b class="good">Import hotový ✓</b> Načteno ${count} týmů. Zkontroluj kartu Týmy.`;fillTeamSelects();teamRows();proposalNow()}catch(e){$('importStatus').innerHTML=`<b class="bad">Import se nezdařil:</b> ${e.message}`}}

function tabs(){document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tabs button,section').forEach(x=>x.classList.remove('active'));b.classList.add('active');$(b.dataset.tab)?.classList.add('active')}))}
function snapshot(){db.opening={stake:44697,ret:42982.42};save();$('importStatus').innerHTML='<b class="good">Načteno ✓</b> Vklady 44 697 Kč • vyplaceno 42 982,42 Kč • výsledek −1 714,58 Kč • ROI −3,84 %.'}




function fillTeamSelects(){for(const id of ['home','away']){const el=$(id);if(!el)continue;const old=el.value;el.innerHTML=teams.map(t=>`<option value="${t}">${t}</option>`).join('');if(old&&teams.includes(old))el.value=old;}if($('away')&&!$('away').value&&$('away').options.length>1)$('away').selectedIndex=1;if($('home')&&$('away')&&$('home').value===$('away').value&&$('away').options.length>1)$('away').selectedIndex=1;}


function localISODate(){const d=new Date(),y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${day}`}
// V53: Suggest the next season round from imported HOME/AWAY results and manual games.
// A pending CSV mark still occupies its round; never modify stored match data.
function suggestedNextRound(){
  let last=0;
  for(const d of Object.values(db.importedTeams||{})){
    for(const loc of ['home','away']){
      const marks=Array.isArray(d[loc])?d[loc]:[];
      for(let i=0;i<Math.min(84,marks.length);i++)if(marks[i])last=Math.max(last,i+1);
    }
  }
  for(const g of db.games||[]){const r=Number(g.round);if(Number.isInteger(r)&&r>=1&&r<=84)last=Math.max(last,r)}
  return Math.min(84,last+1);
}
function refreshSuggestedRound(){
  const el=$('round');if(!el)return;
  // Only update untouched automatic values, never a manually entered round.
  if(el.dataset.manualRound==='true')return;
  el.value=String(suggestedNextRound());
}
function ensureEntryDefaults(){
  if($('date')&&!$('date').value)$('date').value=localISODate();
  if($('round')&&(!nval($('round').value)||nval($('round').value)<1))refreshSuggestedRound();
}


function currentStake(team,loc){const st=locState(team,loc);return st.active?st.next:0}
function createSnapshot(){return JSON.parse(JSON.stringify({opening:db.opening,importedTeams:db.importedTeams,groups:db.groups}))}
function restoreSnapshot(snap){db.opening=snap.opening;db.importedTeams=snap.importedTeams;db.groups=snap.groups}

  function numericStake(raw){
    const text=String(raw??'').trim().replace(/\s/g,'').replace(',','.');
    if(!/^(?:\d+)(?:\.\d+)?$/.test(text))return NaN;
    return Number(text);
  }
  // Series number counts the two zero-stake red rounds as rounds 1 and 2.
  function nextStakeAfter(team,loc,status,playedStake,beforeState=null){
  const group=db.groups[team]||'yellow',sys=systems[group];
  if(status==='v')return {active:false,next:0,step:0,text:'SÉRIE UKONČENA VÝHROU'};
  if(group==='out')return {active:false,next:0,step:0,text:'MIMO SYSTÉM'};
  if(playedStake>0){
    // Yellow and green series start at step 1: 5, 10, 30;
    // Red series starts at step 3: 5, 5, 10.
    const offset=group==='red'?3:1;
    const prior=Number.isInteger(beforeState?.step)&&beforeState.step>0?beforeState.step:0;
    const matched=sys.stakes.indexOf(group==='green'?playedStake-(playedStake/4):playedStake);
    const current=prior||(matched>=0?matched+offset:offset);
    const step=group==='green'&&status==='rp'?current:Math.min(current+1,sys.stakes.length+offset-1);
    const base=sys.stakes[Math.max(0,Math.min(sys.stakes.length-1,step-offset))];const next=group==='green'?base+base/3:base;
    return {active:true,next,step,text:`POKRAČUJE • série ${step} • další vklad ${money(next)}`};
  }
  return beforeState||locState(team,loc);
}
function addGame(){
 ensureEntryDefaults();if(!$('date').value)return alert('Vyplň datum zápasu.');
 const round=numericStake($('round').value);if(!Number.isInteger(round)||round<1||round>84)return alert('Kolo musí být 1 až 84.');
 const home=$('home').value,away=$('away').value;if(home===away)return alert('Tým nemůže hrát sám proti sobě.');
 const res=$('result').value,win=$('winner').value;
 const sides=[{team:home,loc:'home',key:'H',stakeId:'stakeH',oddsId:'oddsH',drawId:'drawStakeH',drawOddsId:'drawOddsH'},
 {team:away,loc:'away',key:'A',stakeId:'stakeA',oddsId:'oddsA',drawId:'drawStakeA',drawOddsId:'drawOddsA'}];
 for(const side of sides){
  side.before=locState(side.team,side.key==='H'?'h':'a');side.green=db.groups[side.team]==='green';
  const suggested=side.green&&side.before.active?greenSplitForState(side.team,side.key==='H'?'h':'a'):null;
  side.stake=$(side.stakeId).value.trim()===''?(suggested?suggested.win:currentStake(side.team,side.key==='H'?'h':'a')):numericStake($(side.stakeId).value);
  side.draw=side.green&&side.before.active?($(side.drawId).value.trim()===''?suggested.draw:numericStake($(side.drawId).value)):0;
  side.odds=nval($(side.oddsId).value);side.drawOdds=nval($(side.drawOddsId).value);
  if(![side.stake,side.draw].every(x=>Number.isFinite(x)&&x>=0&&x<=100000))return alert('Vklad musí být číslo od 0 do 100 000 Kč.');
  if(side.stake>0&&(!Number.isFinite(side.odds)||side.odds<1))return alert('Zadej skutečný kurz na výhru.');
  if(side.draw>0&&(!Number.isFinite(side.drawOdds)||side.drawOdds<1))return alert('U zelené skupiny zadej také skutečný kurz na remízu.');
  side.ret=(res===side.key?side.stake*side.odds:0)+(res==='D'?side.draw*side.drawOdds:0);
 }
 const [h,a]=sides,sH=h.stake+h.draw,sA=a.stake+a.draw,rH=h.ret,rA=a.ret;
 const totalStake=sH+sA,payout=rH+rA,profit=payout-totalStake,snapshot=createSnapshot();
 const g={id:Date.now(),date:$('date').value,round,home,away,res,win,odH:h.odds,odA:a.odds,sH,sA,rH,rA,
  winStakeH:h.stake,winStakeA:a.stake,drawStakeH:h.draw,drawStakeA:a.draw,drawOddsH:h.drawOdds,drawOddsA:a.drawOdds,note:$('note').value,snapshot};
 db.games.push(g);
 for(const side of sides){const d=db.importedTeams?.[side.team];if(!d)continue;
  const stake=side.stake+side.draw,status=res===side.key?'v':res==='D'?'rp':'p';
  d.stake=(d.stake||0)+stake;d.ret=(d.ret||0)+side.ret;d.profit=d.ret-d.stake;
  const arr=d[side.loc]||[],idx=Math.max(0,Math.min(83,round-1));
  arr[idx]={pending:false,status,raw:side.green&&side.draw>0?`${side.stake}+${side.draw}${status}`:`${stake}${status}`};d[side.loc]=arr;
  if(side.loc==='home')d.pendingHome=null;else d.pendingAway=null;
  d.postState=d.postState||{};
  if(stake>0)d.postState[side.loc]=nextStakeAfter(side.team,side.key==='H'?'h':'a',status,stake,side.before);
  else delete d.postState[side.loc];
 }
 save();refreshSuggestedRound();teamRows();historyRows();proposalNow();$('note').value='';
 for(const id of ['stakeH','stakeA','drawStakeH','drawStakeA'])$(id).value='';
 alert(`Zápas uložen. Vklad ${money(totalStake)} • výplata ${money(payout)} • zisk/ztráta ${money(profit)}.`)
}

function undoGame(id){const i=db.games.findIndex(g=>g.id===id);if(i<0)return;const g=db.games[i];if(i!==db.games.length-1)return alert('Kvůli bezpečnosti lze vrátit jen poslední zapsaný zápas.');if(!g.snapshot)return alert('Tento starší zápis nemá zálohu pro vrácení.');if(!confirm(`Vrátit zápas ${g.home} – ${g.away}? Obnoví se stav před jeho uložením.`))return;restoreSnapshot(g.snapshot);db.games.splice(i,1);save();refreshSuggestedRound();teamRows();historyRows();proposalNow();alert('Poslední zápis byl vrácen.')}
function proposalNow(){const h=$('home').value,a=$('away').value,hs=locState(h,'h'),as=locState(a,'a'),hg=systems[db.groups[h]||'yellow'],ag=systems[db.groups[a]||'yellow'];const seriesSystem=(team,loc,st,g)=>{const raw=(st.raw||'').toLowerCase();if(!st.active||!raw)return g;if(raw.includes('+')||raw.includes('dat r')||/^(21|63|189|567|1701)$/.test(raw))return systems.green;return g};const hsys=seriesSystem(h,'h',hs,hg),asys=seriesSystem(a,'a',as,ag);$('stakeH').placeholder=String(db.groups[h]==='green'?greenSplitForState(h,'h').win:hs.next||0);$('stakeA').placeholder=String(db.groups[a]==='green'?greenSplitForState(a,'a').win:as.next||0);$('drawStakeH').placeholder=db.groups[h]==='green'?String(greenSplitForState(h,'h').draw):'0';$('drawStakeA').placeholder=db.groups[a]==='green'?String(greenSplitForState(a,'a').draw):'0';if(hsys?.odds)$('oddsH').value=hsys.odds.toFixed(2);if(asys?.odds)$('oddsA').value=asys.odds.toFixed(2);const htxt=hs.active?greenDisplay(h,'h'):'ČEKÁ NA START SÉRIE • bez sázky',atxt=as.active?greenDisplay(a,'a'):'ČEKÁ NA START SÉRIE • bez sázky';$('proposal').innerHTML=`<div style="margin-top:8px"><b>${h} DOMA:</b> ${htxt}</div><div style="margin-top:6px"><b>${a} VONKU:</b> ${atxt}</div><div class="muted" style="margin-top:8px">Kurz zadej ručně podle skutečné sázky.</div>`}
function historyRows(){if(!$('historyRows'))return;const rev=db.games.slice().reverse(),last=db.games.at(-1);if($('undoPanel'))$('undoPanel').innerHTML=last&&last.snapshot?`<b>Poslední zápis:</b> ${last.home} – ${last.away}, kolo ${last.round}<br><button class="btn primary" id="undoBig" style="margin-top:10px">↩ Vrátit poslední zápis</button>`:'<span class="muted">Není dostupný žádný vratný zápis.</span>';$('historyRows').innerHTML=rev.map((g,i)=>{const payout=g.payout??((g.rH||0)+(g.rA||0)),profit=g.profit??(payout-(g.sH||0)-(g.sA||0)),odds=[g.sH>0?`D ${Number(g.odH||0).toFixed(2)}`:'',g.sA>0?`V ${Number(g.odA||0).toFixed(2)}`:''].filter(Boolean).join(' / ');return `<tr><td>${g.date}</td><td>${g.round}</td><td><b>${g.home} – ${g.away}</b><br><span class="muted">kurz ${odds||'-'}</span></td><td>${g.res==='D'?'remíza':g.res==='H'?'domácí':'hosté'}</td><td>${g.drawStakeH?money(g.winStakeH)+' + '+money(g.drawStakeH):money(g.sH)} / ${g.drawStakeA?money(g.winStakeA)+' + '+money(g.drawStakeA):money(g.sA)}</td><td>${money(payout)}</td><td class="${profit>=0?'good':'bad'}"><b>${profit>=0?'+':''}${money(profit)}</b></td><td>${i===0&&g.snapshot?`<button class="btn undoGame" data-id="${g.id}">Vrátit poslední zápis</button>`:'<span class="muted">uzamčeno pořadím</span>'}</td></tr>`}).join('');document.querySelectorAll('.undoGame').forEach(b=>b.onclick=()=>undoGame(+b.dataset.id));if($('undoBig')&&last)$('undoBig').onclick=()=>undoGame(last.id)}

function purgeCorruptImportedData(){return false}

  // V50: rebuild series from the actual most recent HOME/AWAY marks.
  // Zero-stake losses are meaningful: after two red non-wins, start series 3.
  // Paid series state is reconstructed from the latest game snapshots and then
  // invalidated when a later zero-stake match occurs.
  function rebuildSeriesStateV46(){
  if(!db.importedTeams||!Array.isArray(db.games))return;
  for(const [team,d] of Object.entries(db.importedTeams)){
    for(const [loc,short] of [['home','h'],['away','a']]){
      const games=db.games.filter(g=>loc==='home'?g.home===team:g.away===team);
      if(!games.length)continue;
      const last=games[games.length-1];
      const stake=Number(loc==='home'?last.sH:last.sA)||0;
      const status=last.res===(loc==='home'?'H':'A')?'v':last.res==='D'?'rp':'p';
      d.postState??={};
      if(stake===0){delete d.postState[loc];continue;}
      let before=null;
      if(last.snapshot?.importedTeams?.[team]){
        const old=db;
        try{
          db={...old,importedTeams:last.snapshot.importedTeams,groups:last.snapshot.groups||old.groups};
          before=locState(team,short);
        }finally{db=old;}
      }
      d.postState[loc]=nextStakeAfter(team,short,status,stake,before);
    }
  }
}
window.addEventListener('DOMContentLoaded',()=>{purgeCorruptImportedData();rebuildSeriesStateV46();tabs();$('loadSnapshot')?.addEventListener('click',snapshot);$('exportBackup')?.addEventListener('click',exportBackup);$('importBackup')?.addEventListener('click',importBackupFile);$('preview')?.addEventListener('click',proposalNow);$('home')?.addEventListener('change',proposalNow);$('away')?.addEventListener('change',proposalNow);$('importCsv')?.addEventListener('click',importCSV);$('search')?.addEventListener('input',teamRows);$('activeOnly')?.addEventListener('change',teamRows);$('reset')?.addEventListener('click',()=>{if(confirm('Opravdu vymazat data aplikace?')){db=structuredClone(defaults);save()}});fillTeamSelects();ensureEntryDefaults();if($('away')&&$('away').options.length>1)$('away').selectedIndex=1;teamRows();historyRows();proposalNow();render();});



function purgeCorruptImportedData(){return false}

window.addEventListener('DOMContentLoaded',()=>{
 const fi=document.getElementById('seasonCsv'), bi=document.getElementById('importCsv'), st=document.getElementById('importStatus');
 if(fi) fi.addEventListener('change',()=>{if(st)st.textContent=fi.files?.[0]?`Vybrán soubor: ${fi.files[0].name}`:'Zatím nebyl vybrán soubor.'});
 if(bi) bi.addEventListener('click',async()=>{
   const f=fi?.files?.[0]; if(!f){if(st)st.innerHTML='<b class="bad">Nejdřív vyber CSV soubor.</b>';return;}
   try{const rows=parseCSV(await f.text());const n=importCSVRows(rows);if(st)st.innerHTML=`<b class="good">Import hotový ✓</b> Načteno ${n} týmů.`;fillTeamSelects();teamRows();proposalNow();}
   catch(e){if(st)st.innerHTML=`<b class="bad">Chyba importu:</b> ${e.message}`;}
 });
});


window.addEventListener('DOMContentLoaded',()=>{
 const saveBtn=document.getElementById('add');
 if(saveBtn){
   saveBtn.onclick=null;
   saveBtn.addEventListener('click',()=>{
     try{addGame()}catch(e){console.error(e);alert('Chyba při ukládání zápasu: '+e.message)}
   });
 }
});

// V43: keep selected teams, suggested stakes and proposal panel synchronized.
function syncProposalV43(){
  const h=$('home'),a=$('away');
  if(!h||!a)return;
  // Values in stake fields are suggestions unless the user edits them after selecting teams.
  if($('stakeH')) $('stakeH').value='';
  if($('stakeA')) $('stakeA').value='';
  proposalNow();
}
window.addEventListener('DOMContentLoaded',()=>{
  const h=$('home'),a=$('away');
  if(h) h.addEventListener('change',()=>setTimeout(syncProposalV43,0));
  if(a) a.addEventListener('change',()=>setTimeout(syncProposalV43,0));
  const preview=$('preview');
  if(preview) preview.addEventListener('click',()=>setTimeout(proposalNow,0));
});
function exportBackup() {
  const data = localStorage.getItem('nhlSystem');
  if (!data) {
    alert('Žádná uložená data.');
    return;
  }
  const blob = new Blob([data], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'NHL_ZALOHA.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function importBackupFile() {
  const file = document.getElementById('backupFile').files[0];
  if (!file) {
    alert('Nejdřív vyber soubor JSON.');
    return;
  }

  try {
    const data = JSON.parse(await file.text());

    if (!data || !Array.isArray(data.games) ||
        !data.opening || !data.groups ||
        !data.importedTeams) {
      throw new Error('Neplatná záloha');
    }

    if (!confirm('Obnovit zálohu? Současná data budou nahrazena.')) {
      return;
    }

    localStorage.setItem('nhlSystem', JSON.stringify(data));
    alert('Záloha obnovena!');
    location.reload();
  } catch (e) {
    alert('Chyba zálohy: ' + e.message);
  }
}

// V53: set the initial suggestion and respect subsequent manual edits.
window.addEventListener('DOMContentLoaded',()=>{const el=$('round');if(!el)return;refreshSuggestedRound();el.addEventListener('input',()=>{el.dataset.manualRound='true'});});

// V54: Read-only dashboard. Team totals from CSV are allocated to CURRENT manual groups.
// The opening overall balance is independent, so group subtotals are not expected to equal it.
function renderDashboardV54(){
  const groupsBox=$('groupSummaryV54'), seriesBox=$('seriesV54'), betsBox=$('betsV54');
  if(!groupsBox||!seriesBox||!betsBox)return;
  const groups=['green','yellow','red','out'];
  const stats=Object.fromEntries(groups.map(g=>[g,{stake:0,ret:0,count:0}]));
  const entries=[];
  for(const team of teams){
    const group=db.groups?.[team]||'yellow', data=db.importedTeams?.[team];
    if(data){stats[group].stake+=Number(data.stake)||0;stats[group].ret+=Number(data.ret)||0;stats[group].count++}
    for(const [loc,label] of [['h','DOMA'],['a','VENKU']]){
      const state=locState(team,loc);
      if(!state.active||!(Number(state.next)>0))continue;
      const pending=/^ROZEHRÁNO/.test(state.text||'');
      entries.push({team,group,label,step:state.step||null,stake:Number(state.next),pending,text:state.text||''});
    }
  }
  // If there is no imported team, only manually entered stakes are available.
  for(const game of db.games||[]){
    for(const [team,stake,ret] of [[game.home,game.sH,game.rH],[game.away,game.sA,game.rA]]){
      if(db.importedTeams?.[team])continue;
      const group=db.groups?.[team]||'yellow';
      stats[group].stake+=Number(stake)||0;stats[group].ret+=Number(ret)||0;
    }
  }
  groupsBox.replaceChildren();
  for(const group of groups){
    const s=stats[group], profit=s.ret-s.stake;
    const card=document.createElement('div');card.className='v54-group';card.style.borderLeftColor=systems[group].color;
    const title=document.createElement('strong');title.textContent=systems[group].name;
    const line=document.createElement('div');line.className='muted';line.textContent='Vklady '+money(s.stake)+' | Vyplaceno '+money(s.ret);
    const result=document.createElement('b');result.className=profit>=0?'good':'bad';result.textContent='Zisk / ztráta: '+money(profit);
    card.append(title,line,result);groupsBox.append(card);
  }
  const makeTable=(target,items,empty)=>{
    target.replaceChildren();if(!items.length){const p=document.createElement('p');p.className='muted';p.textContent=empty;target.append(p);return}
    const table=document.createElement('table');table.className='v54-table';
    const thead=document.createElement('thead'),tr=document.createElement('tr');
    for(const text of ['Tým','Skupina','Místo','Série','Vklad']){const th=document.createElement('th');th.textContent=text;tr.append(th)}
    thead.append(tr);table.append(thead);
    const body=document.createElement('tbody');
    for(const item of items){const row=document.createElement('tr');
      for(const value of [item.team,systems[item.group].name,item.label,item.step?'#'+item.step:'start',item.group==='green'?greenStakeLabel(item.team,item.label==='DOMA'?'h':'a'):money(item.stake)]){
        const td=document.createElement('td');td.textContent=value;row.append(td)
      }body.append(row)
    }table.append(body);target.append(table)
  };
  const running=entries.filter(e=>e.pending).sort((a,b)=>a.team.localeCompare(b.team,'cs'));
  const ready=entries.filter(e=>!e.pending).sort((a,b)=>a.team.localeCompare(b.team,'cs'));
  makeTable(seriesBox,running,'Žádné rozehrané série s čekajícím výsledkem.');
  makeTable(betsBox,ready,'Žádné další připravené vklady.');
  const count=$('v54Count');if(count)count.textContent=`Rozehráno: ${running.length} | Připraveno: ${ready.length}`;
  renderNextRoundV56(ready,running);
}

function greenStakeLabel(team,loc){const st=locState(team,loc),p=greenSplitForState(team,loc);return money(p.win)+' + '+money(p.draw)+' = '+money(p.win+p.draw)}
window.addEventListener('DOMContentLoaded',()=>{for(const id of ['drawStakeH','drawStakeA','drawOddsH','drawOddsA'])$(id)?.addEventListener('input',()=>{});proposalNow();});

// V56: read-only financial planning. This is NOT a game schedule and does not change stored bets.
function renderNextRoundV56(ready,running){
 const box=$('nextRoundV56'),summary=$('nextRoundSummaryV56'),note=$('nextRoundNoteV56');
 if(!box||!summary||!note)return;
 box.replaceChildren();
 const round=suggestedNextRound();
 const all=ready.map(item=>{
   const state=locState(item.team,item.label==='DOMA'?'h':'a');
   const green=item.group==='green';
   const split=green?greenSplitForState(item.team,item.label==='DOMA'?'h':'a'):null;
   const win=green?split.win:Number(state.next)||0;
   const draw=green?split.draw:0;
   return {...item,win,draw,total:win+draw};
 });
 const total=all.reduce((sum,item)=>sum+item.total,0);
 const winTotal=all.reduce((sum,item)=>sum+item.win,0);
 const drawTotal=all.reduce((sum,item)=>sum+item.draw,0);
 summary.textContent=`Návrh pro ${round}. kolo • ${all.length} připravených pozic • výhry ${money(winTotal)} + jištění remízy ${money(drawTotal)} = celkem ${money(total)}`;
 note.textContent=`Jde o součet všech připravených týmových pozic DOMA/VENKU, ne o potvrzený rozpis ${round}. kola. Rozehraných pozic čekajících na výsledek: ${running.length}. Před skutečnou sázkou ověř soupeře, místo utkání a ručně zadej kurz i případnou změnu vkladu.`;
 if(!all.length){const p=document.createElement('p');p.className='muted';p.textContent='Žádné připravené návrhy.';box.append(p);return}
 const table=document.createElement('table');table.className='v54-table';
 const head=document.createElement('thead'),hr=document.createElement('tr');
 for(const name of ['Tým','Skupina','Místo','Série','Výhra','Remíza','Celkem']){const th=document.createElement('th');th.textContent=name;hr.append(th)}
 head.append(hr);table.append(head);
 const body=document.createElement('tbody');
 for(const item of all){const row=document.createElement('tr');
  for(const text of [item.team,systems[item.group].name,item.label,item.step?'#'+item.step:'start',money(item.win),money(item.draw),money(item.total)]){
   const td=document.createElement('td');td.textContent=text;row.append(td)
  }body.append(row)
 }
 table.append(body);box.append(table);
}

// V57: NHL schedule is read-only; no writes to db/localStorage.
const nhlTeamCodesV57={ANA:'Anaheim Ducks',BOS:'Boston Bruins',BUF:'Buffalo Sabres',CGY:'Calgary Flames',CAR:'Carolina Hurricanes',CHI:'Chicago Blackhawks',COL:'Colorado Avalanche',CBJ:'Columbus Blue Jackets',DAL:'Dallas Stars',DET:'Detroit Red Wings',EDM:'Edmonton Oilers',FLA:'Florida Panthers',LAK:'Los Angeles Kings',MIN:'Minnesota Wild',MTL:'Montreal Canadiens',NSH:'Nashville Predators',NJD:'New Jersey Devils',NYI:'New York Islanders',NYR:'New York Rangers',OTT:'Ottawa Senators',PHI:'Philadelphia Flyers',PIT:'Pittsburgh Penguins',SJS:'San Jose Sharks',SEA:'Seattle Kraken',STL:'St. Louis Blues',TBL:'Tampa Bay Lightning',TOR:'Toronto Maple Leafs',UTA:'Utah Mammoth',VAN:'Vancouver Canucks',VGK:'Vegas Golden Knights',WSH:'Washington Capitals',WPG:'Winnipeg Jets'};
function nhlPlanV57(team,loc){
 const group=db.groups?.[team]||'yellow',st=locState(team,loc),pending=/^ROZEHRÁNO/.test(st.text||'');
 if(!st.active||!(Number(st.next)>0)||group==='out')return {group,win:0,draw:0,total:0,pending};
 const split=group==='green'?greenSplitForState(team,loc):null;
 const win=split?Number(split.win)||0:Number(st.next)||0,draw=split?Number(split.draw)||0:0;
 return {group,win,draw,total:win+draw,pending};
}
function nhlTextCellV57(row,text){const td=document.createElement('td');td.textContent=String(text);row.append(td)}
function nhlRenderV57(games,date,updated){
 const box=$('nhlMatchesV57'),total=$('nhlTotalsV57'),status=$('nhlStatusV57');box.replaceChildren();
 // Schedule games may omit gameDate or gameType; use the enclosing gameWeek date.
 const now=Date.now();
 const tomorrow=nhlShiftDateV57(nhlPragueDateV57(new Date()),1);
 const dated=games.filter(g=>{const ms=Date.parse(g.startTimeUTC||'');if(!Number.isFinite(ms))return false;
   const local=nhlPragueDateV57(new Date(ms));
   return nhlModeV57==='upcoming'?(ms>=now&&local<=tomorrow):local===date;
 });
 const selected=dated.filter(g=>g.homeTeam?.abbrev&&g.awayTeam?.abbrev&&(g.gameType==null||Number(g.gameType)===2));
 selected.sort((a,b)=>String(a.startTimeUTC||'').localeCompare(String(b.startTimeUTC||'')));
 if(!selected.length){total.textContent=dated.length?'Rozpis obsahuje '+dated.length+' položek, ale žádný platný zápas základní části.':'Ve vybraném časovém období nebyl nalezen zápas.';status.textContent='Rozpis načten: '+games.length+' zápasů v odpovědi, '+dated.length+' pro vybrané datum. Aktualizováno '+updated;return}
 const table=document.createElement('table');table.className='v54-table';const head=document.createElement('thead'),hr=document.createElement('tr');
 for(const label of ['Čas','Zápas (VENKU → DOMA)','Sázka na tým','Skupina','Výhra','Remíza','Celkem','Stav'])nhlTextCellV57(hr,label);
 head.append(hr);table.append(head);const body=document.createElement('tbody');let winSum=0,drawSum=0,positions=0,pendingCount=0,unknown=0;
 for(const game of selected){
  const home=nhlTeamCodesV57[game.homeTeam.abbrev],away=nhlTeamCodesV57[game.awayTeam.abbrev];
  const when=game.startTimeUTC?new Date(game.startTimeUTC).toLocaleString('cs-CZ',{timeZone:'Europe/Prague',hour:'2-digit',minute:'2-digit',day:'numeric',month:'numeric'}):date;
  const match=(away||game.awayTeam.abbrev)+' → '+(home||game.homeTeam.abbrev);
  if(!home||!away)unknown++;
  for(const [team,loc,label] of [[away,'a','VENKU'],[home,'h','DOMA']]){
   if(!team)continue;const p=nhlPlanV57(team,loc);if(!p.total)continue;
   const row=document.createElement('tr');const group=systems[p.group]?.name||p.group;
   for(const v of [when,match,team+' '+label,group,money(p.win),money(p.draw),money(p.total),p.pending?'Již rozehráno':'Nový návrh'])nhlTextCellV57(row,v);
   body.append(row);if(p.pending)pendingCount++;else{winSum+=p.win;drawSum+=p.draw;positions++}
  }
 }
 if(!body.children.length){for(const game of selected){const row=document.createElement('tr');const away=nhlTeamCodesV57[game.awayTeam.abbrev]||game.awayTeam.abbrev,home=nhlTeamCodesV57[game.homeTeam.abbrev]||game.homeTeam.abbrev;const when=game.startTimeUTC?new Date(game.startTimeUTC).toLocaleString('cs-CZ',{timeZone:'Europe/Prague',hour:'2-digit',minute:'2-digit',day:'numeric',month:'numeric'}):date;for(const v of [when,away+' → '+home,'Bez nové systémové sázky','-',money(0),money(0),money(0),'Rozpis NHL'])nhlTextCellV57(row,v);body.append(row)}}
 table.append(body);box.append(table);
 total.textContent=`${selected.length} zápasů • ${positions} nových pozic • výhry ${money(winSum)} + jištění remízy ${money(drawSum)} = ${money(winSum+drawSum)} • ${pendingCount} rozehraných pozic mimo nový součet`;
 status.textContent='Zdroj: NHL API přes veřejnou CORS bránu • načteno '+updated+(unknown?' • Pozor: '+unknown+' neznámých týmových zkratek':'');
}
// V57 local-day update: always use Europe/Prague, independent of browser locale.
let nhlModeV57='upcoming';
function nhlPragueDateV57(value){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(value);const get=t=>parts.find(p=>p.type===t)?.value;return get('year')+'-'+get('month')+'-'+get('day')}
function nhlShiftDateV57(iso,delta){const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10)}
async function nhlLoadV57(){
 const date=$('nhlDateV57').value,status=$('nhlStatusV57');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){status.textContent='Vyber platné datum.';return}
 status.textContent='Načítám rozpis NHL…';$('nhlTotalsV57').textContent='';$('nhlMatchesV57').replaceChildren();
 const from=nhlModeV57==='upcoming'?nhlPragueDateV57(new Date()):date;
 // Fetch adjacent North American schedule dates so midnight/early games in Czech time are included.
 const days=[nhlShiftDateV57(from,-1),from,nhlShiftDateV57(from,1)];
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),20000);
 try{
  const replies=await Promise.all(days.map(async day=>{
   const url='https://proxy.cors.dev/https://api-web.nhle.com/v1/schedule/'+day;
   const response=await fetch(url,{signal:ctrl.signal,cache:'no-store',credentials:'omit'});
   if(!response.ok)throw new Error('HTTP '+response.status);
   const payload=await response.json();if(!Array.isArray(payload.gameWeek))throw new Error('Neplatná odpověď rozpisu');
   return payload.gameWeek.flatMap(d=>Array.isArray(d.games)?d.games.map(g=>({...g,scheduleDate:d.date||d.gameDate||''})):[]);
  }));
  const seen=new Set(),games=[];
  for(const game of replies.flat()){
   const id=game.id||[game.startTimeUTC,game.homeTeam?.abbrev,game.awayTeam?.abbrev].join(':');
   if(seen.has(id))continue;seen.add(id);games.push(game);
  }
  nhlRenderV57(games,date,new Date().toLocaleString('cs-CZ',{timeZone:'Europe/Prague'}));
 }catch(err){status.textContent='Rozpis se nepodařilo načíst ('+(err.name==='AbortError'?'vypršel čas':err.message)+'). Žádná data aplikace se nezměnila.'}
 finally{clearTimeout(timer)}
}
window.addEventListener('DOMContentLoaded',()=>{
 const date=$('nhlDateV57'),load=$('nhlLoadV57'),upcoming=$('nhlUpcomingV57'),chosen=$('nhlChosenV57');if(!date||!load||!upcoming||!chosen)return;
 date.value=nhlPragueDateV57(new Date());
 const mode=m=>{nhlModeV57=m;upcoming.classList.toggle('primary',m==='upcoming');chosen.classList.toggle('primary',m==='date');nhlLoadV57()};
 upcoming.addEventListener('click',()=>mode('upcoming'));
 chosen.addEventListener('click',()=>mode('date'));
 date.addEventListener('change',()=>{nhlModeV57='date';upcoming.classList.remove('primary');chosen.classList.add('primary');nhlLoadV57()});
 load.addEventListener('click',nhlLoadV57);mode('upcoming');
});
