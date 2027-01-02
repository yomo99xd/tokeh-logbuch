/* Was die App auf dem iPhone mehr kann als im Browser: Erinnerungen, App-Symbol, Kurzbefehle am Symbol, spürbare Rückmeldung, Datenschutzseite.
   Läuft nach geraet.js und vor app.js. Kurz vor dem Start ruft app.js IPHONE.haken() auf und reicht herein, was hier gebraucht wird.
   Diese Stellen in app.js setzt bauen.py ein. */
{
'use strict';
const{ruf}=IPHONE,TAGE=14; // so viele Tage im Voraus sind Erinnerungen geplant. Jedes Öffnen der App plant neu
let g=null,gefragt=false; // g: aus app.js
let stand={mitteilungen:'',symbol:''},wunsch={an:false,zeit:'19:00'}; // was das iPhone sagt (anfangs noch nichts) und was in der App eingestellt ist
const fuehle=art=>{ruf('fuehlen',{art}).catch(()=>{})};

/* ---------- Erinnerungen ---------- */
// Was in einem Logbuch wann fällig wird, als [Name, Tag]. Aufgaben ab dem letzten Mal, Füttern im gewohnten Abstand. e: Einträge, neueste zuerst, c: Einstellungen
IPHONE.faellig=(e,c)=>{
  const l=[],t=[...new Set(e.filter(x=>x.k==='feed'&&g.seit(x.tag)>=0&&g.seit(x.tag)<45&&g.gefressen(x)>0).map(x=>x.tag))];
  if(t.length>2)l.push(['Füttern',g.plus(t[0],Math.max(1,Math.round(g.median(t.slice(0,9).flatMap((x,i)=>i+1<t.length?[g.nr(x)-g.nr(t[i+1])]:[])))))]);
  for(const a of c.tasks){const x=!a.gone&&e.find(x=>x.k==='task'&&x.ref===a.id);if(x)l.push([a.n,g.plus(x.tag,a.d)])}
  return l};
const satz=w=>'Steht an: '+(w.length>4?w.slice(0,3).join(', ')+` und ${w.length-3} weitere`:g.und(w));
const an=()=>wunsch.an&&stand.mitteilungen==='ja';
// Je Logbuch und Tag höchstens eine Mitteilung. Gerechnet, als käme bis dahin kein Eintrag mehr dazu
function plan(){
  if(!an())return[];const{C,E,ANDERE}=g.lage(),h=g.heute(),[std,min]=wunsch.zeit.split(':').map(Number),l=[];
  for(const[art,name,p]of[[GECKO.id,C.name,IPHONE.faellig(E,C)],...Object.entries(ANDERE).map(([id,b])=>[id,b.name,b.plan||[]])])for(let i=0;i<TAGE;i++){
    const tag=g.plus(h,i),was=p.filter(x=>x[1]<=tag).map(x=>x[0]);if(!was.length)continue;
    const k=std<5?g.plus(tag,1):tag,[y,m,d]=k.split('-').map(Number); // bis 5 Uhr früh gehört alles noch zum Abend davor
    if(+new Date(y,m-1,d,std,min)<=Date.now())continue;
    l.push({id:`${art}-${k}`,t:[y,m,d,std,min],titel:name.trim()||ARTEN[art].n,text:satz(was),ziel:{art,seite:was.length===1&&was[0]==='Füttern'?'futter':'terrarium'}})}
  return l.sort((a,b)=>a.id.slice(-10)<b.id.slice(-10)?-1:1);
}
let uhr=0,zuletzt=null;
function anmelden(){clearTimeout(uhr);if(!g||!g.S.bereit||!stand.mitteilungen)return;const liste=plan(),t=JSON.stringify(liste);if(t===zuletzt)return;zuletzt=t;ruf('erinnerungen',{liste}).catch(()=>{zuletzt=null})}
// app.js meldet hier jede Änderung
IPHONE.neu=()=>{GERAET.artMerken();clearTimeout(uhr);uhr=setTimeout(anmelden,1200);
  if(!gefragt&&g&&g.S.bereit){gefragt=true;ruf('ziel').then(z=>IPHONE.springe(z)).catch(()=>{})}};
const nachsehen=()=>ruf('stand').then(s=>{const alt=JSON.stringify([stand,wunsch]);stand={mitteilungen:s.mitteilungen,symbol:s.symbol};if(s.erinnern)wunsch=JSON.parse(s.erinnern);
  if(JSON.stringify([stand,wunsch])!==alt&&g.T.tab==='mehr')g.zeigen();anmelden()}).catch(()=>{});
document.addEventListener('visibilitychange',()=>{document.visibilityState==='visible'?nachsehen():anmelden()});

async function schalter(t){
  if(t.type==='time'){if(!t.value)return t.value=wunsch.zeit;wunsch.zeit=t.value}else wunsch.an=t.checked;
  ruf('erinnern',{wert:JSON.stringify(wunsch)}).catch(()=>{});
  if(wunsch.an&&stand.mitteilungen==='offen')stand.mitteilungen=await ruf('erlauben').catch(()=>false)?'ja':'nein';
  if(wunsch.an&&!an()){t.checked=false;g.melde('Mitteilungen sind für diese App ausgeschaltet.',null,null,false,['Einstellungen',()=>ruf('einstellungen').catch(()=>{}),9000])} // eingeschaltet kommt er von selbst, sobald sie dort erlaubt sind
  const z=g.$('[data-p=uhrzeit]');if(z)z.hidden=!an();g.$('#mehr')._h=g.SEITE.einstellungen.h(); // Der Schalter ist schon umgelegt, die Seite muss nicht neu gezeichnet werden
  anmelden();
}
document.addEventListener('change',e=>{const t=e.target;if(t.type==='checkbox')fuehle('wahl');if('iphone'in t.dataset)schalter(t)});

/* ---------- Kurzbefehle am Symbol und angetippte Mitteilungen ---------- */
IPHONE.springe=async z=>{
  if(!z||!(z.seite||z.blatt))return;const{B,artOffen,blaettert}=g.lage();
  if(artOffen||blaettert||B&&B.def.save&&g.ausgefuellt(B)!==B.leer)return; // erst die Geckoart wählen, und nichts Angefangenes schließen
  const s=g.$('#start');if(s)s.click(); // Wer ein Ziel hat, wartet nicht auf das Startbild
  if(z.art&&ARTEN[z.art]&&z.art!==GECKO.id){let x;try{x=await g.aufschlagen(z.art)}catch{return}g.zu(true);g.umschlagen(z.art,x)}
  g.zu(true);if(z.blatt)g.auf(z.blatt,{});else if(z.seite&&z.seite!==g.T.tab)g.wechsel(()=>{if(g.ziel_(z.seite)){g.$('#main').scrollTop=0;g.zeigen()}});
};

/* ---------- Tastatur ---------- */
// Fenster.swift meldet, wie viel sie vom unteren Rand verdeckt. Das Eingabefenster gleitet mit nach oben, und das Feld bleibt im Bild.
// Passt auch der Knopf zum Eintragen noch darüber, rückt er mit ins Bild. Ein paar Punkte darf er unter den Rand: Dort ist die Leiste über den Tasten durchsichtig
let tasten=0;
const imBild=()=>{const f=document.activeElement;if(!tasten||!f||!f.matches('input,textarea'))return;f.scrollIntoView({block:'nearest'});
  const b=f.closest('#blatt'),k=b&&b.querySelector('[data-a=bsave]');if(!k)return;
  const o=e=>e.getBoundingClientRect(),fehlt=o(k).bottom-o(b).bottom+tasten,weg=Math.min(fehlt+8,o(f).top-o(b.querySelector('header')).bottom-3);if(weg>0&&fehlt-weg<=20)b.scrollTop+=weg};
IPHONE.tastatur=(h,dauer)=>{tasten=h;const w=document.documentElement,b=document.getElementById('blatt'),oben=()=>b.open?b.getBoundingClientRect().top:0,vorher=oben();
  w.style.setProperty('--tastatur',h+'px');w.classList.toggle('tippt',h>0);imBild();
  const weg=vorher-oben();if(Math.abs(weg)>1&&dauer>0&&!matchMedia('(prefers-reduced-motion:reduce)').matches)b.animate([{translate:`0 ${weg}px`},{translate:'0 0'}],{duration:dauer*1000,easing:'cubic-bezier(.38,.7,.125,1)'})};
document.addEventListener('focusin',()=>setTimeout(imBild)); // auch beim Sprung ins nächste Feld

/* ---------- Spürbar ---------- */
IPHONE.geschafft=text=>fuehle(/gelöscht/i.test(text)?'stups':'fertig'); // zu jedem Hinweis mit „Rückgängig“
const WAHL=new Set('tab kachel num inc dec teil pulver via ate wann sex vorratart zweckblatt kalart monat kaltag filter reif tierhoch artwahl vorschlag stueck'.split(' '));
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled&&WAHL.has(b.dataset.a))fuehle('wahl')});

/* ---------- Einstellungen, App-Symbol, Datenschutz ---------- */
const SYMBOL={tokeh:'',leopard:'Leopard',krone:'Krone',tag:'Tag',fett:'Fett',riese:'Riese'}; // so heißen sie in Assets.xcassets
IPHONE.haken=x=>{
  g=x;const{SEITE,BLATT,A,SYM,ico,esc,reiheKl,netzReihe,zu}=g;
  Object.assign(SYM,{
    glocke:'<path d="M6 16.500v-5.500a6 6 0 0 1 12 0v5.500l1.600 2H4.400l1.600-2Z"/><path d="M10.200 21.300h3.600M12 5V3"/>',
    uhr:'<circle cx="12" cy="12" r="9"/><path d="M12 6.800V12l3.600 2.200"/>',
    schild:'<path d="M12 3l7.500 2.700v5.800c0 4.600-3 7.900-7.500 9.500-4.500-1.600-7.500-4.900-7.500-9.500V5.700L12 3Z"/><path d="M8.600 12l2.400 2.400 4.400-4.700"/>',
    symbol:'<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle class="v" cx="9" cy="10.500" r="1.400"/><circle class="v" cx="15" cy="10.500" r="1.400"/><path d="M8.500 15c2 1.700 5 1.700 7 0"/>',
    frage:'<circle cx="12" cy="12" r="9"/><path d="M9.300 9.600a2.700 2.700 0 1 1 3.900 2.400c-.8.400-1.200 1-1.200 1.900"/><circle class="v" cx="12" cy="16.800" r="1.200"/>'});
  const seite=SEITE.einstellungen,h=seite.h,i=seite.i;
  seite.i=()=>i()+'\n*Erinnerungen:* zur gewählten Uhrzeit sagt dir dein iPhone, was fällig ist. Dafür zählen deine Aufgaben und dein üblicher Abstand beim Füttern\n*App-Symbol:* welcher Gecko auf dem Home-Bildschirm zu sehen ist';
  seite.h=()=>h()+`<div class="block"><header><h2>Auf dem iPhone</h2></header><div class="karte zeilen">
    <label class="row"><span class="bild">${ico('glocke')}</span><span><b>Erinnerungen</b><small>an Aufgaben und ans Füttern</small></span><span class="schalter"><input type="checkbox" data-iphone${an()?' checked':''}><i></i></span></label>
    <label class="row" data-p="uhrzeit"${an()?'':' hidden'}><span class="bild">${ico('uhr')}</span><b>Uhrzeit</b><input type="time" class="zeit_" data-iphone required value="${esc(wunsch.zeit)}"></label>
    ${reiheKl('blatt','symbol','symbol','App-Symbol',ARTEN[Object.keys(SYMBOL).find(k=>SYMBOL[k]===stand.symbol)||'tokeh'].lang)}${reiheKl('seite','datenschutz','schild','Datenschutz','alles bleibt auf deinem iPhone')}${netzReihe(ANGABEN.web+'hilfe.html','frage','Hilfe und Kontakt','öffnet sich in Safari')}</div></div><p class="mute fassung">Gecko-Logbuch ${esc(ANGABEN.version)}</p>`;
  const[kurz,...rest]=ANGABEN.datenschutz;
  SEITE.datenschutz={t:'Datenschutz',h:()=>`<div class="karte himmel lies"><h2>${esc(kurz[0])}</h2><p>${esc(kurz[1])}</p></div>${rest.map(([t,x])=>`<div class="block"><header><h2>${esc(t)}</h2></header><p class="lies">${esc(x)}</p></div>`).join('')}
    <div class="block"><div class="karte zeilen">${netzReihe(ANGABEN.web+'datenschutz.html','schild','Datenschutz im Internet','dieselben Angaben, öffnet sich in Safari')}</div></div>`};
  const nachweis=SEITE.nachweis.h;SEITE.nachweis.h=()=>nachweis()+`<div class="block"><header><h2>Ohne Kopierschutz</h2></header><div class="karte zeilen">${netzReihe(ANGABEN.quelle,'foto','Alle Bilder als Dateien','frei zugänglich auf GitHub')}</div></div>`;
  BLATT.symbol=()=>({t:'App-Symbol',i:'Dieses Bild trägt die App auf dem Home-Bildschirm. Dein iPhone bestätigt den Wechsel mit einem kurzen Hinweis.',h:`<div class="symbole" role="group" aria-label="App-Symbol">${Object.entries(ARTEN).map(([id,a])=>`<button type="button" data-a="symbol" data-v="${id}" aria-pressed="${SYMBOL[id]===stand.symbol}"><img src="symbole/${id}.webp" width="240" height="240" alt=""><span>${esc(a.n)}</span></button>`).join('')}</div>`});
  A.symbol=async b=>{const name=SYMBOL[b.dataset.v];if(name===stand.symbol)return zu();
    try{await ruf('symbol',{name});stand.symbol=name;zu();g.zeigen()}catch{g.fehlerBlatt('Das Symbol ließ sich nicht ändern. Versuch es noch einmal.')}};
  nachsehen();
};
}
