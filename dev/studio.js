/* No account data, analytics SDKs, storage or network calls here. The parent
   provides a developer-authorized snapshot or a locally collected report. */
window.StudioOverview=function(holder, initial, previous=null, hosted=false){
 const root=holder.attachShadow({mode:'open'});
 let current=initial,lang=false,days=7,focus='all',message='';
 const titles={yarntoss:'YarnToss',bakery:'Whiskers Cafe',loaflogic:'Loaf Logic',topple:'Topple Blobs'};
 const tr=(en,fr)=>lang?fr:en;
 const valid=x=>Number.isSafeInteger(x)&&x>=5;
 const number=x=>valid(x)?x.toLocaleString(lang?'fr-CA':'en-CA'):'—';
 function date(x){
  const d=new Date(x);
  return isNaN(d)?'—':d.toLocaleString(lang?'fr-CA':'en-CA',{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'});
 }
 function test(s){
  return s?.schema===1 && typeof s.generatedAt==='string' && Number.isFinite(Date.parse(s.generatedAt)) && Object.keys(titles).every(k=>['ok','capped','unconnected','unavailable'].includes(s.games?.[k]?.status)&&Array.isArray(s.games[k].progress)&&s.games[k].progress.length<=5);
 }
 function render(){
 const report=test(current)?current:null;
 const before=test(previous)&&report&&Date.parse(previous.generatedAt)<Date.parse(report.generatedAt)?previous:null;
 const names=Object.keys(titles).filter(k=>focus==='all'||focus===k);
 const csv=[['as_of_utc','game','source','metric','value']];
 const record=(k,s,m,x)=>{if(valid(x))csv.push([new Date(report.generatedAt).toISOString(),titles[k],s,m,x])};
 function tile(k){
 const g=report.games[k], apple=g.testFlight;
 const firebase=g.status==='ok';
 const n=g.profiles;
 const prior=before?.games[k]?.profiles;
 const delta=valid(n)&&valid(prior)?n-prior:null;
 const count=g['updated'+days+'d'];
 const label=k==='loaflogic'?tr('Cloud saves','Sauvegardes'):k==='yarntoss'?tr('Cloud profiles','Profils en ligne'):tr('Player summaries','Résumés de joueurs');
 let body='';
 if(firebase){
  record(k,'Firestore','profiles',n);
  body='<div class="top"><div><b>'+number(n)+'</b><small>'+label+'</small></div>';
  if(delta!==null)body+='<strong>'+(delta>0?'+':'')+delta+' '+tr('since baseline','depuis la référence')+'</strong>';
  body+='</div>';
  if(k!=='yarntoss'){
   record(k,'Firestore','updates_'+days+'d',count);
   body+='<div class="val"><span>'+(k==='loaflogic'?tr('Synced','Synchronisées'):tr('Seen','Vus'))+' · '+days+tr('d',' j')+'</span><strong>'+number(count)+'</strong></div>';
  }
  if(k!=='loaflogic'){
   body+='<h3>'+(k==='yarntoss'?tr('Rooms cleared','Pièces terminées'):tr('Stars earned','Étoiles obtenues'))+'</h3>';
   for(const at of [1,5,10,20,50]){
    const x=g.progress.find(r=>r?.at===at)?.count;
    record(k,'Firestore','milestone_'+at,x);
    const p=valid(x)&&valid(n)&&x<=n?Math.round(x/n*100):null;
    body+='<div class="bar"><span>'+at+'+</span><div><i style="width:'+(p||0)+'%"></i></div><strong>'+number(x)+'</strong><em>'+(p===null?'—':p+'%')+'</em></div>';
   }
  }
  if(k==='loaflogic')body+='<p>'+tr('Only save counts and sync dates are queried. The progress JSON remains private.','Seuls les dénombrements et les dates de synchronisation sont interrogés. La progression reste privée.')+'</p>';
 }else body='<p>'+(k==='topple'?tr('TestFlight only. No Firebase integration.','TestFlight seulement. Sans Firebase.'):g.status==='capped'?tr('Query reached the safety cap.','Limite de requête atteinte.'):tr('Firebase unavailable.','Firebase indisponible.'))+'</p>';
 if(apple&&Number.isSafeInteger(apple.number)&&['VALID','PROCESSING','INVALID','FAILED'].includes(apple.status)){
  body+='<aside><h3>TestFlight · '+apple.number+' · '+apple.status+'</h3><small>'+date(apple.uploadedAt)+'</small><div class="metrics">';
  for(const [key,en,fr] of [['installCount','Installs','Installations'],['sessionCount','Sessions','Séances'],['crashCount','Crashes','Plantages']]){
   record(k,'TestFlight_'+apple.number,key,apple[key]);
   body+='<div><strong>'+number(apple[key])+'</strong><small>'+tr(en,fr)+'</small></div>';
  }
  body+='</div>';
  if([apple.start,apple.end].every(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)))body+='<small>'+apple.start+' → '+apple.end+'</small>';
  body+='</aside>';
 }
 return '<article class="'+k+'"><h2>'+titles[k]+'</h2>'+body+'</article>'
 }
 const cards=report?names.map(tile).join(''):'';
 const old=report && Date.now()-Date.parse(report.generatedAt)>21600000;
 const summary=report?'<div class="sources">'+[tr('Firebase sources','Sources Firebase')+' · '+Object.values(report.games).filter(g=>g.status==='ok').length+' / 3',tr('Apple builds','Versions Apple')+' · '+Object.values(report.games).filter(g=>Number.isSafeInteger(g.testFlight?.number)).length+' / 4',old?tr('Snapshot over 6 hours old','Rapport de plus de 6 heures'):tr('Recent snapshot','Rapport récent')].map(x=>'<span>'+x+'</span>').join('')+'</div>':'';
 root.innerHTML='<style>'+style+'</style><main lang="'+(lang?'fr':'en')+'"><header><span>FOUR CORNERS GAMES &nbsp; / &nbsp; DEV</span><button id="lang">'+(lang?'EN':'FR')+'</button></header><h1>'+tr('Studio overview','Vue du studio')+'</h1><p>'+(report?tr('Collected ','Données du ')+date(report.generatedAt)+(before?' · '+tr('Baseline ','Référence ')+date(before.generatedAt):''):tr('Open a private JSON report from %LOCALAPPDATA%\\FourCornersGames\\StudioReports.','Ouvrez un rapport JSON privé dans %LOCALAPPDATA%\\FourCornersGames\\StudioReports.'))+'</p>'+
 '<nav><select aria-label="Game" id="game">'+['all',...Object.keys(titles)].map(k=>'<option value="'+k+'" '+(focus===k?'selected':'')+'>'+(titles[k]||tr('All games','Tous les jeux'))+'</option>').join('')+'</select><select aria-label="Activity" id="period">'+[1,7,30].map(d=>'<option value="'+d+'" '+(days===d?'selected':'')+'>'+tr('Activity · ','Activité · ')+d+tr('d',' j')+'</option>').join('')+'</select><button id="open">'+tr('Open report','Ouvrir')+'</button><input id="file" type="file" accept=".json" hidden><button id="compare">'+tr('Compare earlier report','Comparer')+'</button><input id="base" type="file" accept=".json" hidden><button id="csv" '+(report?'':'disabled')+'>↓ CSV</button></nav><p role="status">'+message+'</p>'+summary+'<section>'+cards+'</section><footer>'+
 tr('A dash means fewer than five, unavailable or not measured. A profile can be a test account. No cross-game identity matching. Activity filters apply to café visits and Loaf Logic syncs only. TestFlight metrics are for the latest build over Apple’s reporting period.','Un tiret indique moins de cinq, une valeur absente ou une mesure indisponible. Les profils peuvent inclure des essais. Aucun rapprochement entre jeux. Le filtre porte sur les visites au café et les synchronisations de Loaf Logic. TestFlight présente la dernière version selon la période d’Apple.')+
 '<p>'+(hosted?tr('Private report • Checks for updates every six hours • Local files stay on this device.','Rapport privé • Vérification toutes les six heures • Fichiers traités localement.'):tr('Private aggregate report • No automatic refresh • Open files stay on this device.','Rapport privé et agrégé • Sans actualisation automatique • Fichiers traités localement.'))+'</p></footer></main>';
 const el=id=>root.getElementById(id);
 el('game').onchange=e=>{focus=e.target.value;render()};
 el('period').onchange=e=>{days=+e.target.value;render()};
 el('lang').onclick=()=>{lang=!lang;render()};
 for(const [b,f] of [['open','file'],['compare','base']]){
  el(b).onclick=()=>el(f).click();
  el(f).onchange=async e=>{
   try{
    const file=e.target.files[0];if(!file||file.size>65536)throw Error();
    const s=JSON.parse(await file.text());if(!test(s))throw Error();
    if(f==='base'){if(!report||Date.parse(s.generatedAt)>=Date.parse(report.generatedAt))throw Error();previous=s}
    else{current=s;previous=null}
    message='';
   }catch{message=tr('Invalid report or baseline date.','Rapport ou date de référence invalide.')}
   render()
  }
 }
 el('csv').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv.map(row=>row.join(',')).join('\r\n')],{type:'text/csv'}));
  a.download='studio-aggregates.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 };
 }
 const style=`
 :host{display:block;font:15px/1.5 system-ui;color:#eaf3ff;color-scheme:dark}
 *{box-sizing:border-box}main{max-width:1100px;margin:auto;background:#0e1729;padding:clamp(14px,3vw,36px);border-radius:18px}
 header,nav,.top,.val,.metrics{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
 header{color:#95b6cf;font-size:12px;font-weight:750;letter-spacing:.14em}
 nav{justify-content:flex-start;margin:24px 0}h1{font-size:clamp(28px,4vw,44px);letter-spacing:-.05em;margin:14px 0 0}
 p,small,footer,em{color:#b6c9dc;font-style:normal}p{margin:6px 0 12px}footer{margin-top:24px;font-size:13px}
 button,select{color:inherit;font:inherit;background:#1d304b;border:1px solid #38516e;border-radius:9px;padding:8px 13px;cursor:pointer}button:hover{background:#315276}
 section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(385px,100%),1fr));gap:16px}
 .sources{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.sources span{color:#b9e7da;background:#1e3441;padding:6px 12px;border-radius:16px;font-size:13px}article{--c:#ffce85;background:#17253c;border:1px solid #2a415d;border-top:4px solid var(--c);border-radius:16px;padding:clamp(15px,2vw,24px)}
 .bakery{--c:#8be4ca}.loaflogic{--c:#d1b2ff}.topple{--c:#87c9ff}
 h2{font-size:23px;letter-spacing:-.035em;margin:0 0 15px}h3{font-size:14px;margin:16px 0 5px}
 b{color:var(--c);font-size:40px;line-height:1.1;display:block}small{display:block}.val{margin-top:12px}
 .bar{display:grid;grid-template-columns:36px 1fr 42px 48px;gap:8px;align-items:center;margin:8px 0;font-size:14px}.bar strong,em{text-align:right}.bar div,i{height:8px;background:#2d425f;border-radius:6px;display:block}i{background:var(--c)}
 aside{border-top:1px solid #364864;margin-top:22px}.metrics{margin:14px 0 0;justify-content:flex-start;gap:26px}.metrics strong{font-size:21px}
 `;
 render();
}
