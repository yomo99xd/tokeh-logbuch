/* Gecko-Logbuch (für den Tokeh: Tokeh-Logbuch), eigenständige Fassung
   Läuft als installierbare Web-App ohne Server und ohne Konto. Gespeichert wird nur auf dem Gerät (siehe geraet.js):
     log/JJJJ-MM   { e: { <id>: Eintrag | null } }   ein Dokument je Monat, null = gelöscht
     log/tafel     { e: { <id>: Notiz | null } }     die Tafel, Notiz = { k:'tafel', w:'tier'|'kauf'|'tun', n, t, ok, u, f, auto }
     config/app    { name, sex, born, feeders, dust, tasks, goal, hush, urlaub, arzt, saved, ruf, start }
   Jede Geckoart hat ihr eigenes Logbuch mit allen drei Arten von Dokumenten. Beim Tokeh stehen sie genau so da, denn er war zuerst da,
   bei den anderen mit der Art davor: krone/log/JJJJ-MM. Welches Logbuch aufgeschlagen ist, merkt sich GECKO in arten.js.
   Fotos: der Eintrag { k:'moment', img:<id> } zeigt auf das Foto mit dieser Kennung.
   Jede Änderung steht zuerst in S.box und sofort im localStorage, erst danach in der Datenbank.
   So bleibt ein Eintrag auch dann erhalten, wenn iOS die App direkt nach dem Antippen beendet.
   Die Geckoart bestimmt auch Farben, Bilder, Texte und Vorgaben. Alles dazu steht in arten.js. */
{
'use strict';

/* ---------- Kleinkram ---------- */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2=n=>String(n).padStart(2,'0');
const de=(n,d=1)=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:d});
const zahl=s=>{const n=parseFloat(String(s??'').trim().replace(',','.'));return Number.isFinite(n)?n:null};
const und=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' und '+a[a.length-1];
const neueId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const summ=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length?s.length%2?s[m]:(s[m-1]+s[m])/2:0};
const RUHE=matchMedia('(prefers-reduced-motion:reduce)');
// Inhalt nur tauschen, wenn er sich ändert, und den Tastaturfokus auf demselben Knopf lassen
function setze(el,html){
  if(el._h===html)return false;
  const a=document.activeElement,k=a&&el.contains(a)&&a.dataset.a?JSON.stringify({...a.dataset}):null;
  el.innerHTML=el._h=html;
  if(k){const b=$$('[data-a]',el).find(x=>JSON.stringify({...x.dataset})===k);b&&b.focus({preventScroll:true})}
  return true;
}

/* ---------- Zeit: alles in Ortszeit, der Tag wechselt um 5 Uhr früh ---------- */
const WECHSEL=5;
const WT=['So','Mo','Di','Mi','Do','Fr','Sa'],WTL=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const MO=['Jan.','Feb.','März','Apr.','Mai','Juni','Juli','Aug.','Sept.','Okt.','Nov.','Dez.'],MOL=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const zeitOk=t=>/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(t||'');
const tagKey=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const jetzt=(d=new Date())=>`${tagKey(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const datum=t=>{const[a,b='12:00']=String(t).split('T'),[y,m,d]=a.split('-').map(Number),[H,M]=b.split(':').map(Number);return new Date(y,m-1,d,H||0,M||0)};
const tagVon=t=>{const d=datum(t);d.setHours(d.getHours()-WECHSEL);return tagKey(d)};
const heute=()=>tagVon(jetzt());
const nr=k=>{const[y,m,d]=k.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5)};
const plus=(k,n)=>{const[y,m,d]=k.split('-').map(Number);return tagKey(new Date(y,m-1,d+n,12))};
const uhr=t=>String(t).slice(11,16);
const kurz=k=>{const d=datum(k),y=d.getFullYear();return`${d.getDate()}. ${MO[d.getMonth()]}${y!==new Date().getFullYear()?' '+y:''}`};
const gross=s=>s[0].toUpperCase()+s.slice(1);
const lang=k=>{const d=datum(k);return`${d.getDate()}. ${MOL[d.getMonth()]} ${d.getFullYear()}`};
const seit=k=>nr(heute())-nr(k);
const tagName=k=>{const n=seit(k);return n===0?'Heute':n===1?'Gestern':`${WT[datum(k).getDay()]}, ${kurz(k)}`};
const vor=k=>{const n=seit(k);return n===0?'heute':n===1?'gestern':n<0?'am '+kurz(k):n<61?`vor ${n} Tagen`:`vor ${Math.round(n/30.4)} Monaten`};
const nb=t=>String(t).replace(/(\d) (?=(?:g|cm|%|°C|Tag|Tage|Tagen|Uhr)(?![a-zäöü]))/g,'$1\u00a0'); // Zahl und Einheit in einer Zeile halten
const tage=n=>n===1?'1 Tag':`${n} Tage`;
const rhythmus=d=>d<=1?'täglich':d===7?'wöchentlich':`alle ${d} Tage`;

/* ---------- Vorgaben (in der App änderbar) ---------- */
// Einzahl, Mehrzahl, Feld in tiere.webp, Aufschrift der Kachel (weiche Trennstelle), Name in Listen, wenn er anders lautet
const KAT={
  mittelmeer:['Mittelmeergrille','Mittelmeergrillen',0,'Mittelmeer\u00adgrille'],steppe:['Steppengrille','Steppengrillen',1,'Steppen\u00adgrille'],
  heimchen:['Heimchen','Heimchen',2],kurzfluegel:['Kurzflügelgrille','Kurzflügelgrillen',3,'Kurzflügel\u00adgrille'],
  schabe:['Dubia-Schabe','Dubia-Schaben',4],schoko:['Schokoschabe','Schokoschaben',5,'Schoko\u00adschabe'],
  heuschrecke:['Wanderheuschrecke','Wanderheuschrecken',6,'Wander\u00adheuschrecke'],wueste:['Wüstenheuschrecke','Wüstenheuschrecken',7,'Wüsten\u00adheuschrecke'],
  zophobas:['Zophobas','Zophobas',8],mehlwurm:['Mehlwurm','Mehlwürmer',9],wachsmade:['Wachsmade','Wachsmaden',10],rosenkaefer:['Rosenkäferlarve','Rosenkäferlarven',11,'Rosenkäfer\u00adlarve'],
  brei:['Portion Fruchtbrei','Portionen Fruchtbrei',13,'Frucht\u00adbrei','Fruchtbrei']}; // zählt in Portionen, nicht als Insekt. Nur bei Arten, die ihn fressen
const ALT={grille:['Grille','Grillen',1]},EIGEN=12; // „Grille“ gab es bis Dezember 2026 ohne Art, alte Einträge behalten sie
const AN=['mittelmeer','steppe','heimchen','schabe','heuschrecke'];
// Gespeicherte Auswahl auf die Arten umstellen und neue Arten neben ihre Verwandten einreihen
function arten(l,a=gecko()){
  l=[...l];
  if(!l.some(f=>f.id==='mittelmeer')){const g=l.findIndex(f=>f.id==='grille'),an=g<0||l[g].on,h=l.find(f=>f.id==='heimchen')||{id:'heimchen',on:true},davor=g<0?0:l.slice(0,g).filter(f=>f.id!=='heimchen').length;
    l=l.filter(f=>f.id!=='grille'&&f.id!=='heimchen');l.splice(davor,0,{id:'mittelmeer',on:an},{id:'steppe',on:an},h,{id:'kurzfluegel',on:false})}
  const k=Object.keys(KAT);k.forEach((id,i)=>{if(l.some(f=>f.id===id))return;if(id==='brei'&&a.brei)return l.unshift({id,on:true});const v=l.findIndex(f=>f.id===k[i-1]);l.splice(v<0?l.length:v+1,0,{id,on:false})});
  return l;
}
const gecko=()=>GECKO.art;
const VORGABE={
  art:'',name:'',sex:'',born:'',goal:{},hush:{},urlaub:{},arzt:'',saved:'',ruf:true,start:true,
  feeders:Object.keys(KAT).map(id=>({id,on:AN.includes(id)})),
  dust:[{id:'ca',n:'Calcium',s:'Ca',d:1},{id:'d3',n:'Calcium + D3',s:'D3',d:7},{id:'mv',n:'Multivitamin',s:'MV',d:14}],
  tasks:[
    {id:'wasser',n:'Wassernäpfe frisch füllen',d:1},
    {id:'futter',n:'Futtertiere versorgen',d:2},
    {id:'scheiben',n:'Scheiben putzen',d:14},
    {id:'regen',n:'Regenanlage, Düsen und Abfluss prüfen',d:30},
    {id:'uvb',n:'UVB-Lampe messen oder tauschen',d:180,note:'Lucky Reptile rät bei der Bright Sun zum Tausch, sobald die UVB-Leistung um mehr als die Hälfte gefallen ist.'}]};
// Solange nichts geändert ist, kommen Futtertiere und Aufgaben von der Geckoart
const vorgabe=(a=gecko())=>({...VORGABE,...(a.futter&&{feeders:[...a.futter,...Object.keys(KAT).filter(id=>!a.futter.includes(id))].map(id=>({id,on:a.futter.includes(id)}))}),
  ...(a.tun&&{tasks:a.tun.map(([id,n,d,note])=>({id,n,d,...(note&&{note})}))})});
// Der Tokeh ruft laut und oft, die anderen sind nur ab und zu zu hören
const TON={ruf:{e:'Ruf',m:'Rufe',hat:'Hat gerufen',mal:'gerufen',war:'gerufen hat',kein:'kein Ruf',mit:'Rufen',gern:'er am liebsten ruft',oft:'desto öfter hat er gerufen',frage:'Ruft er nach dem Mond?',bsp:'Ruf mit sechs Silben'},
  laut:{e:'Laut',m:'Laute',hat:'War zu hören',mal:'zu hören',war:'zu hören war',kein:'nichts zu hören',mit:'Lauten',gern:'er sich am ehesten meldet',oft:'desto öfter war er zu hören',frage:'Meldet er sich nach dem Mond?',bsp:'leises Klicken beim Umsetzen'}};
const ton=()=>gecko().ruf?TON.ruf:TON.laut;
const WIE={pinzette:'mit Pinzette',frei:'frei laufend',napf:'im Napf'};
// Zutrauen, von scheu bis zahm: Knopf, Satz, Symbol
const MUT=[['Verzogen','Hat sich verzogen','hoehle'],['Neugierig','Hat neugierig geschaut','auge'],['Kam näher','Kam näher','tokeh'],['Aß von der Pinzette','Nahm Futter von der Pinzette','herz']];
const KNAPP=4; // Vorrat reicht noch so viele Tage: kommt auf die Tafel

/* ---------- Symbole ---------- */
const SYM={
  futter:'<path d="M8 11.5c0-2 1.6-3 4-3s4 1 4 3v4.2c0 3-1.6 5.3-4 5.3s-4-2.3-4-5.3v-4.2ZM12 9v11.5M9.3 8.4C9.3 6.5 10.3 5.5 12 5.5s2.7 1 2.7 2.9M10 5.5 7.5 2.8M14 5.5l2.5-2.7M8 12 4.5 9.8M16 12l3.5-2.2M8 15.3H4M16 15.3h4M8.7 18.5l-3.2 2.3M15.3 18.5l3.2 2.3"/>',
  verlauf:'<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v3.5M16 3v3.5"/><circle class="v" cx="8.5" cy="14.8" r="1.7"/><circle class="v" cx="14.3" cy="14.8" r="1.7"/>',
  terrarium:'<rect x="3" y="4" width="18" height="16.5" rx="2.5"/><path d="M3 8h18M12 20.5c0-4.500.8-6.8 4.2-8.8M12 16.5c-.4-2.3-1.8-3.9-4.5-4.5"/>',
  tokeh:'<path d="M7 21.5c.6-2-2.5-3-2.5-5.9 0-2.4 1.3-4 2.3-6.8C7.9 5.7 9.2 2.5 12 2.5s4.1 3.2 5.2 6.3c1 2.8 2.3 4.4 2.3 6.8 0 2.9-3.1 3.9-2.5 5.9"/><circle class="v" cx="8.7" cy="10.2" r="1.4"/><circle class="v" cx="15.3" cy="10.2" r="1.4"/>',
  haut:'<path d="M12 7c2 0 3 2 3.7 4.200.7 2 1.5 3 1.5 4.6 0 2.3-1.9 3.7-5.2 3.7s-5.2-1.4-5.2-3.7c0-1.600.8-2.6 1.5-4.6C9 9 10 7 12 7Z"/><path d="M4 19.5c-.6-2.8-.6-4.500.4-7.2C6 7.5 7.5 3.2 12 3.2s6 4.3 7.6 9.1c1 2.7 1 4.400.4 7.2" stroke-dasharray="2.2 2.9"/>',
  kot:'<path d="M5.6 18.2c-2-2.2-1.2-5.3 1.3-7.3 2.9-2.4 6.3-5 8.9-3.7 2.8 1.4 2.5 5 .1 7.5-2.9 3-7.8 6.1-10.3 3.5Z"/><path class="v" d="M14.2 7c.5-1.7 2.3-2.7 4-1.9s2.3 2.9 1.4 4.5c-.6 1.1-1.9 1.9-2.9 1.700.6-1.7-.5-3.7-2.5-4.3Z"/>',
  start:'<rect x="6" y="2.8" width="12" height="18.4" rx="3"/><path class="v" d="M10.3 8.700v6.600l4.900-3.300Z"/>',
  ruf:'<path d="M4 10v4h3l4.5 4V6L7 10H4Z"/><path d="M15 9.3a3.8 3.8 0 0 1 0 5.4M17.7 6.7a7.5 7.5 0 0 1 0 10.6"/>',
  gewicht:'<path d="M5.5 9h13l1.8 11.5H3.7L5.5 9Z"/><path d="M8 9a4 4 0 0 1 8 0M12 9l1.7-2.2"/>',
  laenge:'<rect x="2.5" y="8" width="19" height="8" rx="2"/><path d="M6.5 8v3M10.2 8v4.3M13.8 8v3M17.5 8v4.3"/>',
  klima:'<path d="M9.8 4.7a2.2 2.2 0 0 1 4.4 0v8.5a4.3 4.3 0 1 1-4.4 0V4.7Z"/><path d="M12 9.5v5"/><circle class="v" cx="12" cy="16.8" r="1.9"/>',
  notiz:'<path d="M4 20l1.1-4.2L15.9 5a2.2 2.2 0 0 1 3.1 3.1L8.2 18.9 4 20ZM13.9 7l3.1 3.1"/>',
  aufgaben:'<path d="M3.8 6.6l1.7 1.7 3-3.2M3.8 13.2l1.7 1.7 3-3.2M12.5 6.8h7.7M12.5 13.4h7.7M4.8 19.6h.01M12.5 19.6h7.7"/>',haken:'<path d="M5.5 12.5l4.3 4.3L18.5 8"/>',kiste:'<path d="M4 8.3 12 4l8 4.3v7.9L12 20.5l-8-4.3V8.3Z"/><path d="M4 8.3l8 4.3 8-4.3M12 12.6v7.9"/>',
  pulver:'<path d="M8.3 3.5h7.4l1.3 4.2H7l1.3-4.2ZM7 7.7h10l1 10.3a2.5 2.5 0 0 1-2.5 2.7h-7A2.5 2.5 0 0 1 6 18L7 7.7Z"/><circle class="v" cx="10.2" cy="12.5" r="1.1"/><circle class="v" cx="13.8" cy="12.5" r="1.1"/><circle class="v" cx="12" cy="15.8" r="1.1"/>',
  korb:'<path d="M5 8.5h14l1.2 10.3a2 2 0 0 1-2 2.2H5.8a2 2 0 0 1-2-2.2L5 8.5Z"/><path d="M8.5 11.5V7a3.5 3.5 0 0 1 7 0v4.5"/>',
  hoehle:'<path d="M2.5 19.5h19M4 19.5C4 11.300 7.300 5 12.200 5S20.400 11.300 20.400 19.5"/><path class="v" d="M8 19.5c0-4.300 1.600-6.900 4.200-6.900s4.200 2.600 4.200 6.900Z"/>',
  auge:'<path d="M2.5 12C5 7.7 8.2 5.5 12 5.5s7 2.2 9.5 6.5c-2.5 4.3-5.7 6.5-9.5 6.5S5 16.3 2.5 12Z"/><circle cx="12" cy="12" r="4.3"/><path class="v" d="M12 8.6c1.1 1.2 1.1 5.6 0 6.8-1.1-1.2-1.1-5.6 0-6.8Z"/>',
  herz:'<path d="M12 20.200C5.600 15.800 3.500 12.500 3.500 9.300 3.500 6.600 5.500 4.700 7.900 4.700c1.700 0 3.200 1 4.100 2.600.9-1.600 2.400-2.600 4.100-2.600 2.400 0 4.400 1.900 4.400 4.600 0 3.200-2.100 6.500-8.500 10.900Z"/>',
  foto:'<path d="M4.5 7.5h3L9.1 5h5.8l1.6 2.5h3A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5V9a1.5 1.5 0 0 1 1.5-1.5Z"/><circle cx="12" cy="13.5" r="3.7"/>',
  fahne:'<path d="M6 21V4M6 4.5h12l-2.7 4 2.7 4H6"/>',
  zettel:'<path d="M6 3.5h8.5L19 8v12.5H6V3.5Z"/><path d="M14.2 3.5v4.8H19M9 12.5h7M9 16.2h7"/>',
  wachstum:'<path d="M4 4v16h16.5"/><path d="M7.5 15.5l4-4.5 3 2.5L20 6.5"/>',
  bilanz:'<path d="M5.5 19.5V12M12 19.5v-14M18.5 19.5V15" stroke-width="3.4"/>',
  regler:'<path d="M4 7.5h8.3M17.7 7.5H20M4 16.5h2.3M11.7 16.5H20"/><circle cx="15" cy="7.5" r="2.7"/><circle cx="9" cy="16.5" r="2.7"/>',
  info:'<circle class="k" cx="12" cy="12" r="9"/><path d="M12 11.300v5.200"/><circle class="v" cx="12" cy="7.700" r="1.250"/>',
  achtung:'<circle cx="12" cy="12" r="9"/><path d="M12 7.3v5.7"/><circle class="v" cx="12" cy="16.5" r="1.2"/>',
  links:'<path d="M15 5l-7 7 7 7"/>',rechts:'<path d="M9 5l7 7-7 7"/>',hoch:'<path d="M12 19V5M6 11l6-6 6 6"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',mehr:'<path d="M12 5v14M5 12h14"/>',weniger:'<path d="M5 12h14"/>',
  napf:'<path d="M3.500 11.800h17c0 4.700-3.500 7.900-8.500 7.900s-8.500-3.200-8.500-7.900Z"/><path d="M6.300 11.800C6.900 8.900 9 7.200 12 7.200s5.100 1.700 5.700 4.600M9.500 19.700h5"/>',
  weg:'<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>'};
// Futtertier aus dem Bilderbogen
const art=n=>`<i class="tb" style="--x:${n%4};--y:${n>>2}" aria-hidden="true"><img src="tiere.webp" width="896" height="896" alt="" decoding="sync" draggable="false"></i>`;
const ico=n=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${SYM[n]}</svg>`;
// Erklärungen stehen nicht im Weg, sondern hinter einem kleinen i. Ein Zeilenumbruch im Text wird zum Absatz.
const schicht=h=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="4"/><rect class="v" x="6.300" y="${{o:6.3,m:10.3,b:14.3}[h]}" width="11.400" height="3.400" rx="1.300"/></svg>`; // Terrarium mit der Höhe, um die es geht
const info=(t,x)=>`<button type="button" class="info" data-a="info" data-x="${esc(x)}" aria-expanded="false" aria-label="Erklärung: ${esc(t)}">${ico('info')}</button>`;
const punkt=g=>`<i class="pt" style="--g:${g.toFixed(1)}px"></i>`; // so groß, wie er viel bekommen hat
const ART_={shed:['Häutung','haut'],poop:['Kot','kot'],call:['Ruf','ruf'],mood:['Zutrauen','auge'],weight:['Gewicht','gewicht'],length:['Länge','laenge'],climate:['Klima','klima'],moment:['Foto','foto'],note:['Notiz','notiz'],task:['Aufgabe','haken'],stock:['Vorrat','kiste'],feed:['Fütterung','futter']};

/* ---------- Speicher ---------- */
const fotoBild=(id,rest)=>`<img src="${GERAET.fotos.url(id)}" data-foto="${esc(id)}" ${rest}>`;
const S={months:{},cfg:{},box:[],db:null,as:null,uhr:0,bereit:false,fehler:''};
let E=[],Z=[],ZID=new Set(),TAG=new Map(),C={...VORGABE},artOffen=false; // artOffen: noch keine Geckoart gewählt
const TAFEL='log/tafel';
const LS='tokeh.box';
try{const b=JSON.parse(localStorage.getItem(LS)||'[]');if(Array.isArray(b))S.box=b.filter(o=>o&&typeof o.p==='string'&&o.d)}catch{}
const merken=()=>{try{S.box.length?localStorage.setItem(LS,JSON.stringify(S.box)):localStorage.removeItem(LS)}catch{}};
// Zu welcher Geckoart ein Blatt gehört, steht vor seinem Pfad: krone/log/2026-12. Nur beim Tokeh steht nichts davor
const buch=(id=GECKO.id)=>id==='tokeh'?'':id+'/';
const artVon=p=>/^(log|config)\//.test(p)?'tokeh':p.slice(0,p.indexOf('/'));
const ohne=p=>p.slice(buch(artVon(p)).length);

// Klima in drei Höhen, je Temperatur (t) und Luftfeuchtigkeit (h). Bis Dezember 2026 gab es nur warm, cool und hum:
// Solche Einträge bleiben, wie sie sind, und alte Zielwerte gelten weiter, bis neue gespeichert werden
const HOEHEN=[['o','Oben','oben'],['m','Mitte','in der Mitte'],['b','Bodengrund','am Bodengrund']];
const KLIMA=HOEHEN.flatMap(([h])=>[h+'t',h+'h']),ALTKLIMA=['warm','cool','hum'],ALTZIEL={ot:'warm',bt:'cool',oh:'hum',mh:'hum',bh:'hum'};
const ZAHLEN=['eaten','c','g','cm','add','set','v',...KLIMA,...ALTKLIMA];
const bildId=x=>typeof x==='string'&&/^[\w-]{8,80}$/.test(x)?x:null;
// Aus den Blättern einer Geckoart und allem, was für sie noch vorgemerkt ist: Einträge und Notizen, neueste zuerst, und die geänderten Einstellungen
function auswerten(fuer,months,cfg){
  const docs={};
  for(const[p,m]of Object.entries(months))docs[p]={...(m&&m.e||{})};
  let c={...cfg};
  for(const o of S.box){if(artVon(o.p)!==fuer)continue;const p=ohne(o.p);if(p==='config/app')c={...c,...o.d};else docs[p]={...(docs[p]||{}),...(o.d.e||{})}}
  const t=docs[TAFEL]||{},alle={};delete docs[TAFEL];
  for(const d of Object.values(docs))for(const[id,e]of Object.entries(d))
    if(e&&ART_[e.k]&&/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(e.t)&&(!alle[id]||(e.u||0)>=(alle[id].u||0)))alle[id]=e;
  return{c,zid:new Set(Object.keys(t)),z:Object.entries(t).filter(([,z])=>z&&z.k==='tafel'&&z.n&&ZWECK[z.w]).map(([id,z])=>({...z,id})).sort((x,y)=>x.t<y.t?1:x.t>y.t?-1:x.id<y.id?1:-1),
    e:Object.entries(alle).map(([id,e])=>{const x={...e,id,tag:tagVon(e.t),food:Array.isArray(e.food)?e.food.filter(x=>x&&x.n>0):[],dust:Array.isArray(e.dust)?e.dust:[]};
    for(const k of ZAHLEN)if(x[k]!=null&&typeof x[k]!=='number')x[k]=zahl(x[k]);if(x.k==='moment')x.img=bildId(x.img);return x})
    .sort((a,b)=>a.t<b.t?1:a.t>b.t?-1:a.id<b.id?1:-1)};
}
// Was geändert ist, gilt. Alles andere gibt die Geckoart vor
function einstellungen(c,a=gecko()){const n=vorgabe(a);for(const k of Object.keys(VORGABE))if(c[k]!=null)n[k]=c[k];n.feeders=arten(n.feeders,a);return n}
function rechne(){
  const r=auswerten(GECKO.id,S.months,S.cfg);E=r.e;Z=r.z;ZID=r.zid;C=einstellungen(r.c);artOffen=S.bereit&&!GECKO.gemerkt();
  TAG=new Map();for(const e of E)TAG.has(e.tag)?TAG.get(e.tag).push(e):TAG.set(e.tag,[e]);
  // Der Startbildschirm gilt für die ganze App und nicht je Geckoart. start.js braucht die Antwort, bevor die Datenbank offen ist
  try{const g=localStorage.getItem('tokeh.start');if(g)C.start=g!=='0';else if(r.c.start!=null)localStorage.setItem('tokeh.start',C.start?'1':'0')}catch{}
}
function schreibe(ops,fuer=GECKO.id){S.box.push(...ops.map(o=>({...o,p:buch(fuer)+o.p})));merken();alles();senden()}
const pfad=t=>'log/'+t.slice(0,7);
function sichere(e,alt,fuer){
  const id=alt?alt.id:neueId(),r={...e,u:Date.now()};
  if(!alt){F_.eintrag=id;setTimeout(()=>{if(F_.eintrag===id)F_.eintrag=''},900)}
  if(alt)for(const k in alt)if(!(k in r)&&k!=='id'&&k!=='tag')r[k]=null;
  const ops=[{p:pfad(r.t),d:{e:{[id]:r}}}];
  if(alt&&pfad(alt.t)!==pfad(r.t))ops.push({p:pfad(alt.t),d:{e:{[alt.id]:null}}});
  schreibe(ops,fuer);return id;
}
const roh=e=>{const{id,tag,...r}=e;if(r.k!=='feed'){delete r.food;delete r.dust}return r};
const finde=id=>E.find(e=>e.id===id);
const loesche=e=>schreibe([{p:pfad(e.t),d:{e:{[e.id]:null}}}]);
const zurueckNehmen=id=>()=>{const x=finde(id);x&&loesche(x)};
const einstellen=d=>schreibe([{p:'config/app',d}]);

let laeuft=false,versuch=0,wieder=0,gebeten=false;
async function senden(){
  if(laeuft||!S.db||!S.box.length)return;
  laeuft=true;clearTimeout(wieder);
  try{
    while(S.box.length){
      const p=S.box[0].p,q=ohne(p),meine=S.box.filter(o=>o.p===p),cfg=q==='config/app';
      const d=cfg?Object.assign({},...meine.map(o=>o.d)):{e:Object.assign({},...meine.map(o=>o.d.e))};
      await S.db.doc(p).update(d);
      if(artVon(p)===GECKO.id){if(cfg)S.cfg={...S.cfg,...d};else S.months={...S.months,[q]:{e:{...(S.months[q]&&S.months[q].e||{}),...d.e}}}}
      S.box=S.box.filter(o=>!meine.includes(o));merken();versuch=0;S.fehler='';
    }
    dauerhaft();
  }catch(x){S.fehler=x&&x.code==='quota_exceeded'?'voll':'speichern';wieder=setTimeout(senden,Math.min(60000,3000*2**versuch++))}
  laeuft=false;netz();
}
// Den Browser bitten, diese Daten nicht von sich aus aufzuräumen
function dauerhaft(){if(gebeten||!navigator.storage||!navigator.storage.persist)return;gebeten=true;navigator.storage.persist().catch(()=>{})}
const startbild_=()=>!!(window.STARTBILD&&STARTBILD.an); // deckt es die App noch zu?
async function verbinden(){
  S.db=GERAET.db;S.as=GERAET.fotos;S.uhr=setTimeout(()=>{if(!S.bereit){S.fehler='lesen';netz()}},5000);
  for(let n=0;;n++)try{const id=await einrichten();if(id)GECKO.merke(id);if((id||'tokeh')!==GECKO.id){kleide(id||'tokeh');D.home=entwurf();homeNeu();alles()}break}
    catch{if(S.fehler!=='voll')S.fehler='lesen';netz();await warte(Math.min(60000,1500*2**n))}
  lesen();
}
// Dem aufgeschlagenen Logbuch folgen: Jede Änderung, auch aus einem zweiten Fenster, kommt hier an
let abos=[],lesung=0;
const monate=s=>Object.fromEntries(s.docs.map(d=>['log/'+d.id,d.data()]));
function lesen(){
  const nr_=++lesung,gilt=()=>nr_===lesung;for(const weg of abos)weg();abos=[];
  const abo=(ref,ok,n=0)=>{const weg=ref.onSnapshot(s=>{if(gilt())ok(s)},()=>{weg();if(!gilt())return;S.fehler='lesen';netz();setTimeout(()=>{if(gilt())abo(ref,ok,n+1)},Math.min(60000,1500*2**n))});abos.push(weg)};
  abo(S.db.doc(buch()+'config/app'),s=>{if(s.exists){S.cfg=s.data();alles()}});
  abo(S.db.collection(buch()+'log'),s=>{S.months=monate(s);clearTimeout(S.uhr);const neu=!S.bereit;S.bereit=true;if(S.fehler==='lesen')S.fehler='';alles();if(neu){startbild_()?STARTBILD.bereit():kommt(seite_());artFragen();umsehen()}senden()});
}

/* ---------- Logbücher: für jede Geckoart ein eigenes ---------- */
// Bis Version 12 kannte die App nur den Tokeh, in Version 13 teilten sich alle Geckoarten ein Logbuch. Steht darin auch nur ein Eintrag
// aus der Zeit vor der Auswahl, dann ist es das des Tokeh. Sonst gehört es zu der Geckoart, die dort gewählt war
const AUSWAHL=Date.UTC(2026,11,28,23,20);
const vorAuswahl=([id,e])=>{const t=[e&&e.u,id.length>10?parseInt(id.slice(0,8),36):0].filter(t=>t>15e11&&t<4e12);return t.length?Math.min(...t)<AUSWAHL:!!e}; // die Kennung beginnt mit der Uhrzeit, zu der ein Eintrag entstand
async function leeren(){for(let i=0;i<20&&S.box.length;i++){await senden();if(S.box.length)await warte(50)}if(S.box.length)throw new Error('noch vorgemerkt')}
// Vor dem ersten Lesen: Welche Geckoart ist dran, und liegt alles im richtigen Logbuch? Antwortet mit '', solange nichts gewählt ist
async function einrichten(){
  const c=Object.assign({},(await S.db.doc('config/app').get()).data(),...S.box.filter(o=>o.p==='config/app').map(o=>o.d)),fremd=ARTEN[c.art]&&c.art!=='tokeh'?c.art:'';
  if(GECKO.gemerkt()&&!fremd)return GECKO.gemerkt();
  await leeren();
  const l=await S.db.blaetter(()=>true),log=l.filter(([p])=>artVon(p)==='tokeh').flatMap(([p,d])=>p==='config/app'?[]:Object.entries(d&&d.e||{})),alt=log.some(vorAuswahl);
  if(fremd){
    if(!alt){await S.db.umziehen('',buch(fremd));return fremd}
    const brei=log.some(([,e])=>e&&e.k==='feed'&&(e.food||[]).some(x=>x&&x.f==='brei')); // Version 13 hat ihn beim Ausprobieren dazugestellt
    await S.db.doc('config/app').update({art:null,...(c.feeders&&!brei&&{feeders:c.feeders.filter(f=>f.id!=='brei')})});return'tokeh'}
  if(alt||c.art)return'tokeh';
  // Nichts gemerkt, aber es gibt Logbücher: dann das, in dem zuletzt etwas eingetragen wurde
  const je={};for(const[p,d]of l){const id=artVon(p);if(id!=='tokeh'&&ARTEN[id])je[id]=Math.max(je[id]||0,...Object.values(d&&d.e||{}).map(e=>e&&e.u||0))}
  const zuletzt=Object.entries(je).sort((a,b)=>b[1]-a[1])[0];if(zuletzt)return zuletzt[0];
  return l.length?'':eben=GECKO.wunsch;
}
const aufschlagen=async id=>{const[c,l]=await Promise.all([S.db.doc(buch(id)+'config/app').get(),S.db.collection(buch(id)+'log').get()]);return{cfg:c.data()||{},months:monate(l)}};
// Umblättern zum Logbuch einer anderen Geckoart, x ist sein Inhalt. Eine angefangene Fütterung bleibt bei ihrer Art liegen, bis man zurückkommt
const angefangen={};
// Bei der ersten Wahl (mit) zieht sie mit um
function umschlagen(id,x,mit){
  if(mit)angefangen[id]=D.home;else angefangen[GECKO.id]=D.home,ANDERE[GECKO.id]=kurzbild(E,Z,C);delete ANDERE[id];
  clearTimeout(tzeit);if(tWeg){tWeg.cancel();tWeg=null}$('#toast').hidden=true; // „Rückgängig“ gilt nur für das andere Logbuch
  GECKO.merke(id);S.cfg=x.cfg;S.months=x.months;
  Object.assign(V,{art:'futter',m:heute().slice(0,7),tag:null,f:'alles',q:'',n:60});$('#suche').value='';F_.frisch.clear();for(const k in ort)delete ort[k];
  kleide(id);D.home=angefangen[id]||entwurf();homeNeu();alles();kommt(seite_());lesen();umsehen();
}
// Was vor der ersten Wahl schon eingetragen ist, gehört zu der Geckoart, die dann gewählt wird
async function mitnehmen(id){if(id===GECKO.id)return;await leeren();await S.db.umziehen(buch(),buch(id))}
// Ein kurzer Blick in die anderen Logbücher: wie das Tier heißt, wie viele Einträge es hat und was fällig ist
let ANDERE={};
const kurzbild=(e,z,c)=>({name:c.name.trim(),n:e.length,z:z.length,erst:e.length?e[e.length-1].tag:'',saved:c.saved,dran:c.tasks.filter(a=>{const x=!a.gone&&e.find(x=>x.k==='task'&&x.ref===a.id);return x&&seit(x.tag)>=a.d}).length});
const logbuch=id=>id!==GECKO.id?ANDERE[id]:artOffen?null:kurzbild(E,Z,C);
const logbuecher=()=>[GECKO.id,...Object.keys(ARTEN).filter(id=>id!==GECKO.id)].map(id=>({id,...logbuch(id)})).filter((b,i)=>!i||b.n||b.z||b.name); // das aufgeschlagene zuerst, leere andere nicht
async function umsehen(){
  const id_=GECKO.id;let l;try{l=await S.db.blaetter(p=>artVon(p)!==id_)}catch{return}
  if(id_!==GECKO.id)return;
  const je={};for(const[p,d]of[...l,...S.box.map(o=>[o.p,null])]){const id=artVon(p),q=ohne(p);if(id===id_||!ARTEN[id])continue;const b=je[id]=je[id]||{months:{},cfg:{}};if(d)q==='config/app'?b.cfg=d:b.months[q]=d}
  const neu={};for(const id in je){const r=auswerten(id,je[id].months,je[id].cfg);neu[id]=kurzbild(r.e,r.z,einstellungen(r.c,ARTEN[id]))}
  if(JSON.stringify(neu)===JSON.stringify(ANDERE))return;
  ANDERE=neu;navZeigen();knopfZeigen();if(B&&B.type==='daten')zeigBlatt();if(B&&B.type==='art')artZeilen();
}

/* ---------- Gerät: Hinweise zur Installation, Ablage für den Betrieb ohne Netz ---------- */
const WEB=/^https?:$/.test(location.protocol),ALS_APP=navigator.standalone===true||matchMedia('(display-mode:standalone)').matches;
const gesehen=k=>{try{return!!localStorage.getItem('tokeh.'+k)}catch{return true}};
let ablage=''; // 'laedt', solange noch Dateien fehlen, dann 'fertig'
function netz(){
  const f={lesen:'Der Speicher dieses Geräts antwortet nicht. Neue Einträge sind gemerkt und werden nachgetragen.',
    speichern:'Das Speichern hat gerade nicht geklappt. Der Eintrag ist gemerkt, die App versucht es weiter.',
    voll:'Der Speicher auf diesem Gerät ist voll. Schaff Platz, bevor du weiter einträgst.'}[S.fehler];
  const[t,k]=f?[f]:!WEB?['']:GERAET.ios&&!ALS_APP&&!gesehen('hinweis')?['Tippe in Safari auf Teilen (je nach iOS unter „…“) und dann auf „Zum Home-Bildschirm“. Trag erst in der App von dort etwas ein: Safari speichert getrennt.','hinweis']:
    ALS_APP&&ablage==='laedt'?['Die App wird gerade auf dein Gerät geladen. Lass sie bitte kurz offen.']:
    ALS_APP&&ablage==='fertig'&&!gesehen('abgelegt')?['Fertig: Die App liegt jetzt ganz auf deinem Gerät und braucht kein Internet mehr.','abgelegt']:[''];
  const el=$('#netz');el.hidden=!t;
  setze(el,t?`<span>${esc(t)}</span>${k?`<button type="button" class="rund" data-a="hinweisweg" data-v="${k}" aria-label="Hinweis ausblenden">${ico('x')}</button>`:''}`:'');
}
// iOS beginnt die Seite je nach Version schon unter der Statusleiste und meldet trotzdem einen Abstand: dann nicht doppelt einrücken
function rand(){const hochkant=innerHeight>innerWidth;document.documentElement.style.setProperty('--st',GERAET.ios&&ALS_APP&&hochkant&&Math.max(screen.width,screen.height)-innerHeight>20?'0px':'env(safe-area-inset-top,0px)')}
rand();addEventListener('orientationchange',()=>setTimeout(rand,300));
// Nach der Bildschirmtastatur bleibt iOS manchmal verschoben stehen
if(GERAET.ios)addEventListener('focusout',()=>setTimeout(()=>{if(!document.activeElement||!document.activeElement.matches('input,textarea,select'))scrollTo(0,0)},120));
// Die Tastatur verdeckt unten so viel (h). Das Eingabefenster gleitet darüber, und das Feld bleibt im Bild
const imBild=()=>{const f=document.activeElement;if(f&&f.matches('input,textarea')&&document.documentElement.classList.contains('tippt'))f.scrollIntoView({block:'nearest'})};
function tastatur(h,dauer){const w=document.documentElement,oben=()=>blatt.open?blatt.getBoundingClientRect().top:0,vorher=oben();
  w.style.setProperty('--tastatur',h+'px');w.classList.toggle('tippt',h>0);imBild();
  const weg=vorher-oben();if(Math.abs(weg)>1&&dauer&&!RUHE.matches)blatt.animate([{translate:`0 ${weg}px`},{translate:'0 0'}],{duration:dauer*1000,easing:'cubic-bezier(.38,.7,.125,1)'})}
if(GERAET.ios&&window.visualViewport)visualViewport.addEventListener('resize',()=>{const h=Math.round(innerHeight-visualViewport.height);tastatur(h>120?h:0,.25);if(h>120)scrollTo(0,0)});
addEventListener('focusin',()=>setTimeout(imBild)); // auch beim Sprung ins nächste Feld
// Die Daten liegen nur hier, deshalb ab und zu an eine Sicherung erinnern
const SICHERN_NACH=30;
const ungesichert=b=>b.n>=10&&(b.saved?seit(b.saved)>SICHERN_NACH:seit(b.erst)>14),sicherungFaellig=()=>logbuecher().some(ungesichert);

/* ---------- Auswertung ---------- */
const tier=id=>{const k=KAT[id]||ALT[id],f=C.feeders.find(f=>f.id===id);return k?{id,n:k[0],p:k[1],art:k[2],kurz:k[3]||k[0],liste:k[4]||k[1]}:{id,n:f&&f.n||'Futtertier',p:f&&f.n||'Futtertiere',art:EIGEN,kurz:f&&f.n||'Futtertier',liste:f&&f.n||'Futtertiere'}};
const pulver=id=>C.dust.find(d=>d.id===id)||{id,n:'Pulver',s:'',d:1};
const futterText=l=>l.map(x=>`${x.n} ${x.n===1?tier(x.f).n:tier(x.f).p}`).join(', ');
const fest=t=>t.replace(/(\d) /g,'$1\u00a0'); // Zahl und Tier in einer Zeile halten
const gegeben=e=>summ(e.food,x=>x.n);
const gefressen=e=>e.eaten==null?gegeben(e):Math.min(e.eaten,gegeben(e));
// Fruchtbrei zählt extra: wie viele Portionen und wie viele Insekten er davon gefressen hat
const portionen=e=>summ(e.food,x=>x.f==='brei'?x.n:0),nurBrei=l=>l.length>0&&l.every(x=>x.f==='brei');
const breiGefressen=e=>{const g=gegeben(e);return g?Math.round(portionen(e)*gefressen(e)/g):0},insekten=e=>gefressen(e)-breiGefressen(e);
const mengeText=(n,b)=>n?`${n} ${n===1?'Insekt':'Insekten'}${b?' und Brei':''}`:b?'Fruchtbrei':'';
const letzte=(k,f=()=>true)=>E.find(e=>e.k===k&&f(e));
const gepudert=id=>{const e=letzte('feed',e=>gefressen(e)>0&&e.dust.includes(id));return e&&e.tag};
function pulverStand(x){
  if(x.d<=1)return{t:'jedes Mal'};
  const l=gepudert(x.id);if(!l)return{t:rhythmus(x.d)};
  const n=x.d-seit(l);
  return seit(l)<=0?{t:'heute gegeben',frueh:1}:n>1?{t:`in ${n} Tagen dran`,frueh:1}:n===1?{t:'morgen dran',frueh:1}:n===0?{t:'heute dran',due:1}:{t:`${tage(-n)} überfällig`,due:1};
}
function aufgabeStand(a){
  const e=letzte('task',e=>e.ref===a.id);if(!e)return{t:'noch nicht eingetragen',rest:1e6,teil:0};
  const n=a.d-seit(e.tag),teil=Math.min(1,Math.max(0,seit(e.tag)/a.d));
  if(seit(e.tag)<=0)return{t:'heute erledigt',rest:n,teil:0,done:1};
  return n>1?{t:`in ${n} Tagen`,rest:n,teil}:n===1?{t:'morgen',rest:1,teil}:n===0?{t:'heute dran',rest:0,teil:1,due:1}:{t:`${tage(-n)} überfällig`,rest:n,teil:1,due:1};
}
function vorrat(id){
  let s=null;
  for(let i=E.length-1;i>=0;i--){const e=E[i];
    if(e.k==='stock'&&e.f===id)s=e.set!=null?e.set:(s||0)+(e.add||0);
    else if(e.k==='feed'&&s!=null){const g=gegeben(e);for(const x of e.food)if(x.f===id&&g)s-=x.n*gefressen(e)/g}}
  return s==null?null:Math.max(0,Math.round(s));
}
function verbrauch(id){ // Tiere pro Tag, letzte 14 Tage
  const erst=[...E].reverse().find(e=>e.k==='feed');if(!erst)return 0;
  const fen=Math.min(14,seit(erst.tag)+1);let n=0;
  for(const e of E)if(e.k==='feed'&&seit(e.tag)<fen&&seit(e.tag)>=0){const g=gegeben(e);for(const x of e.food)if(x.f===id&&g)n+=x.n*gefressen(e)/g}
  return n/fen;
}
function bestand(id){const v=vorrat(id);if(v==null)return null;const p=verbrauch(id),r=p>0?Math.floor(v/p):null;return{v,r,knapp:v===0||(r!=null&&r<=KNAPP)}}
// Einkaufsliste: Wird ein gezähltes Futtertier knapp, steht es einmal je Vorrat auf der Tafel. Nach dem Nachkaufen hakt es sich ab.
function einkauf(){
  const ops=[],neu=[];
  for(const f of C.feeders){
    const s=!f.gone&&bestand(f.id),k=s&&letzte('stock',e=>e.f===f.id);if(!k)continue;
    const offen=Z.filter(z=>!z.ok&&z.f===f.id),id='auto'+f.id+k.id;
    if(s.knapp&&!offen.length&&(!ZID.has(id)||F_.nochmal.has(id))){ops.push(notiz(id,{w:'tier',n:tier(f.id).p+' nachkaufen',t:jetzt(),f:f.id,auto:1}));neu.push([id,tier(f.id).p])}
    if(!s.knapp)for(const z of offen)if(z.auto)ops.push(notiz(z.id,{...z,ok:jetzt()}));
  }
  if(ops.length)schreibe(ops);
  return neu;
}
const mass=(k,v)=>de(v)+(k[1]==='t'?' °C':' %');
const klimaText=e=>HOEHEN.map(([h,n])=>[n,[h+'t',h+'h'].filter(k=>e[k]!=null).map(k=>mass(k,e[k])).join(', ')]).filter(x=>x[1]).map(x=>x.join(' '));
// Letzter Messwert zu einem Feld und wie er zum Ziel liegt: '' ohne Ziel, 'im Ziel' oder zum Beispiel 'zu warm'
const zielwert=k=>C.goal[k]||C.goal[ALTZIEL[k]]||[];
function messwert(k){const e=letzte('climate',e=>e[k]!=null);if(!e)return null;const v=e[k],[a,b]=zielwert(k),f=k[1]==='t'?['zu kühl','zu warm']:['zu trocken','zu feucht'],zu=a!=null&&v<a?f[0]:b!=null&&v>b?f[1]:'';
  return{v,tag:e.tag,t:e.t,text:mass(k,v),zu,lage:zu||(a!=null||b!=null?'im Ziel':''),ziel:a!=null&&b!=null?`${de(a)} bis ${mass(k,b)}`:a!=null?'ab '+mass(k,a):b!=null?'bis '+mass(k,b):''}}
function titel(e){switch(e.k){
  case'feed':{const g=gegeben(e),f=gefressen(e),t=futterText(e.food)||'Fütterung';return f===0?t+', nichts gefressen':f<g?`${t}, ${f} gefressen`:t}
  case'weight':return de(e.g)+' g';case'length':return de(e.cm)+' cm lang';
  case'climate':return klimaText(e).join('; ')||[e.warm!=null&&de(e.warm)+' °C warm',e.cool!=null&&de(e.cool)+' °C kühl',e.hum!=null&&de(e.hum)+' % Feuchte'].filter(Boolean).join(', ');
  case'call':return e.c>1?`${e.c}-mal ${ton().mal}`:ton().hat;
  case'mood':return(MUT[e.v]||MUT[1])[1];
  case'moment':return e.n||(e.img?'Foto':'Meilenstein');
  case'task':return e.name||'Aufgabe';
  case'stock':return e.set!=null?`${tier(e.f).liste} gezählt: ${e.set}`:`${e.add} ${tier(e.f).p} nachgekauft`;
  default:return ART_[e.k][0]}}
function unter(e){return e.k==='feed'?[e.dust.length?und(e.dust.map(i=>pulver(i).n)):nurBrei(e.food)?'':'unbestäubt',WIE[e.via]].filter(Boolean).join(', '):{task:'Aufgabe erledigt',weight:'Gewicht',length:'Gesamtlänge',climate:'Klima',stock:'Vorrat',mood:'Zutrauen',moment:e.img?(e.n?'Foto':''):'Meilenstein'}[e.k]||''}
const zeile=e=>{const kl=e.k==='climate'?klimaText(e):[];return`<button type="button" class="row${e.id===F_.eintrag?' frisch':''}" data-a="bearbeiten" data-id="${esc(e.id)}"><span class="bild${e.k==='feed'?' tier':''}">${e.k==='feed'?art(e.food[0]?tier(e.food[0].f).art:EIGEN):e.k==='moment'&&e.img?`${fotoBild(e.img,'alt=""')}`:ico(e.k==='mood'?(MUT[e.v]||MUT[1])[2]:e.k==='moment'?'fahne':ART_[e.k][1])}</span><span><b>${esc(kl.length>1?'Klima':fest(titel(e)))}</b>${kl.length>1?`<small>${kl.map(x=>esc(fest(x))).join('<br>')}</small>`:unter(e)?`<small>${esc(unter(e))}</small>`:''}${e.note?`<small class="no">${esc(e.note)}</small>`:''}</span><time datetime="${esc(e.t)}">${esc(uhr(e.t))}</time></button>`};

/* ---------- Frühwarnung: nur Auffälliges in den eigenen Einträgen, keine Diagnose ---------- */
function hinweise(){
  const l=[],f=E.filter(e=>e.k==='feed'&&gegeben(e)>0&&seit(e.tag)>=0),tageVon=a=>[...new Set(a.map(e=>e.tag))];
  const abstand=t=>Math.max(1,Math.round(median(t.slice(0,8).flatMap((x,i)=>i+1<t.length?[nr(x)-nr(t[i+1])]:[]))));
  const an=tageVon(f.filter(e=>gefressen(e)>0));
  if(an.length>=4){const a=abstand(an),s=seit(an[0]);if(s>=Math.max(a*2,a+2))l.push({id:'pause',i:'futter',t:`Seit ${s} Tagen nichts gefressen`,x:`Sonst liegt etwa ${tage(a)} zwischen zwei Mahlzeiten. Vielleicht fehlt auch nur ein Eintrag.`.replace(/liegt (etwa \d+ Tage)/,'liegen $1')})}
  const rest=a=>{const g=summ(a,gegeben);return g?1-summ(a,gefressen)/g:0};
  if(l.length); // steht schon da, dass er länger nichts gefressen hat
  else if(f.length>=4&&gefressen(f[0])+gefressen(f[1])===0)l.push({id:'nichts',i:'futter',t:'Zweimal nacheinander nichts gefressen',x:`Am ${kurz(f[1].tag)} und am ${kurz(f[0].tag)} blieb alles liegen. Vor einer Häutung kommt das oft vor.`});
  else if(f.length>=10){const a=rest(f.slice(0,4)),b=rest(f.slice(4,18));if(a>=.3&&a-b>=.2)l.push({id:'rest',i:'futter',t:'Er lässt mehr liegen als sonst',x:`Bei den letzten vier Fütterungen blieben ${Math.round(a*100)} % übrig, davor waren es ${Math.round(b*100)} %.`})}
  const g=E.filter(e=>e.k==='weight'&&e.g>0);
  if(g.length>1){const m=g.slice(1).filter(e=>nr(g[0].tag)-nr(e.tag)<=180).reduce((a,e)=>!a||e.g>a.g?e:a,null);if(m&&g[0].g<=m.g*.95)l.push({id:'gewicht',i:'gewicht',t:`${Math.round((1-g[0].g/m.g)*100)} % leichter als am ${kurz(echt(m))}`,x:`Damals waren es ${de(m.g)} g, am ${kurz(echt(g[0]))} noch ${de(g[0].g)} g. Wieg ihn am besten noch einmal, möglichst zur gleichen Tageszeit.`})}
  for(const x of C.dust)if(!x.gone&&x.d>1){const n=tageVon(f.filter(e=>gefressen(e)>0&&e.dust.includes(x.id)&&seit(e.tag)<2*x.d)).length;if(n>=4)l.push({id:'pulver'+x.id,i:'pulver',t:`${x.n} öfter als eingestellt`,x:`In den letzten ${2*x.d} Tagen gab es das an ${n} Tagen, eingestellt ist ${rhythmus(x.d)}. Den Rhythmus änderst du unter ${gecko().reiter}, Einstellungen.`})}
  const k=tageVon(E.filter(e=>e.k==='poop'));if(k.length>=5){const a=abstand(k),s=seit(k[0]);if(s>=Math.max(7,a*3))l.push({id:'kot',i:'kot',t:`Seit ${s} Tagen kein Kot eingetragen`,x:`Sonst trägst du ihn etwa ${a===1?'jeden Tag':`alle ${a} Tage`} ein.`})}
  const n=HOEHEN.flatMap(([h,,wo])=>[h+'t',h+'h'].map(k=>({k,wo,...messwert(k)}))).filter(x=>x.zu&&seit(x.tag)<=2);
  if(n.length)l.push({id:'klima'+n.map(x=>x.k).join(''),i:'klima',t:n.length>1?`Klima: ${n.length} Werte neben dem Ziel`:`${gross(n[0].wo)} ${n[0].zu}: ${n[0].text}`,
    x:n.length>1?n.map(x=>`${gross(x.wo)} ${x.zu}: ${x.text}, Ziel ${x.ziel}.`).join(' '):`Dein Ziel ist ${n[0].ziel}, gemessen ${vor(n[0].tag)}.`});
  return l.filter(h=>{const t=C.hush&&C.hush[h.id];return!t||!/^\d{4}-\d\d-\d\d$/.test(t)||seit(t)>=7||seit(t)<0});
}

/* ---------- Mond: Winkel zur Sonne, 0 = Neumond, 180 = Vollmond (Meeus, Näherung auf etwa eine Stunde genau) ---------- */
function mond(ms){
  const j=(ms/864e5+2440587.5-2451545)/36525,d=297.8501921+445267.1114034*j,m=357.5291092+35999.0502909*j,n=134.9633964+477198.8675055*j,s=x=>Math.sin(x*Math.PI/180);
  return((d+6.289*s(n)-2.1*s(m)+1.274*s(2*d-n)+.658*s(2*d)+.214*s(2*n)+.11*s(d))%360+360)%360;
}
const nacht=k=>{const d=datum(k);d.setHours(23);return+d};
function mondWechsel(k){ // Neumond, Vollmond und Viertel fallen auf genau eine Nacht
  const a=mond(nacht(k)-432e5),b=mond(nacht(k)+432e5);
  return a>b?'Neumond':a<90&&b>=90?'zunehmender Halbmond':a<180&&b>=180?'Vollmond':a<270&&b>=270?'abnehmender Halbmond':'';
}
const mondName=k=>{const w=mond(nacht(k));return mondWechsel(k)||(w<180?'zunehmender Mond':'abnehmender Mond')};
const VIERTEL=[['Neumond',5],['zunehmend',90],['Vollmond',180],['abnehmend',270]];
const viertel=k=>Math.floor(((mond(nacht(k))+45)%360)/90);
function mondBild(w,r=10.5){ // beleuchtete Seite rechts bei zunehmendem Mond, wie am Himmel über Deutschland
  const zu=w<=180,a=zu?w:360-w,c=Math.cos(a*Math.PI/180),rx=(Math.abs(c)*r).toFixed(2);
  return`<svg class="mond" viewBox="0 0 24 24" aria-hidden="true"><circle class="dunkel" cx="12" cy="12" r="${r}"/>${a>8?`<path class="licht"${zu?'':' transform="matrix(-1 0 0 1 24 0)"'} d="M12 ${12-r}A${r} ${r} 0 0 1 12 ${12+r}A${rx} ${r} 0 0 ${c>0?0:1} 12 ${12-r}Z"/>`:''}</svg>`;
}

/* ---------- Himmel über „Füttern“: wie draußen ---------- */
// Wie hoch die Sonne steht, in Grad und auf etwa ein Grad genau. In deutscher Zeit für die Mitte Deutschlands, sonst für die Mitte der Zeitzone
function sonne(ms){
  const j=new Date(ms).getFullYear(),zone=-Math.max(new Date(j,0,1).getTimezoneOffset(),new Date(j,6,1).getTimezoneOffset()),r=Math.PI/180,b=51*r,n=ms/864e5-10957.5,
    g=(357.528+.9856003*n)*r,l=(280.46+.9856474*n+1.915*Math.sin(g)+.02*Math.sin(2*g))*r,e=23.439*r,d=Math.asin(Math.sin(e)*Math.sin(l)),
    w=(280.46062+360.98564737*n+(zone===60?10:zone/4))*r-Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l));
  return{hoch:Math.asin(Math.sin(b)*Math.sin(d)+Math.cos(b)*Math.cos(d)*Math.cos(w))/r,mittag:39+d/r,frueh:Math.sin(w)<0};
}
// Sonnenhöhe, dann die Farben ganz oben, in der Mitte und unten, zuletzt der Schein über dem Horizont. Solange die Sonne zu sehen ist,
// bleibt der Himmel hell genug für dunkle Schrift, danach dunkel genug für helle. Deshalb steht -.8 (Auf- und Untergang) zweimal da
const LUFT=[[-15,0x050d22,0x0b1c42,0x16336a,0x24508f],[-9,0x07132e,0x122a5a,0x1f4076,0x4a6399],[-4,0x10264f,0x1d3f73,0x31517f,0xc58a8c],[-.8,0x18366a,0x25487d,0x2c4a76,0xf0a07a],
  [-.8,0x3a74ab,0x8ab6d8,0xe6d3c4,0xffb87c],[5,0x2f7dbd,0x7cbfea,0xcbe7f4,0xffe3ba],[11,0x2b7fc3,0x74bfee,0xb6e2fa,0xeef9ff],[90,0x2b7fc3,0x74bfee,0xb6e2fa,0xeef9ff]];
const STERNE=(()=>{let s=7;const z=()=>(s=s*16807%2147483647)/2147483647,o=[]; // Breite in Prozent, Höhe in Punkten ab der Statusleiste, Größe, Helligkeit
  while(o.length<56){const x=z()*100,y=z()*172;if(Math.hypot(x*3.9-66,y-46)<48||x<42&&y>90||x>66&&y>106)continue;o.push([x,y,.5+z()*1.1,.35+z()*.6])} // nicht am Mond, nicht hinter der Schrift
  return`<div class="sterne"><svg>${o.slice(9).map(([x,y,r,a])=>`<circle cx="${x.toFixed(1)}%" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" opacity="${a.toFixed(2)}"/>`).join('')}</svg>${o.slice(0,9).map(([x,y],i)=>`<i style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}px;animation-delay:-${(i*1.7).toFixed(1)}s"></i>`).join('')}</div>`})();
const wolke=n=>`<svg class="wolke w${n}" viewBox="0 0 70 42"><linearGradient id="wolke${n}" x2="0" y2="1"><stop class="o" offset=".35"/><stop class="u" offset="1"/></linearGradient><path fill="url(#wolke${n})" d="M13 41a12 12 0 0 1-.6-24A12.500 12.500 0 0 1 27.600 9.500 16.500 16.500 0 0 1 58.600 17.600 12 12 0 0 1 57 41Z"/></svg>`;
function mondGross(w){ // beleuchtete Seite wie bei mondBild, dazu ein Hof und die dunklen Flecken
  const zu=w<=180,a=zu?w:360-w,c=Math.cos(a*Math.PI/180),r=21,form=`transform="${zu?'rotate(20)':'rotate(-20) scale(-1 1)'}" d="M0-${r}A${r} ${r} 0 0 1 0 ${r}A${(Math.abs(c)*r).toFixed(2)} ${r} 0 0 ${c>0?0:1} 0-${r}Z"`;
  return`<svg class="mondgross" viewBox="-44 -44 88 88"><circle class="hof" r="43"/><circle class="hof" r="31"/><circle class="schatten" r="${r}"/>${a>6?`<clipPath id="mondlicht"><path ${form}/></clipPath><path class="licht" ${form}/><g class="flecken" clip-path="url(#mondlicht)"><circle cx="-6" cy="-7" r="5.500"/><circle cx="4" cy="-10" r="3.500"/><circle cx="9" cy="-2" r="3.200"/><circle cx="-10" cy="3" r="5"/><circle cx="0" cy="9" r="2.600"/><circle cx="7" cy="7" r="1.700"/></g>`:''}</svg>`}
let himmelOben=gecko().grund; // Farbe des Himmels ganz oben
function himmelZeigen(){
  const ms=Date.now(),{hoch:a,mittag,frueh}=sonne(ms),z=(v,u=0,b=1)=>Math.min(b,Math.max(u,v)),m=$('#main').style;let i=1;while(i<LUFT.length-1&&LUFT[i][0]<a)i++;
  const u=LUFT[i-1],v=LUFT[i],t=z((a-u[0])/(v[0]-u[0]||1)),f=n=>[16,8,0].map(s=>Math.round((u[n]>>s&255)*(1-t)+(v[n]>>s&255)*t)).join(' '),p=(1-z(a/mittag))*(frueh?-1:1);
  $('#oberteil').classList.toggle('tags',a>-.8);himmelOben=`rgb(${f(1).replace(/ /g,',')})`;
  // Die Sonne zieht einen kleinen Bogen von links nach rechts. Morgens und abends steht sie tiefer und ist oranger
  for(const[k,x]of Object.entries({h0:f(1),h1:f(2),h2:f(3),h3:f(4),sonne:[[255,160,84],[255,226,140]].reduce((x,y)=>x.map((q,k)=>Math.round(q+(y[k]-q)*z(a/9)))).join(' '),
    x:(18+12*p).toFixed(1)+'%',y:Math.round(41+24*Math.abs(p)**1.7)+'px',sterne:z((-a-4)/6).toFixed(2),mond:z((-a-1.5)/4).toFixed(2),wolken:z((a+8)/9).toFixed(2)}))m.setProperty('--'+k,x);
  setze($('#firmament'),(a>-.8?'<i class="sonne"></i>':'')+(a<-4?STERNE:'')+(a<-1.5?mondGross(mond(ms)):'')+(a>-8?wolke(1)+wolke(2)+wolke(3):''));statusfarbe();
}
// Unter der Statusleiste ist es auf „Füttern“ himmelfarben, solange der Himmel zu sehen ist, sonst in der Farbe der Seite. Das gilt auch, wenn das Gerät die Leiste selbst malt
function statusfarbe(){const m=$('meta[name=theme-color]'),da=T.tab==='futter',weg=da&&$('#main').scrollTop>$('#oberteil').offsetHeight-10,f=startbild_()?STARTBILD.oben:da&&!weg?himmelOben:gecko().grund;if(da)$('#v-futter').classList.toggle('himmelweg',weg);if(m.content!==f)m.content=f}
function rufNaechte(){const r=new Map();for(const e of E)if(e.k==='call')r.set(e.tag,(r.get(e.tag)||0)+(e.c||1));return r}
const echt=e=>e.t.slice(0,10); // Kalendertag, für Messungen und Fotos: Nur Nachtleben zählt bis 5 Uhr zum Abend davor
function alterIn(k){ // Alter an einem Tag, „“ wenn kein Schlupf eingetragen ist
  const b=String(C.born||'');if(!/^\d{4}-\d\d/.test(b))return'';const[y,m]=b.split('-').map(Number),[Y,M]=k.split('-').map(Number),n=(Y-y)*12+M-m;
  return n<0?'':n<36?(n===1?'1 Monat':n+' Monate'):Math.floor(n/12)+' Jahre';
}

/* ---------- Zustand der Oberfläche ---------- */
const TABS=[['futter','Füttern'],['verlauf','Verlauf'],['terrarium','Terrarium'],['tokeh','Tokeh']];
const T={tab:'futter',seite:'wachstum',vorher:'',pc:null};
const V={art:'futter',m:heute().slice(0,7),tag:null,f:'alles',q:'',n:60};
const entwurf=(o={})=>({food:{},cur:null,dust:null,ate:'all',part:null,via:null,when:null,note:'',...o});
const D={home:entwurf(),sheet:entwurf()};
let B=null; // offenes Blatt {type,d,alt}
const blatt=$('#blatt');

/* ---------- Eingabe einer Fütterung ---------- */
const taeglich=()=>C.dust.filter(x=>!x.gone&&x.d<=1).map(x=>x.id);
const staub=d=>d.dust||(nurBrei(liste_(d))?[]:taeglich()); // Fertigbrei braucht kein Pulver, wer trotzdem welches gibt, tippt es an
const summe=d=>Object.values(d.food).reduce((a,b)=>a+b,0);
const gefr=d=>{const t=summe(d);return d.ate==='none'?0:d.ate==='part'?Math.min(d.part==null?Math.floor(t/2):d.part,t):t};
const auswahl=d=>[...C.feeders.filter(f=>(f.on&&!f.gone)||d.food[f.id]).map(f=>f.id),...Object.keys(d.food).filter(id=>d.food[id]&&!C.feeders.some(f=>f.id===id))].map(tier);
const liste_=d=>auswahl(d).filter(f=>d.food[f.id]).map(f=>({f:f.id,n:d.food[f.id]}));
function aktuell(d){const a=auswahl(d);if(a.some(f=>f.id===d.cur))return d.cur;const l=letzte('feed',e=>e.food.length);return l&&a.some(f=>f.id===l.food[0].f)?l.food[0].f:a[0]&&a[0].id}
const zielTag=d=>tagVon(zeitOk(d.when)?d.when:jetzt());
// „Wie zuletzt“: steht auf dem großen Knopf, solange nichts gewählt und an dem Tag noch nichts eingetragen ist
function wieder_(d){if(summe(d))return null;const l=letzte('feed',e=>e.food.length);return l&&!(TAG.get(zielTag(d))||[]).some(e=>e.k==='feed')?l:null}
const seg=(akt,wert,opts)=>`<div class="seg">${opts.map(([v,t])=>`<button type="button" data-a="${akt}" data-v="${v}" aria-pressed="${v===(wert||'')}">${t}</button>`).join('')}</div>`;
const wannFeld=d=>`<div class="f" data-p="wann"><span>Wann</span>${seg('wann',d.when?'x':'',[['','Jetzt'],['x','Andere Zeit']])}<input type="datetime-local" data-f="when" aria-label="Datum und Uhrzeit" value="${esc(d.when||'')}" max="${jetzt(new Date(Date.now()+864e5))}"${d.when?'':' hidden'}></div>`;
function formular(n,ohneKnopf){const d=D[n];return`<div class="form" data-form="${n}">
  <div role="group" aria-label="Was gab es?"><div class="frage"><h3>Was gab es?</h3></div><div class="tiles" data-p="tiles"></div></div>
  <div role="group" aria-label="Wie viele?"><div class="frage"><h3 data-p="wv">Wie viele?</h3></div><div class="nums"><button type="button" data-a="dec" aria-label="Eins weniger">${ico('weniger')}</button>${[1,2,3,4,5,6].map(i=>`<button type="button" data-a="num" data-v="${i}"><span>${i}</span></button>`).join('')}<button type="button" data-a="inc" aria-label="Eins mehr">${ico('mehr')}</button></div></div>
  <div role="group" aria-label="Womit bestäubt?"><div class="frage"><h3>Womit bestäubt?</h3></div><div class="dust" data-p="dust"></div><p class="hint" data-p="hint" hidden></p></div>
  <details data-p="mehr"${ohneKnopf&&(B.alt||d.when)?' open':''}><summary>${ico('rechts')}<span>Appetit, Uhrzeit, Notiz</span></summary><div class="mehr">
    <div class="f"><span>Gefressen</span><div data-p="ate"></div><div class="schritt" data-p="teil" hidden><button type="button" data-a="teil" data-v="-1" aria-label="Weniger gefressen">−</button><b data-p="teilt"></b><button type="button" data-a="teil" data-v="1" aria-label="Mehr gefressen">+</button></div></div>
    <div class="f"><span>Wie gegeben</span><div data-p="via"></div></div>
    ${wannFeld(d)}
    <label class="f"><span>Notiz</span><textarea data-f="note" rows="2" placeholder="zum Beispiel: erst zögerlich, dann gierig">${esc(d.note)}</textarea></label>
  </div></details>
  ${ohneKnopf?'':'<div class="cta-w"><button type="button" class="cta" data-a="fuettern" data-p="cta"></button></div>'}</div>`}
function formBauen(n){const w=$(`[data-form="${n}"]`);if(!w)return;const d=D[n],k=$('[data-p=tiles]',w);
  const frisch=setze(k,auswahl(d).map(f=>`<button type="button" class="tile" data-a="kachel" data-v="${esc(f.id)}">${art(f.art)}<span>${esc(f.kurz)}</span><b class="zahl" hidden></b></button>`).join(''));
  setze($('[data-p=dust]',w),C.dust.filter(x=>!x.gone||staub(d).includes(x.id)).map(x=>`<button type="button" class="chip" data-a="pulver" data-v="${esc(x.id)}"><span>${esc(x.n)}</span><small></small></button>`).join(''));
  formZeigen(n);
  if(frisch){const a=$('[aria-pressed=true]',k);if(a&&a.offsetLeft+a.offsetWidth>k.clientWidth)k.scrollLeft=a.offsetLeft-k.clientWidth/2+a.offsetWidth/2}
}
const mitPulver=d=>{const s=staub(d);return s.length?'mit '+und(s.map(i=>pulver(i).n)):nurBrei(liste_(d))?'ohne Pulver':'unbestäubt'};
function formZeigen(n){const w=$(`[data-form="${n}"]`);if(!w)return;const d=D[n],cur=aktuell(d),st=staub(d),z=d.food[cur]||0,ges=summe(d),q=p=>$(`[data-p=${p}]`,w);
  for(const b of $$('.tile',w)){const v=b.dataset.v,k=d.food[v]||0;b.setAttribute('aria-pressed',v===cur);b.classList.toggle('has',k>0);const m=$('.zahl',b);m.hidden=!k;m.textContent=k;b.setAttribute('aria-label',`${tier(v).n}${k?', '+k+' ausgewählt':''}, antippen für eins mehr`)}
  if(cur)q('wv').textContent=`Wie viele ${tier(cur).p}?`;
  for(const b of $$('[data-a=num]',w)){const v=+b.dataset.v;b.classList.toggle('on',v<=z);b.setAttribute('aria-pressed',v===z)}
  let hinweis='';
  for(const b of $$('.chip',w)){const x=pulver(b.dataset.v),s=pulverStand(x),an=st.includes(x.id);b.setAttribute('aria-pressed',an);b.classList.toggle('due',!!s.due);$('small',b).textContent=s.t.replace(/^(in \d+ Tag\w*) dran$/,'$1');
    if(an&&s.frueh&&n==='home')hinweis=`${x.n} gab es ${vor(gepudert(x.id))}, dein Rhythmus ist ${rhythmus(x.d)}.`}
  q('hint').hidden=!hinweis;q('hint').textContent=hinweis;
  gleitend(q('ate'),()=>setze(q('ate'),seg('ate',d.ate,[['all','Alles'],['part','Ein Teil'],['none','Nichts']])));
  q('teil').hidden=d.ate!=='part';q('teilt').textContent=ges?`${gefr(d)} von ${ges} gefressen`:'Erst die Anzahl oben wählen';
  gleitend(q('via'),()=>setze(q('via'),seg('via',d.via,[['pinzette','Pinzette'],['frei','Frei laufend'],['napf','Napf']])));
  if(n!=='home')return;
  const c=q('cta'),alt=wieder_(d),zt=zielTag(d),fuer=zt===heute()?'':` für ${seit(zt)===1?'gestern':tagName(zt)}`;
  c.disabled=!ges&&!alt;c.classList.toggle('wieder',!ges&&!!alt);
  const was=ges?futterText(liste_(d)):alt?futterText(alt.food):'',ohne=!ges&&alt&&nurBrei(alt.food)&&!d.dust,app=d.ate==='none'?', nichts gefressen':d.ate==='part'&&ges?`, ${gefr(d)} gefressen`:'';
  setze(c,was?`<span>${alt?'Wie zuletzt: ':''}${esc(fest(was))}${alt?'':' eintragen'}</span><small>${esc((ohne?'ohne Pulver':mitPulver(d))+app+fuer)}${alt?' eintragen':''}</small>`:'<span>Tier oder Zahl antippen, dann hier eintragen</span>');
  wocheZeigen();
}
function satzZuEintrag(d){return{k:'feed',t:zeitOk(d.when)?d.when.slice(0,16):jetzt(),food:liste_(d),eaten:gefr(d),dust:[...staub(d)],via:d.via||null,note:(d.note||'').trim()||null}}

/* ---------- Kopf mit Zunge ---------- */
const M={an:false};
const warte=ms=>new Promise(r=>setTimeout(r,ms));
function lecken(){const z=$(`#v-${T.tab} .zunge`);if(!z)return;
  if(RUHE.matches){z.classList.add('da');setTimeout(()=>z.classList.remove('da'),900);return}
  z.classList.remove('los');z.getBoundingClientRect();z.classList.add('los')}
// Tipp auf den Kopf: Er ruft. Zu hören ist die eigene Aufnahme, zu jeder Silbe läuft ein Kreis von seiner Schnauze weg, danach züngelt er.
// Steht das iPhone auf lautlos, bleibt es still, und laufende Musik spielt weiter.
const SILBEN=[.06,.16,.28,.38,.5,.62,.74,.86,.98,1.12];
let ruf_=null,ruft=null;
const rufLaden=()=>ruf_=ruf_||gecko().ruf&&fetch('ruf.wav').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(()=>ruf_=null);
async function rufen(b){
  const K=window.AudioContext||window.webkitAudioContext;if(ruft||M.an)return;if(!gecko().ruf||!C.ruf||!K)return lecken();
  const c=ruft=new K(),ende=()=>{if(ruft!==c)return;ruft=null;c.close().catch(()=>{});if(!M.an)lecken()};
  try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
  try{c.resume().catch(()=>{}); // muss gleich beim Tippen geschehen, sonst lässt iOS keinen Ton zu
    const d=await rufLaden(),t=await new Promise((ok,no)=>{const p=c.decodeAudioData(d.slice(0),ok,no);p&&p.catch(no)}),q=c.createBufferSource();
    q.buffer=t;q.connect(c.destination);q.onended=ende;q.start();setTimeout(ende,t.duration*1000+400)}
  catch{return ende()}
  const k=$('span',b),x=1270;
  if(!RUHE.matches&&k.animate){
    $('img',k).animate([{transform:'none'},...SILBEN.flatMap(t=>[{transform:'none',offset:(t*1000-45)/x},{transform:'scale(1.03,.978)',offset:t*1000/x}]),{transform:'none'}],{duration:x});
    for(const t of SILBEN){const s=document.createElement('i');s.className='schall';s.style.animationDelay=t+'s';k.append(s);setTimeout(()=>s.remove(),t*1000+1000)}}
  if(!gesehen('ruf')){try{localStorage.setItem('tokeh.ruf','1')}catch{}melde(`Er ruft! Nichts zu hören? Dann steht dein ${/iPhone/.test(navigator.userAgent)?'iPhone':'Gerät'} auf lautlos.`,null,null,false,['Gut',()=>{},9000])}
}
$$('.kopf').forEach(k=>k.addEventListener('pointerdown',rufLaden,{passive:true}));
function kopfZeigen(){
  if(M.an)return; // erst nach dem Schlucken steht dort „Satt“
  const h=heute(),l=letzte('feed',e=>gefressen(e)>0),he=(TAG.get(h)||[]).filter(e=>e.k==='feed'),satt=!!l&&l.tag===h;
  $('#l0').textContent=!S.bereit?'Moment':satt?'Satt':he.length?'Mag nicht':'Hunger?';
  $('#l1').textContent=!S.bereit?'lädt':satt?`${mengeText(summ(he,insekten),summ(he,breiGefressen))}, ${uhr(l.t)}`:he.length?'ließ alles liegen':l?`zuletzt ${vor(l.tag)}`:'noch kein Futter';
}
// Die eingetragenen Tiere fliegen ihm von unten vor die Nase, er holt sie einzeln mit der Zunge und leckt sich danach das Maul
async function schnapp(start=[]){
  M.an=true;$('#main').scrollTop=0;
  const k=$('#v-futter .kopf'),z=$('.zunge',k),bild=$('img',k),r=bild.getBoundingClientRect(),X=r.left+r.width*gecko().maul-29,Y=r.bottom-29,vorn=Y+r.width*.12,n=Math.min(6,start.length),takt=150;
  if(!n||!bild.animate){M.an=false;kopfZeigen();lecken();return}
  z.classList.remove('los');
  start.slice(0,6).forEach((s,i)=>{const f=document.createElement('div');f.className='fliegt';f.innerHTML=art(s.art);document.body.append(f);
    const x=s.x-29,y=s.y-29,d=i%2?1:-1;
    f.animate([{transform:`translate(${x}px,${y}px) scale(.9)`},{transform:`translate(${x+(X-x)*.6+d*30}px,${y+(vorn-y)*.6}px) scale(.95) rotate(${d*60}deg)`,offset:.5},{transform:`translate(${X}px,${vorn}px) scale(.56) rotate(${d*110}deg)`,opacity:1,offset:.8},{transform:`translate(${X}px,${Y-12}px) scale(.3) rotate(${d*110}deg)`,opacity:0}],{duration:450,delay:i*takt,easing:'cubic-bezier(.4,.1,.7,.8)',fill:'both'});
    setTimeout(()=>f.remove(),470+i*takt)});
  z.animate([{transform:'scaleY(0)'},{transform:'scaleY(1.06)',offset:.45},{transform:'scaleY(0)'}],{duration:takt,iterations:n,delay:360-takt*.45,easing:'ease-out'});
  await warte(450+(n-1)*takt);
  M.an=false;kopfZeigen();
  bild.animate([{transform:'none'},{transform:'scale(1.03,.97)'},{transform:'none'}],{duration:190});
  await warte(160);if(!M.an)lecken();
}

/* ---------- Rumpf am Ende der Seite ---------- */
// Er wedelt, sobald er ins Bild kommt, und noch einmal bei jedem Tipp
// Ohne eigenes Bild für den Schwanz schwingt der ganze Rumpf ein wenig mit
function wedeln(){const mit=gecko().schwanz,s=$(mit?'.schwanz':'.rumpf span');if(RUHE.matches||!s.animate)return;if(s._a)s._a.cancel();
  s._a=s.animate([0,4,-3.4,2.6,-1.6,.7,0].map(w=>({transform:`rotate(${mit?w:w*.42}deg)`})),{duration:1700,easing:'ease-in-out'})}
if(window.IntersectionObserver)new IntersectionObserver(l=>{if(l.some(e=>e.isIntersecting))wedeln()},{threshold:.7}).observe($('.rumpf'));

/* ---------- Ansicht: Füttern ---------- */
function tagSumme(k){const l=(TAG.get(k)||[]).filter(e=>e.k==='feed'),s=new Set();let g=0,f=0,p=0,b=0;for(const e of l){g+=gegeben(e)-portionen(e);f+=insekten(e);p+=portionen(e);b+=breiGefressen(e);if(gefressen(e)>0)e.dust.forEach(x=>s.add(x))}
  return{l,g,f,p,b,staub:[...C.dust.filter(x=>s.has(x.id)&&x.d>1).map(x=>x.s||x.n.slice(0,2)),...(p&&g?['Brei']:[])],text:l.length?l.map(titel).join('; ')+(s.size?', bestäubt mit '+und([...s].map(i=>pulver(i).n)):''):'keine Fütterung'}}
// Im Punkt steht, wie viele Insekten es waren. Gab es nur Brei, steht dort eine Schale
const wert_=(s,vor_,brei_,neu_)=>{const n=s.f+vor_,g=s.g+vor_,p=s.p+brei_,leer=g?!n:!(s.b+brei_);return`<span class="wert_${!g&&!p?' nix':leer?' no':''}${vor_||brei_?' vor':''}${neu_?' neu':''}">${g?punkt(22+Math.min(g,8)*1.7)+`<span>${n}</span>`:p?punkt(29)+`<span>${ico('napf')}</span>`:''}</span>`};
let neu={tag:''};
function wocheZeigen(){
  const h=heute(),portion=D.home.food.brei||0,geplant=summe(D.home)-portion,ziel=zielTag(D.home);
  setze($('#woche'),Array.from({length:7},(_,i)=>{
    const k=plus(h,i-6),s=tagSumme(k),heut=i===6,w=datum(k).getDay();
    return`<button type="button" class="tag${heut?' heute':''}" style="--i:${i}" data-a="tag" data-v="${k}" aria-label="${heut?'Heute':WTL[w]+', '+kurz(k)}: ${esc(s.text)}"><span>${heut?'Heute':WT[w]}</span>${wert_(s,k===ziel?geplant:0,k===ziel?portion:0,k===neu.tag)}<small>${esc(s.staub.slice(0,2).join(' '))}</small></button>`}).join(''));
}
// Drei Ringe für heute. Geschlossen heißt: erledigt. Das Gerüst bleibt stehen, damit die Ringe von einem Stand zum nächsten wachsen
const RINGE=[['futter','Futter'],['klima','Klima'],['aufgaben','Aufgaben']];
function ringStand(){ // je Ring: wie voll (0 bis 1), was darunter steht, ob es drängt, ob er blass ist
  const l=letzte('feed',e=>gefressen(e)>0),he=(TAG.get(heute())||[]).filter(e=>e.k==='feed'),n=summ(he,insekten),br=summ(he,breiGefressen),alle=gewohnt().alle,r=l?alle-seit(l.tag):0;
  const w=KLIMA.map(messwert).filter(Boolean),z=w.filter(x=>x.lage),d=w.filter(x=>x.zu),t=w.map(x=>x.tag).sort().pop(),alt=t&&seit(t)>7;
  const a=C.tasks.filter(a=>!a.gone).map(aufgabeStand),o=a.filter(x=>x.due).length,nie=a.filter(x=>x.rest===1e6).length;
  if(!S.bereit)return[[0,'lädt'],[0,'lädt'],[0,'lädt']];
  return[n?[1,br?`${n} + Brei`:mengeText(n)]:br?[1,'Fruchtbrei']:he.length?[0,'mag nicht']:!l?[0,'noch nichts']:r>0?[Math.min(1,r/alle),r>1?`in ${r} Tagen`:'morgen dran']:[0,'heute dran',1],
    !w.length?[0,'noch offen']:!z.length?[Math.max(.04,1-seit(t)/7),vor(t),0,alt]:[1-d.length/z.length,alt?vor(t):!d.length?'alles im Ziel':d.length>1?d.length+' daneben':d[0].zu,!alt&&d.length,alt],
    !a.length||nie===a.length?[0,a.length?'noch offen':'keine']:[1-o/a.length,o?o+' offen':nie?'nichts fällig':'alles erledigt',o]];
}
function ringeZeigen(){
  const el=$('#ringe');
  if(!el.firstChild)el.innerHTML=RINGE.map(([v,t])=>`<button type="button" class="reif ${v}_" data-a="reif" data-v="${v}"><span><svg class="r" viewBox="0 0 60 60" aria-hidden="true"><circle class="bahn" cx="30" cy="30" r="26"/><circle class="voll" cx="30" cy="30" r="26" pathLength="100"/></svg>${ico(v)}</span><b>${t}</b><small></small></button>`).join('')+
    info('Drei Ringe für heute','*Futter:* voll, wenn er heute gefressen hat. Dann leert sich der Ring, bis er wieder dran ist. Den Abstand rechnet die App aus deinen letzten Fütterungen.\n*Klima:* wie viele der letzten Messwerte im Ziel liegen. Ohne Zielwerte zeigt der Ring, wie frisch die Messung ist.\n*Aufgaben:* wie viele gerade nicht fällig sind.\nTipp auf einen Ring, um dorthin zu springen.');
  ringStand().forEach(([teil,t,eilt,blass],i)=>{const b=$$('.reif',el)[i],v=Math.round(teil*100),k=$('.voll',b);
    if(v===100&&b._v>=0&&b._v<100)regt($('span',b),[{transform:'none'},{transform:'none',offset:.45},{transform:'scale(1.16)',offset:.68},{transform:'none'}],900);
    b._v=S.bereit?v:-1;k.style.strokeDasharray=v+' 100';k.style.opacity=v?1:0;b.classList.toggle('eilt',!!eilt);b.classList.toggle('blass',!!blass);$('small',b).textContent=t;b.setAttribute('aria-label',`${RINGE[i][1]}: ${t}`)});
}
const monatPlus=(vm,n)=>{const[y,m]=vm.split('-').map(Number);return tagKey(new Date(y,m-1+n,1,12)).slice(0,7)};
const monatName=vm=>{const[y,m]=vm.split('-').map(Number);return`${MOL[m-1]}${y===new Date().getFullYear()?'':` <small>${y}</small>`}`};
function monatHtml(vm){ // die Tage eines Monats, vorn mit Lücken bis zum richtigen Wochentag
  const[y,m]=vm.split('-').map(Number),h=heute(),r=V.art==='rufe'&&rufNaechte();
  return'<span></span>'.repeat((new Date(y,m-1,1,12).getDay()+6)%7)+Array.from({length:new Date(y,m,0).getDate()},(_,i)=>{const k=`${vm}-${p2(i+1)}`,kopf=c=>`<button type="button" style="--i:${i}" data-a="kaltag" data-v="${k}" class="${k===h?'heute':''}${c}" aria-pressed="${V.tag===k}"`;
    if(r){const n=r.get(k)||0;return`${kopf(n?' ja':'')}${k>h?' disabled':''} aria-label="${i+1}. ${MOL[m-1]}: ${n?`${n}-mal ${ton().mal}`:ton().kein}, ${mondName(k)}"><span class="d">${i+1}</span>${mondBild(mond(nacht(k)))}<small>${n||''}</small></button>`}
    const s=tagSumme(k);
    return`${kopf('')}${k>h?' disabled':''} aria-label="${i+1}. ${MOL[m-1]}: ${esc(s.text)}"><span class="d">${i+1}</span><span class="m${(s.g?!s.f:s.p&&!s.b)?' no':''}">${s.g?punkt(19+Math.min(s.g,8)*1.15)+`<span>${s.f||0}</span>`:s.p?punkt(24)+`<span>${ico('napf')}</span>`:''}</span><small>${esc(s.staub.slice(0,2).join(' '))}</small></button>`}).join('');
}
const ANSICHT={
  futter(){himmelZeigen();kopfZeigen();formBauen('home');wocheZeigen();ringeZeigen();
    const w=hinweise();setze($('#hinweise'),(artOffen?`<button type="button" class="warn" data-a="blatt" data-v="art">${ico('tokeh')}<span>Welche Geckoart hast du? Damit ändern sich Farben und Bilder.</span>${ico('rechts')}</button>`:'')+(w.length?`<button type="button" class="warn" data-a="blatt" data-v="hinweise">${ico('achtung')}<span>${esc(w[0].t)}${w.length>1?` und ${w.length-1} ${w.length===2?'weiterer Hinweis':'weitere Hinweise'}`:''}</span>${ico('rechts')}</button>`:S.bereit&&!E.length&&!Z.length?`<button type="button" class="warn mit" data-a="blatt" data-v="daten">${ico('kiste')}<span>Schon Einträge? Hier liest du deine Sicherung ein.</span>${ico('rechts')}</button>`:''));
    const l=E.slice(0,5);setze($('#neu'),l.length?l.map(e=>zeile(e).replace('</time>',seit(e.tag)?`<br>${esc(seit(e.tag)===1?'gestern':kurz(['weight','length','moment'].includes(e.k)?echt(e):e.tag))}</time>`:'</time>')).join(''):`<p class="mute leer">${S.bereit?'Noch nichts eingetragen. Tipp oben ein Futtertier an, dann auf den großen Knopf.':'Einträge werden geladen.'}</p>`)},

  verlauf(){
    const h=heute(),nachts=V.art==='rufe',r=rufNaechte();
    setze($('#mon'),monatName(V.m));$('#vor').disabled=V.m>=h.slice(0,7);$('#vor').style.opacity=$('#vor').disabled?.3:1;
    $('#monat').classList.toggle('nacht',nachts);
    setze($('#kal'),monatHtml(V.m));
    const kz=C.dust.filter(x=>!x.gone&&x.d>1&&x.s).map(x=>`${x.s}\u00a0=\u00a0${x.n}`);
    let voll='';if(nachts)for(let i=0;i<31&&!voll;i++)if(mondWechsel(plus(h,i))==='Vollmond')voll=i?`Nächster Vollmond: ${kurz(plus(h,i))}`:'Heute Nacht ist Vollmond.';
    gleitend($('#kalart'),()=>setze($('#kalart'),(gecko().tags?'<h2>Futter im Kalender</h2>':seg('kalart',V.art,[['futter','Futter'],['rufe',ton().m+' und Mond']]))+info('Kalender',nachts?`Die Zahl unter dem Mond zeigt, wie oft er in der Nacht ${ton().war}.\nEinen ${ton().e} trägst du unter „Füttern“ mit einem Tipp auf „${ton().e}“ ein.\nWisch zur Seite, um den Monat zu wechseln.`:
      `Die Zahl im Punkt zeigt, wie viele Insekten er gefressen hat.${gecko().brei?' Eine Schale heißt: Es gab nur Fruchtbrei.':''}${kz.length?` Darunter steht das Pulver: ${kz.join(', ')}.`:''}\nBis ${WECHSEL} Uhr früh zählt alles zum Abend davor.\nTipp auf einen Tag, um ihn anzusehen oder etwas nachzutragen. Wisch zur Seite, um den Monat zu wechseln.\nIn der Liste darunter löschst du einen Eintrag, indem du ihn nach links ziehst und auf „Löschen“ tippst.`)));
    $('#legende').textContent=voll;
    setze($('#muster'),nachts?rufMuster(r):'');
    setze($('#filter'),FILTER.map(([v,t])=>`<button type="button" data-a="filter" data-v="${v}" aria-pressed="${V.f===v&&!V.tag}">${v==='call'?ton().m:t}</button>`).join(''));
    listeZeigen()},

  terrarium(){
    const auf=C.tasks.filter(a=>!a.gone).map(a=>({a,s:aufgabeStand(a)})).sort((x,y)=>x.s.rest-y.s.rest),U=2*Math.PI*21;
    const kl=E.filter(e=>e.k==='climate'),mess=k=>kl.filter(e=>e[k]!=null),alt=!kl.some(e=>klimaText(e).length)&&kl[0];
    // Eine Schicht je Höhe, wie sie im Terrarium übereinanderliegen. Ist ein Wert älter als der andere, steht sein Tag dabei
    const hoehe=([h,n])=>{const w=[messwert(h+'t'),messwert(h+'h')],tag=w.filter(Boolean).map(x=>x.tag).sort().pop(),neben=x=>[x.zu?`<em>${x.zu}</em>`:x.lage,x.tag!==tag&&vor(x.tag)].filter(Boolean).join(', ');
      return`<button type="button" class="hoehe" data-a="klima" data-v="${h}" aria-label="${esc(`${n}: ${tag?w.map((x,i)=>x&&`${i?'Luftfeuchtigkeit':'Temperatur'} ${x.text}${x.lage?' '+x.lage:''}`).filter(Boolean).join(', ')+', '+vor(tag):'noch nichts gemessen'}. Messwerte eintragen`)}"><span><b>${n}</b><small>${tag?vor(tag):'noch offen'}</small></span>${!tag?ico('mehr'):w.map(x=>x?`<span class="mw"><b>${esc(x.text)}</b>${neben(x)?`<small>${neben(x)}</small>`:''}</span>`:'<span></span>').join('')}</button>`};
    const tiere=[...C.feeders.filter(f=>f.on&&!f.gone&&f.id!=='brei').map(f=>f.id),...Object.keys(ALT).filter(id=>vorrat(id)),...C.feeders.filter(f=>(!f.on||f.gone)&&vorrat(f.id)).map(f=>f.id)].map(tier);
    setze($('#terra'),`<div class="inner"><div class="block" style="padding-top:4px"><header><h2>Aufgaben</h2><button type="button" class="link" data-a="blatt" data-v="aufgabe">Neue Aufgabe</button>${info('Aufgaben','Tipp auf den Haken, wenn es erledigt ist. Der Ring füllt sich, bis die Aufgabe wieder dran ist.\nTipp auf den Namen, um eine Aufgabe zu ändern.')}</header><div class="karte himmel zeilen vorn">
      ${auf.map(({a,s})=>`<div class="aufg${s.due?' due':''}"><button type="button" data-a="aufgabe" data-id="${esc(a.id)}"><b>${esc(a.n)}</b><small>${s.due?`<em>${esc(s.t)}</em>`:esc(s.t)}, ${esc(rhythmus(a.d))}</small></button><button type="button" class="ring${s.done?' done':''}${a.id===F_.getan?' frisch':''}" data-a="erledigt" data-id="${esc(a.id)}" aria-label="${esc(a.n)}: als erledigt eintragen"><svg class="r" viewBox="0 0 46 46" aria-hidden="true"><circle class="bahn" cx="23" cy="23" r="21"/>${s.teil&&!s.done?`<circle class="voll" cx="23" cy="23" r="21" stroke-dasharray="${(U*s.teil).toFixed(1)} ${U.toFixed(1)}"/>`:''}</svg>${ico('haken')}</button></div>`).join('')||'<p class="mute leer">Noch keine Aufgaben</p>'}</div>
      <div class="klettert">${geckoBild('klettert')}</div></div></div>
      <div class="inner"><div class="block"><header><h2>Futtertiere im Vorrat</h2><button type="button" class="link" data-a="blatt" data-v="vorrat">Eintragen</button>${info('Futtertiere im Vorrat',`Einmal zählen genügt, jede Fütterung zieht danach ab. Reicht es nur noch ${KNAPP} Tage, kommt das Tier von allein auf die Tafel.`)}</header><div class="karte zeilen">
      ${tiere.map(f=>{const s=bestand(f.id);return`<button type="button" class="row${s&&s.knapp?' due':''}" data-a="vorrat" data-v="${esc(f.id)}"><span class="bild tier">${art(f.art)}</span><span><b>${esc(f.liste)}</b><small>${!s?'noch nicht gezählt':s.v===0?'leer':s.r==null?'da':s.r>60?'reicht über 60 Tage':s.r<1?'reicht nur noch heute':`reicht noch etwa ${tage(s.r)}`}${s&&s.knapp&&Z.some(z=>!z.ok&&z.f===f.id)?', steht auf der Tafel':''}</small></span><span class="wert">${s?`<b>${s.v}</b>`:''}</span></button>`}).join('')}</div></div>
      <div class="block" id="klima"><header><h2>Klima</h2><button type="button" class="link" data-a="blatt" data-v="ziele">Zielwerte</button>${info('Klima','Miss oben, in der Mitte und am Bodengrund. Tipp auf eine Höhe, um Werte einzutragen. Es müssen nicht alle auf einmal sein.\nAb dem zweiten Eintrag siehst du hier den Verlauf.\nMit Zielwerten meldet sich die App, wenn ein Messwert danebenliegt.')}</header><div class="karte">
      <div class="hoehen"><div class="spk" aria-hidden="true"><span></span><span>Temperatur</span><span>Luft­feuchtigkeit</span></div>${HOEHEN.map(hoehe).join('')}</div>
      ${alt?`<p class="mute oben">${esc(gross(vor(alt.tag)))} noch ohne Höhe gemessen: ${esc(nb(titel(alt)))}</p>`:''}
      <div class="btns oben"><button type="button" class="btn" data-a="blatt" data-v="climate">${ico('mehr')}Messwerte</button></div>
      <div id="kltemp"></div><div id="klhum"></div></div></div></div>`);
    // Linien: oben die Farbe der Futterpunkte, Mitte fast weiß, Boden der Grundton. Die Zielfläche gibt es nur, wenn für alle drei Höhen dasselbe gilt
    for(const[q,f,t_,u]of[['t','#kltemp','Temperatur in °C',' °C'],['h','#klhum','Luftfeuchtigkeit in %',' %']]){const z=HOEHEN.map(([h])=>zielwert(h+q)),gleich=z.every(x=>x[0]!=null&&x[1]!=null&&x+''===z[0]+'');
      linie($(f),t_,HOEHEN.some(([h])=>mess(h+q).length>1)?[['o','Oben','var(--koralle)'],['m','Mitte','var(--n9)'],['b','Boden','var(--n6)']].map(([h,n,c])=>({n,c,p:mess(h+q).slice(0,40).reverse().map(e=>[+datum(e.t),e[h+q]])})):[],u,{band:gleich?z[0]:null})}
  },

  tokeh(){kopfTokeh();tokehZeigen()},
  mehr(){const s=SEITE[T.seite]||SEITE.wachstum;$('#mehr-t').textContent=s.t;setze($('#mehr-i'),s.i?info(s.t,s.i()):'');setze($('#mehr'),s.h());s.nach&&s.nach()},
  tafel(){zweckeZeigen();notizenZeigen()}
};

/* ---------- Rufe nach dem Mond ---------- */
function rufMuster(r){
  const l=[...r.keys()].sort();if(!l.length)return'';
  const v=VIERTEL.map(()=>[0,0]);for(let k=l[0],h=heute();k<=h;k=plus(k,1)){const q=viertel(k);v[q][1]++;if(r.has(k))v[q][0]++}
  const mx=Math.max(...v.map(([a,b])=>b?a/b:0)),monate=[];for(let d=datum(l[0].slice(0,7)+'-01');tagKey(d).slice(0,7)<=heute().slice(0,7);d.setMonth(d.getMonth()+1))monate.push(tagKey(d).slice(0,7));
  const jahr=monate.slice(-12);
  return`<div class="block"><header><h2>${ton().frage}</h2>${info(ton().frage,l.length<5?`Ab fünf Nächten mit ${ton().mit} siehst du hier, bei welchem Mond ${ton().gern}.`:`Rechts steht, in wie vielen Nächten er bei diesem Mond ${ton().war}. Gezählt wird seit dem ${lang(l[0])}.`)}</header><div class="karte">${l.length<5?`<p class="fehlt">${Array.from({length:5},(_,i)=>mondBild(i<l.length?180:0)).join('')}<span>${l.length} von 5 Nächten</span></p>`:
    `<div class="phasen">${VIERTEL.map(([n,w],i)=>`<div>${mondBild(w,10)}<span>${n}</span><i style="--w:${v[i][1]?Math.max(v[i][0]?4:0,v[i][0]/v[i][1]/mx*100):0}%"></i><b>${v[i][0]} von ${v[i][1]}</b></div>`).join('')}</div>`}</div></div>
    ${jahr.length>1&&l.length>4?`<div class="block"><header><h2>${ton().m} übers Jahr</h2>${info(ton().m+' übers Jahr',`Je heller das Feld, ${ton().oft}. Umrandet sind die Vollmondnächte.`)}</header><div class="karte"><div class="jahr">${jahr.map(m=>{const[y,q]=m.split('-').map(Number),n=new Date(y,q,0).getDate();return`<div><span>${MO[q-1]}</span>${Array.from({length:31},(_,i)=>{if(i>=n)return'<i class="x"></i>';const k=`${m}-${p2(i+1)}`,c=r.get(k)||0;return`<i class="${c?'r'+Math.min(3,c):''}${mondWechsel(k)==='Vollmond'?' voll':''}"></i>`}).join('')}</div>`}).join('')}</div></div></div>`:''}`;
}

/* ---------- Tafel: Besorgungen und Erledigungen ---------- */
const ZWECK={tier:['Fürs Tier besorgen','Fürs Tier<br>besorgen','tokeh'],kauf:['Besorgen','Besorgen','korb'],tun:['Erledigen','Erledigen','haken']};
const F_={w:'tier',neu:'',eintrag:'',getan:'',frisch:new Set(),nochmal:new Set()}; // zuletzt gewählter Zweck, eben Angeschriebenes, eben Abgehaktes, nach „Rückgängig“ wieder erlaubt
try{const w=localStorage.getItem('tokeh.zweck');if(ZWECK[w])F_.w=w}catch{}
const notiz=(id,z)=>({p:TAFEL,d:{e:{[id]:z?{k:'tafel',w:z.w,n:z.n,t:z.t,ok:z.ok||null,u:Date.now(),...(z.f?{f:z.f,auto:z.auto||null}:{})}:null}}});
const zettel=()=>$('#zettel').value.trim();
function zweckeZeigen(){
  setze($('#zwecke'),Object.entries(ZWECK).map(([w,[,t,i]])=>`<button type="button" class="${w}_" data-a="zweck" data-v="${w}" aria-pressed="${w===F_.w}">${ico(i)}<span>${t}</span></button>`).join(''));
  $('#zwecke').classList.toggle('bereit',!!zettel());
}
function zweckMerken(w){F_.w=w;try{localStorage.setItem('tokeh.zweck',w)}catch{}}
function anschreiben(w){const n=zettel();zweckMerken(w);if(!n){zweckeZeigen();return $('#zettel').focus()}
  const id=neueId();$('#zettel').value='';F_.neu=id;setTimeout(()=>{if(F_.neu===id)F_.neu=''},900);schreibe([notiz(id,{w,n,t:jetzt()})])}
function notizenZeigen(){
  const da=Z.filter(z=>!z.ok||F_.frisch.has(z.id)),weg=Z.filter(z=>z.ok&&!F_.frisch.has(z.id)),fertig_=Z.filter(z=>z.ok).length;
  const dazu=z=>{if(!z.f||z.ok)return'';const s=bestand(z.f);return s?`<small>${s.v===0?'keine mehr da':`noch ${s.v} da`}${s.r!=null&&s.v?`, reicht ${s.r<1?'nur noch heute':'etwa '+tage(s.r)}`:''}</small>`:''};
  const zeig=z=>`<div class="notiz ${z.w}_${z.ok?' weg':''}${z.id===F_.neu?' neu':''}"><button type="button" class="kreis" data-a="abhaken" data-id="${esc(z.id)}" aria-pressed="${!!z.ok}" aria-label="Erledigt: ${esc(z.n)}">${ico('haken')}</button><button type="button" class="zt" data-a="notiz" data-id="${esc(z.id)}"><span>${esc(z.n)}</span>${dazu(z)}</button></div>`;
  setze($('#notizen'),Object.entries(ZWECK).map(([w,[t,,i]])=>{const l=da.filter(z=>z.w===w);return l.length?`<section class="gruppe ${w}_"><h2>${ico(i)}${t}</h2>${l.map(zeig).join('')}</section>`:''}).join('')+
    (weg.length?`<section class="gruppe"><h2>Erledigt</h2>${weg.map(zeig).join('')}</section>`:'')+
    (Z.length?'':`<p class="leertafel">${S.bereit?'Noch nichts notiert':'Die Tafel wird geladen.'}</p>`)+
    (fertig_?`<button type="button" class="wischen" data-a="wischen">${ico('weg')}Erledigte löschen</button>`:''));
}
// Auf dem Tafelknopf steht, wie viele Notizen offen sind, auf dem Knopf „Geckoart“, wie viele Aufgaben bei den anderen Geckos fällig sind
function knopfZeigen(){const n=Z.filter(z=>!z.ok).length,m=summ(Object.values(ANDERE),b=>b.dran);
  for(const b of $$('.tafelknopf')){const wo=b.dataset.a==='tafel',k=wo?n:m,z=$('b',b);z.hidden=!k;z.textContent=k;
    b.setAttribute('aria-label',wo?`Tafel öffnen, ${n?`${n===1?'1 Notiz':n+' Notizen'} offen`:'nichts notiert'}`:`Geckoart wechseln${m?`, bei anderen Geckos ${m===1?'ist 1 Aufgabe':`sind ${m} Aufgaben`} fällig`:''}`)}}

/* ---------- Liste im Verlauf ---------- */
const FILTER=[['alles','Alles'],['feed','Futter'],['mood','Zutrauen'],['call','Rufe'],['shed','Häutung'],['poop','Kot'],['moment','Fotos'],['mass','Gewicht und Länge'],['climate','Klima'],['task','Aufgaben'],['stock','Vorrat'],['note','Notizen']];
const passt=(e,f)=>f==='alles'||(f==='mass'?e.k==='weight'||e.k==='length':f==='note'?e.k==='note'||!!e.note:e.k===f);
const suchtext=e=>[titel(e),unter(e),e.note,ART_[e.k][0]].join(' ').toLowerCase();
function listeZeigen(){
  const q=V.q.trim().toLowerCase(),monat=!V.tag&&V.f==='alles'&&!q;
  const l=V.tag?TAG.get(V.tag)||[]:monat?E.filter(e=>e.tag.startsWith(V.m)):E.filter(e=>passt(e,V.f)&&(!q||suchtext(e).includes(q)));
  let out='',tag='';
  for(const e of l.slice(0,V.n)){if(e.tag!==tag){if(tag)out+='</div>';tag=e.tag;out+=`<p class="tagk">${esc(tagName(tag))}</p><div class="karte zeilen">`}out+=zeile(e)}
  if(tag)out+='</div>';
  if(V.tag&&!l.length)out+=`<p class="tagk">${esc(tagName(V.tag))}</p>`;
  if(!l.length)out+=`<p class="mute">${!S.bereit?'Einträge werden geladen.':V.tag?'An diesem Tag ist nichts eingetragen.':monat?'In diesem Monat ist noch nichts eingetragen.':'Dazu gibt es keinen Eintrag.'}</p>`;
  if(l.length>V.n)out+=`<div class="btns oben"><button type="button" class="btn" data-a="mehrzeigen">Weitere ${Math.min(60,l.length-V.n)} zeigen</button></div>`;
  if(V.tag)out+=`<div class="btns oben"><button type="button" class="btn" data-a="nachtragen" data-v="${V.art==='rufe'?'call':'feed'}">${ico('mehr')}${V.art==='rufe'?ton().e:'Fütterung'} nachtragen</button><button type="button" class="btn" data-a="kaltag" data-v="${V.tag}">Ganzer Monat</button></div>`;
  setze($('#liste'),out);
}

/* ---------- Liniendiagramm ---------- */
const beob=new ResizeObserver(l=>{for(const x of l){const f=x.target;if(f._d&&Math.abs(f._w-f.clientWidth)>1)malen(f)}});
function linie(f,titel,reihen,einheit,o={}){
  reihen=reihen.filter(r=>r.p.length);if(!f)return;if(!reihen.length){f.innerHTML='';return}
  const neu=JSON.stringify([titel,reihen,einheit,o]);if(f._j===neu&&f.firstChild)return;f._j=neu;
  f._d={titel,reihen,einheit,band:o.band,marken:o.marken||[]};
  f.innerHTML=`<figure><figcaption>${esc(titel)}</figcaption><svg class="chart" tabindex="0" role="img" aria-label="${esc(titel+': '+reihen.map(r=>`${r.n} von ${de(r.p[0][1])} bis ${de(r.p[r.p.length-1][1])}`).join(', '))}"></svg><div class="tipp" hidden></div></figure>`;
  const s=$('svg',f),zeig=x=>tipp(f,x);
  s.addEventListener('pointermove',e=>zeig(e.clientX-s.getBoundingClientRect().left));
  s.addEventListener('pointerdown',e=>zeig(e.clientX-s.getBoundingClientRect().left));
  s.addEventListener('pointerleave',()=>tipp(f,null));s.addEventListener('blur',()=>tipp(f,null));
  s.addEventListener('keydown',e=>{const n=f._g.xs.length;if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();f._i=Math.max(0,Math.min(n-1,(f._i==null?n:f._i)+(e.key==='ArrowLeft'?-1:1)));tipp(f,f._g.X(f._g.xs[f._i]))});
  malen(f);beob.observe(f);
}
function malen(f){
  const{reihen,einheit,band,marken}=f._d,s=$('svg',f),W=f._w=f.clientWidth||320,H=150,l=32,r=reihen.length>1?66:60,t=12,b=22;
  const punkte=[...new Set(reihen.flatMap(q=>q.p.map(p=>p[0])))].sort((a,b)=>a-b),ys=reihen.flatMap(q=>q.p.map(p=>p[1])).concat(band||[]);
  let x0=punkte[0],x1=punkte[punkte.length-1];if(x0===x1){x0-=864e5;x1+=864e5}
  const mk=marken.filter(m=>m[0]>=x0&&m[0]<=x1),xs=[...new Set([...punkte,...mk.map(m=>m[0])])].sort((a,b)=>a-b);f._mk=mk;
  let lo=Math.min(...ys),hi=Math.max(...ys);const pa=(hi-lo)*.12||Math.max(1,hi*.04);lo-=pa;hi+=pa;
  const ro=(hi-lo)/3,m=10**Math.floor(Math.log10(ro)),st=[1,2,5,10].map(k=>k*m).find(k=>k>=ro);lo=Math.floor(lo/st)*st;hi=Math.ceil(hi/st)*st;
  const X=v=>l+(v-x0)/(x1-x0)*(W-l-r),Y=v=>t+(hi-v)/(hi-lo)*(H-t-b);f._g={xs,X,Y};
  let o='';for(let v=lo;v<=hi+st/2;v+=st)o+=`<path d="M${l} ${Y(v).toFixed(1)}H${W-r}" stroke="var(--n7)" stroke-opacity=".17"/><text x="${l-6}" y="${(Y(v)+4.5).toFixed(1)}" text-anchor="end">${de(v)}</text>`;
  if(band)o+=`<rect x="${l}" y="${Y(band[1])}" width="${W-l-r}" height="${Y(band[0])-Y(band[1])}" fill="var(--n7)" fill-opacity=".14"/>`;
  const dk=v=>{const d=new Date(v);return`${d.getDate()}. ${MO[d.getMonth()]}`};
  o+=`<text x="${l}" y="${H-4}">${dk(punkte[0])}</text>`+(punkte.length>1&&dk(punkte[0])!==dk(x1)?`<text x="${W-r}" y="${H-4}" text-anchor="end">${dk(x1)}</text>`:'');
  for(const q of mk)o+=`<path d="M${X(q[0]).toFixed(1)} ${t}V${H-b}" stroke="var(--koralle2)" stroke-width="1.5" stroke-dasharray="2 4"/><circle cx="${X(q[0]).toFixed(1)}" cy="${H-b}" r="4" fill="var(--koralle)"/>`;
  const ende=reihen.map(q=>({q,y:Y(q.p[q.p.length-1][1])})).sort((a,b)=>a.y-b.y);
  if(ende.length>1)for(let k=0;k<20;k++){for(let i=1;i<ende.length;i++){const d=(30-ende[i].y+ende[i-1].y)/2;if(d>0){ende[i-1].y-=d;ende[i].y+=d}}ende[0].y=Math.max(ende[0].y,t+4);ende[ende.length-1].y=Math.min(ende[ende.length-1].y,H-b-4)}
  for(const{q,y}of ende){const e=q.p[q.p.length-1];
    o+=`<g class="zug"><path d="M${q.p.map(p=>`${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('L')}" fill="none" stroke="${q.c}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`+(q.p.length<25?q.p:[e]).map(p=>`<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" fill="${q.c}" stroke="var(--b19)" stroke-width="2"/>`).join('')+
    `</g>`+(q.n&&reihen.length>1?`<path d="M${W-r+10} ${(y-10).toFixed(1)}v21" stroke="${q.c}" stroke-width="3" stroke-linecap="round"/><text class="wert" x="${W-r+16}" y="${(y-1).toFixed(1)}">${de(e[1])}${einheit}</text><text x="${W-r+16}" y="${(y+13).toFixed(1)}">${esc(q.n)}</text>`:`<text class="wert" x="${W-r+9}" y="${(y+5).toFixed(1)}">${de(e[1])}${einheit}</text>`)}
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.innerHTML=o+`<path class="fadenkreuz" d="" stroke="var(--text)" stroke-width="1"/>`;
}
function tipp(f,x){const k=$('.tipp',f),c=$('.fadenkreuz',f);if(x==null){k.hidden=true;c.setAttribute('d','');f._i=null;return}
  const{xs,X}=f._g,v=xs.reduce((a,b)=>Math.abs(X(b)-x)<Math.abs(X(a)-x)?b:a),d=new Date(v),mk=f._mk.find(m=>m[0]===v);
  c.setAttribute('d',`M${X(v)} 8V128`);
  const w=f._d.reihen.map(q=>{const p=q.p.find(p=>p[0]===v);return p&&(f._d.reihen.length>1?q.n+'\u00a0':'')+de(p[1])}).filter(Boolean).join(', ');
  k.textContent=`${d.getDate()}. ${MO[d.getMonth()]}: `+[w&&w+f._d.einheit.replace(' ','\u00a0'),mk&&mk[1]].filter(Boolean).join(', ');
  k.hidden=false;k.style.left=Math.max(0,Math.min(f.clientWidth-k.offsetWidth,X(v)-k.offsetWidth/2))+'px';
}

/* ---------- Geckoart: Bilder, Farben, Texte ---------- */
const geckoBild=(was,alt='',rest='')=>{const[w,h]=gecko().masse[was]||[480,340];return`<img src="${GECKO.bild(was)}" width="${w}" height="${h}" alt="${esc(alt)}"${rest}>`};
// Unter der gewählten Karte: ein Satz zur Art. Ist ihr Logbuch noch leer und ein anderes nicht, dann steht hier, dass dort alles bleibt
const artText=()=>{const l=E.length?[]:logbuecher().slice(1).filter(b=>b.n);return`<b>${esc(gecko().lang)}.</b> ${esc(l.length?`Hier ist noch nichts eingetragen. Deine ${l.length>1?'anderen Einträge':'Einträge beim '+ARTEN[l[0].id].n} bleiben, wie sie sind.`:gecko().x)}`};
const artZeile=id=>{const b=logbuch(id),t=b&&[b.name,b.dran?`${b.name?b.dran:b.dran===1?'1 Aufgabe':b.dran+' Aufgaben'} fällig`:b.n?`${b.n} ${b.n===1?'Eintrag':'Einträge'}`:''].filter(Boolean).join(', ');return t?`<small class="mein">${esc(t)}</small>`:`<small>${esc(ARTEN[id].lat)}</small>`};
const artZeilen=()=>{for(const k of $$('.artk',blatt))$('small',k).outerHTML=artZeile(k.dataset.v)};
// Alles umstellen, was nicht bei jedem Zeichnen neu entsteht
function kleide(id){
  GECKO.setze(id);const a=gecko(),ruf=a.ruf?'er ruft':'er züngelt';
  for(const b of $$('img[data-bild]')){const n=b.dataset.bild,m=a.masse[n],u=GECKO.bild(n);if(n==='schwanz'&&!a.schwanz){b.removeAttribute('src');b.hidden=true;continue}b.hidden=false;if(m){b.width=m[0];b.height=m[1]}if(n==='ganz')b.alt=a.zeigt;if(b.getAttribute('src')!==u)b.src=u}
  for(const k of $$('.kopf'))k.setAttribute('aria-label',`Kopf ${a.des}, antippen und ${ruf}`);
  $('.rumpf').setAttribute('aria-label',a.schwanz?`Hinterbeine und Schwanz ${a.des}, antippen und er wedelt`:`Hinterbeine ${a.des}, antippen und er wackelt`);
  $('#v-tokeh').setAttribute('aria-label',a.reiter);$('#v-mehr [data-a=zurueck]').setAttribute('aria-label','Zurück zu '+a.reiter);
  $('[data-v=tokeh] span',nav).textContent=a.reiter;ART_.call[0]=ton().e;
  setze($('#evs'),['shed','poop','call','mood','weight','climate','moment','note'].map(k=>`<button type="button" data-a="ereignis" data-v="${k}">${ico(ART_[k][1])}<span>${ART_[k][0]}</span></button>`).join(''));
  if(a.tags&&V.art==='rufe')V.art='futter';
  bilderHolen();
}
// Ganz neu hier: nach dem Startbild gleich nach der Geckoart fragen
let gefragt=false,eben=''; // eben: die Geckoart aus der Adresse, gerade erst übernommen
function artFragen(){if(gefragt||!artOffen&&!eben||startbild_())return;gefragt=true;
  if(eben)return melde(`Eingestellt: ${ARTEN[eben].lang}`,null,null,false,['Ändern',()=>auf('art'),9000]);
  setTimeout(()=>{if(artOffen&&!B&&!blatt.open)auf('art')},RUHE.matches?0:750)}
// Nach der ersten Wahl einmal von vorn: Jetzt läuft die eigene Art durchs Startbild, und der Browser kennt ihr Symbol für den Home-Bildschirm
const frisch=()=>{if(WEB&&!RUHE.matches&&C.start)setTimeout(()=>location.reload(),300)};
let blaettert=false; // solange die Seiten umschlagen, zählt kein zweiter Tipp
// Ohne Internet geht der Wechsel nur, wenn alle Bilder schon da sind. Sonst sagt das Blatt Bescheid
const bilderFehlen=async id=>!navigator.onLine&&!await bilderDa(id)&&(fehlerBlatt(`${ARTEN[id].n}: Dafür brauchst du einmal kurz Internet, sonst fehlen die Bilder.`),true);
// Alle Bilder der Art auf dem Gerät ablegen, damit auch ohne Netz keins fehlt. Was schon da ist, holt sw.js nicht noch einmal
const bilderDa=async id=>{try{return(await Promise.all(GECKO.bilder(id).map(b=>caches.match(b)))).every(Boolean)}catch{return true}};
const bilderHolen=()=>{const b=GECKO.bilder();if(b.length&&WEB&&'serviceWorker'in navigator)navigator.serviceWorker.ready.then(r=>r.active&&r.active.postMessage({bilder:b})).catch(()=>{})};
// Die neue Farbe breitet sich vom Finger über den ganzen Schirm aus, darunter wechselt alles auf einmal
function farbwelle(b,id,tu){return new Promise((fertig,nein)=>{
  const w=document.createElement('div'),los=()=>{try{fertig(tu())}catch(x){nein(x)}};if(RUHE.matches||!w.animate||!w.showPopover)return los();
  const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,g=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+20;
  w.className='farbwelle';w.dataset.art=id;w.popover='manual';w.inert=true;document.body.append(w);w.showPopover();
  const weg=()=>{w.remove()},auf_=w.animate([{clipPath:`circle(0px at ${x}px ${y}px)`},{clipPath:`circle(${g}px at ${x}px ${y}px)`}],{duration:430,easing:'cubic-bezier(.45,.05,.55,1)',fill:'both'});
  let da=false;const wechsle=()=>{if(da)return;da=true;los();const a=w.animate([{opacity:1},{opacity:0}],{duration:360,delay:60,easing:'ease-out',fill:'both'});a.onfinish=weg;setTimeout(weg,900)};
  auf_.onfinish=wechsle;setTimeout(wechsle,650);
})}

/* ---------- Die Seite des Tiers: Foto und Kacheln, alles Weitere liegt eine Ebene tiefer ---------- */
const alter=()=>alterIn(heute());
function kopfTokeh(){
  const n=C.name.trim(),g=letzte('weight'),c=letzte('length');$$('[data-t=name]').forEach(e=>{const t=n||gecko().n;e.textContent=n?t:t.replace(/(.{6,})gecko$/,'$1\u00adgecko');e.style.setProperty('--w',Math.max(...t.split(/[\s-]+/).map(x=>x.length)))}); // --w: Buchstaben des längsten Worts, danach richtet sich die Schriftgröße
  const a=[{m:'Männchen',w:'Weibchen'}[C.sex],alter().replace(' ','\u00a0')].filter(Boolean).join(', '),b=[g&&de(g.g)+'\u00a0g',c&&de(c.cm)+'\u00a0cm'].filter(Boolean).join(', ');
  $$('[data-t=wer]').forEach(e=>setze(e,esc([a,b].filter(Boolean).join(', '))||'Trag im Profil Name, Geschlecht und Alter ein.'));
}
const MUSTER='muster'; // das Bild zur Geckoart, bis das erste eigene Foto da ist
// Das i liegt über der Kachel, denn ein Knopf darf nicht in einem anderen stecken. Ohne Einträge steht statt der Zahl das große Symbol da.
const kachel=(v,i,t,x,haupt,neben,mehr='',foto='',blau)=>`<div class="kh${blau?' himmel':''}"><button type="button" class="kachel${foto?' foto':''}${foto===MUSTER?' muster':''}" data-a="seite" data-v="${v}">${foto===MUSTER?geckoBild(GECKO.id==='tokeh'?'ganz':'karte'):foto?`${fotoBild(foto,'alt=""')}`:''}<span class="kt">${ico(i)}${t}</span>${haupt||neben?`<span class="ku">${mehr}${haupt?`<b>${haupt}</b>`:''}${neben?`<small>${neben}</small>`:''}</span>`:foto?'':`<span class="gross">${ico(i)}</span>`}</button>${info(t,x)}</div>`;
const reiheKl=(a,v,i,t,s,faellig)=>`<button type="button" class="row weiter${faellig?' due':''}" data-a="${a}" data-v="${v}"><span class="bild">${ico(i)}</span><span><b>${t}</b>${s?`<small>${esc(s)}</small>`:''}</span>${ico('rechts')}</button>`;
function funke(p){if(p.length<2)return'';const lo=Math.min(...p),hi=Math.max(...p),h=hi-lo||1;return`<svg class="funke" viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M${p.map((v,i)=>`${(i/(p.length-1)*120).toFixed(1)} ${(23-(v-lo)/h*20).toFixed(1)}`).join('L')}"/></svg>`}
function bilanz(){ // Futter der letzten 30 Tage
  const f=E.filter(e=>e.k==='feed'&&seit(e.tag)<30&&seit(e.tag)>=0),ge=summ(f,gefressen),an=summ(f,gegeben),erst=f.length?seit(f[f.length-1].tag)+1:0,br=summ(f,breiGefressen),tg=new Set(f.filter(e=>gefressen(e)>0).map(e=>e.tag)).size,je={};
  for(const e of f){const g=gegeben(e);for(const x of e.food)if(g)je[x.f]=(je[x.f]||0)+x.n*gefressen(e)/g}
  const ti=new Set(f.filter(e=>insekten(e)>0).map(e=>e.tag)).size; // Tage mit Insekten, nur sie zählen für die übliche Menge
  return{f,ge,an,erst,tg,br,ti,schnitt:ti?(ge-br)/ti:0,rest:an?(an-ge)/an*100:0,top:Object.entries(je).map(([k,v])=>[k,Math.round(v)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]),pu:C.dust.map(x=>[x.n,f.filter(e=>gefressen(e)>0&&e.dust.includes(x.id)).length]).filter(x=>x[1])}
}
const beobachtung=k=>{const l=[...new Set(E.filter(e=>e.k===k).map(e=>e.tag))],n=Math.min(l.length-1,6);return{l,ab:n>0?Math.round((nr(l[0])-nr(l[n]))/n):null}};
const beobText=k=>{const{l,ab}=beobachtung(k);return(l.length?`zuletzt ${vor(l[0])}`:'noch nicht eingetragen')+(ab?`, im Schnitt ${ab===1?'jeden Tag':`alle ${ab} Tage`}`:'')};
function tokehZeigen(){
  const g=E.filter(e=>e.k==='weight'),fo=E.filter(e=>e.k==='moment'),bi=fo.filter(e=>e.img),mu=E.filter(e=>e.k==='mood'),b=bilanz(),h=beobachtung('shed').l[0],tb=Array.from({length:14},(_,i)=>{const s=tagSumme(plus(heute(),i-13));return s.f+s.b}),tm=Math.max(...tb,1);
  setze($('#tier'),`<div class="kacheln">${
    kachel('wachstum','wachstum','Wachstum','Trag ab und zu Gewicht und Länge ein. Ab dem zweiten Wiegen siehst du hier die Kurve.',g[0]?de(g[0].g)+' g':'',g[1]?`${g[0].g>=g[1].g?'+':'−'}${de(Math.abs(g[0].g-g[1].g))} g seit ${esc(kurz(echt(g[1])))}`:g[0]?`gewogen ${esc(vor(g[0].tag))}`:'',funke(g.slice(0,12).reverse().map(e=>e.g)))}${
    kachel('fotos','foto','Fotos','Halt fest, wie er wächst: mit Fotos und Tagen, die du nicht vergessen willst.',fo.length?esc(fo[0].n||(bi.length===1?'1 Foto':bi.length+' Fotos')):'',fo.length?esc(kurz(echt(fo[0]))):'','',bi[0]?bi[0].img:fo.length?'':MUSTER)}${
    kachel('zutrauen','auge','Zutrauen','Halt fest, wie zutraulich er ist. Mit der Zeit siehst du, ob er zutraulicher wird.',mu[0]?esc((MUT[mu[0].v]||MUT[1])[0]):'',mu[0]?esc(vor(mu[0].tag)):'',mu.length>1?`<span class="punkte">${mu.slice(0,9).reverse().map(e=>`<i style="height:${7+e.v*6}px;background:var(--m${e.v})"></i>`).join('')}</span>`:'')}${
    kachel('bilanz','bilanz','Futterbilanz','Was und wie viel er in den letzten 30 Tagen gefressen hat. Das füllt sich mit jeder Fütterung.',b.br?b.tg:b.tg?de(b.schnitt):'',b.br?`${b.tg===1?'Futtertag':'Futtertage'} in ${tage(Math.min(30,b.erst)).replace(/Tage$/,'Tagen')}`:b.tg?'Insekten je Futtertag':'',b.tg?`<span class="punkte fress">${tb.map(n=>`<i style="height:${n?6+n/tm*20:4}px"${n?'':' class="o"'}></i>`).join('')}</span>`:'','',1)}${
    kachel('beob','haut','Beobachtungen',`Häutung, Kot und ${ton().m}: wann zuletzt und in welchem Abstand.`,h?'Häutung':'',h?esc(vor(h)):'')}${
    kachel('zettel','zettel','Zettel','Alles Wichtige als PDF: ein Zettel für den Tierarzt und ein Pflegeplan für die Urlaubsvertretung.')}</div>
    <div class="karte zeilen" style="margin-top:10px">${reiheKl('seite','einstellungen','regler','Einstellungen',sicherungFaellig()?'Eine neue Sicherung ist fällig':'',sicherungFaellig())}</div>`);
}

const SEITE={
  wachstum:{t:'Wachstum',i:()=>'Ab dem zweiten Wiegen siehst du hier die Gewichtskurve. Deine Meilensteine stehen darin als farbige Punkte.',h(){
    const g=E.filter(e=>e.k==='weight'),c=E.filter(e=>e.k==='length'),d=(a,k,u)=>a.length>1?`${a[0][k]>a[1][k]?'+':a[0][k]<a[1][k]?'−':'±'}${de(Math.abs(a[0][k]-a[1][k]))} ${u} seit ${esc(kurz(echt(a[1])))}`:a[0]?esc(vor(a[0].tag)):'';
    return`<div class="karte himmel"><div class="werte zweier"><p>Gewicht${g[0]?`<b>${de(g[0].g)} g</b>${d(g,'g','g')}`:'<br>noch nicht gewogen'}</p><p>Länge${c[0]?`<b>${de(c[0].cm)} cm</b>${d(c,'cm','cm')}`:'<br>noch nicht gemessen'}</p></div>
      <div class="btns oben"><button type="button" class="btn hell" data-a="blatt" data-v="weight">${ico('mehr')}Gewicht</button><button type="button" class="btn" data-a="blatt" data-v="length">${ico('mehr')}Länge</button></div></div>
      ${g.length>1||c.length>1?`<div class="karte">${g.length>1?'<div id="gwlinie"></div>':''}${c.length>1?'<div id="lalinie"></div>':''}</div>`:''}
      ${g.length+c.length?`<div class="block"><header><h2>Alle Messungen</h2></header><div class="karte zeilen">${E.filter(e=>e.k==='weight'||e.k==='length').slice(0,40).map(e=>zeile(e).replace(/<time.*<\/time>/,`<time>${esc(kurz(echt(e)))}</time>`)).join('')}</div></div>`:''}`},
    nach(){const r=k=>E.filter(e=>e.k===k).slice(0,80).reverse(),mk=E.filter(e=>e.k==='moment'&&e.n).map(e=>[+datum(e.t),e.n]),g=r('weight'),c=r('length');
      if(g.length>1)linie($('#gwlinie'),'Gewicht in Gramm',[{n:'Gewicht',c:'var(--n7)',p:g.map(e=>[+datum(e.t),e.g])}],' g',{marken:mk});
      if(c.length>1)linie($('#lalinie'),'Länge in Zentimetern',[{n:'Länge',c:'var(--n7)',p:c.map(e=>[+datum(e.t),e.cm])}],' cm',{marken:mk})}},

  fotos:{t:'Fotos und Meilensteine',i:()=>`Halt Tage fest, die du nicht vergessen willst, zum Beispiel den Einzug, das neue Terrarium oder die erste Häutung bei dir.\n${S.as?'Mit Foto siehst du später, wie er sich verändert hat. ':''}In der Gewichtskurve stehen sie als farbige Punkte.`,h(){
    const l=E.filter(e=>e.k==='moment'),b=l.filter(e=>e.img);
    return`<div class="btns eng"><button type="button" class="btn hell" data-a="blatt" data-v="moment">${ico('mehr')}${S.as?'Foto oder Meilenstein':'Meilenstein'}</button>${b.length>1?`<button type="button" class="btn" data-a="blatt" data-v="vergleich">Vergleichen</button>`:''}</div>
      ${l.length?`<div class="strahl">${l.slice(0,V.n).map(e=>{const a=alterIn(e.tag),g=E.find(x=>x.k==='weight'&&x.t<=e.t);return`<div class="moment${e.img?' bild':''}"><button type="button" class="himmel" data-a="bearbeiten" data-id="${esc(e.id)}">${e.img?`${fotoBild(e.img,`alt="${esc(titel(e))}"${e.iw&&e.ih?` width="${+e.iw}" height="${+e.ih}"`:''}`)}`:''}<p>${e.n?`<b>${esc(e.n)}</b>`:''}<small>${esc([lang(echt(e)),a&&`${a} alt`,g&&e.img&&de(g.g)+' g'].filter(Boolean).join(', '))}</small>${e.note?`<small class="no">${esc(e.note)}</small>`:''}</p></button></div>`}).join('')}</div>${l.length>V.n?`<div class="btns oben"><button type="button" class="btn" data-a="mehrzeigen">Ältere zeigen</button></div>`:''}`:
      geckoBild('haengt','',' class="haengt"')}`}},

  zutrauen:{t:'Zutrauen',i:()=>'Tipp an, wie er heute war. Nach jeder Fütterung geht das auch gleich unten im Hinweis.\nAb acht Einträgen steht hier, ob er zutraulicher wird.',h(){
    const l=E.filter(e=>e.k==='mood'),n=a=>summ(a,e=>e.v)/a.length,neu=l.slice(0,5),alt=l.slice(5,12),x=l.length>=8?n(neu)-n(alt):null;
    return`<div class="karte himmel"><h3 style="padding-bottom:10px">Wie war er heute?</h3>${mutKnoepfe()}</div>
      ${l.length?`<div class="karte"><div id="skala"></div>${x!=null?`<p class="mute">${x>.35?'Zuletzt war er zutraulicher als davor.':x<-.35?'Zuletzt war er scheuer als davor. Nach einer Häutung oder Unruhe im Raum ist das normal.':'Er ist etwa so zutraulich wie vorher.'}</p>`:''}</div>
      <div class="block"><header><h2>Einträge</h2></header><div class="karte zeilen">${l.slice(0,30).map(e=>zeile(e).replace(/<time.*<\/time>/,`<time>${esc(kurz(e.tag))}</time>`)).join('')}</div></div>`:''}`},
    nach(){const f=$('#skala');if(!f)return;const l=E.filter(e=>e.k==='mood').slice(0,40).reverse(),W=f.clientWidth||320,H=176,lk=104,Y=v=>22+(3-v)*41,t0=+datum(l[0].t),t1=+datum(l[l.length-1].t),X=(e,i)=>l.length===1?W-16:lk+14+(t1-t0>2*864e5?(+datum(e.t)-t0)/(t1-t0):i/(l.length-1))*(W-lk-30);
      const g=l.map((e,i)=>[X(e,i),Y(summ(l.slice(Math.max(0,i-4),i+1),x=>x.v)/Math.min(5,i+1))]);
      f.innerHTML=`<svg class="skala" viewBox="0 0 ${W} ${H}" role="img" aria-label="Zutrauen, ${l.length} Einträge">${MUT.map((m,i)=>`<path d="M${lk} ${Y(i)}H${W}" stroke="var(--n7)" stroke-opacity=".17"/><text x="0" y="${Y(i)+4.5}">${i===3?'<tspan x="0" dy="-8">Aß von der</tspan><tspan x="0" dy="16">Pinzette</tspan>':m[0]}</text>`).join('')}<g class="zug">${l.length>2?`<path d="M${g.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="var(--koralle2)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".8"/>`:''}${l.map((e,i)=>`<circle cx="${X(e,i).toFixed(1)}" cy="${Y(e.v)}" r="5.5" fill="var(--m${e.v})" stroke="var(--b19)" stroke-width="2"/>`).join('')}</g><text x="${lk}" y="${H-2}">${esc(kurz(l[0].tag))}</text>${l.length>1&&l[0].tag!==l[l.length-1].tag?`<text x="${W}" y="${H-2}" text-anchor="end">${esc(kurz(l[l.length-1].tag))}</text>`:''}</svg>`}},

  bilanz:{t:'Futterbilanz',i:()=>'Hier siehst du Menge, Futtertage und Abwechslung der letzten 30 Tage. Das füllt sich mit jeder Fütterung.',h(){const b=bilanz(),mx=b.top[0]?b.top[0][1]:1;
    return b.f.length?`<div class="karte himmel"><p class="mute" style="padding-bottom:12px">${b.erst<2?'Der erste Tag':b.erst<30?`Die letzten ${tage(b.erst)}`:'Die letzten 30 Tage'}</p><div class="trio">${b.br?`<p><b>${b.ge-b.br}</b>${b.ge-b.br===1?'Insekt':'Insekten'}</p><p><b>${b.br}</b>${b.br===1?'Portion':'Portionen'} Brei</p>`:`<p><b>${de(b.schnitt)}</b>Insekten je Futtertag</p>`}<p><b>${b.tg}</b>${b.tg===1?'Futtertag':'Futtertage'}</p>${b.br?'':`<p><b>${Math.round(b.rest)} %</b>liegen gelassen</p>`}</div>${b.br?`<p class="mute" style="margin-top:-8px;padding-bottom:16px">${Math.round(b.rest)} % liegen gelassen</p>`:''}
      <div class="balken">${b.top.map(([k,v])=>`<div><span>${esc(tier(k).liste)}</span><i style="width:${v/mx*100}%"></i><b>${v}</b></div>`).join('')}</div></div>
      ${b.pu.length?`<div class="block"><header><h2>Bestäubt</h2></header><div class="karte zeilen">${C.dust.filter(x=>b.pu.some(p=>p[0]===x.n)).map(x=>`<div class="row"><span class="bild">${ico('pulver')}</span><span><b>${esc(x.n)}</b><small>${esc(pulverStand(x).t)}${x.d>1?', '+esc(rhythmus(x.d)):''}</small></span><span class="wert"><b>${b.pu.find(p=>p[0]===x.n)[1]}</b>-mal</span></div>`).join('')}</div></div>`:''}`:'<p class="mute">Noch keine Fütterung</p>'}},

  beob:{t:'Beobachtungen',i:()=>'Hier steht, wann es zuletzt war und in welchem Abstand. Tipp auf eine Zeile, um alle Einträge dazu zu sehen.'+(gecko().tags?'':`\nIm Kalender siehst du zu den ${ton().mit} auch den Mond.`),h(){
    const r=rufNaechte(),n=Array.from({length:28},(_,i)=>plus(heute(),i-27)),z=n.filter(k=>r.has(k)).length;
    return`<div class="karte himmel zeilen">${reiheKl('zeige','shed','haut','Häutung',beobText('shed'))}${reiheKl('zeige','poop','kot','Kot',beobText('poop'))}${reiheKl('zeige','call','ruf',ton().m,beobText('call'))}</div>
      ${r.size?`<div class="block"><header><h2>${ton().m} der letzten 28 ${gecko().tags?'Tage':'Nächte'}</h2>${gecko().tags?'':'<button type="button" class="link" data-a="rufkalender">Kalender</button>'}</header><div class="karte"><div class="naechte" role="img" aria-label="${esc(n.filter(k=>r.has(k)).map(k=>`${kurz(k)}: ${r.get(k)}`).join(', ')||ton().kein)}">${n.map((k,i)=>`<i class="${r.has(k)?'ja':''}" style="--i:${i}"></i>`).join('')}</div><p class="mute" style="padding-top:12px">${gecko().tags?`An ${z} von 28 Tagen`:`In ${z} von 28 Nächten`} ${ton().mal}</p></div></div>`:''}`}},

  zettel:{t:'Zettel',h(){
    return`<div class="karte himmel"><header><h2>Für den Tierarzt</h2>${info('Für den Tierarzt','Gewicht, Futter, Häutung, Kot, Klima und Auffälligkeiten auf einen Blick, fertig zum Ausdrucken oder Verschicken.')}</header>
      <label class="f"><span>Was du fragen oder zeigen willst</span><textarea data-u="arzt" rows="2" maxlength="600" placeholder="zum Beispiel: frisst seit zwei Wochen schlechter"></textarea></label>
      <div class="btns oben"><button type="button" class="btn hell" data-a="pdf" data-v="arzt">${ico('zettel')}PDF erstellen</button></div></div>
      <div class="karte"><header><h2>Für die Urlaubsvertretung</h2>${info('Für die Urlaubsvertretung','Ein Plan für jeden Tag: Futter, Pulver und Aufgaben zum Abhaken.')}</header>
      <div class="mehr"><div class="zwei"><label class="f"><span>Von</span><input type="date" data-u="von"></label><label class="f"><span>Bis</span><input type="date" data-u="bis"></label></div>
      <label class="f"><span>Futter je Mahlzeit</span><input type="text" data-u="futter" maxlength="80" autocomplete="off"></label>
      <label class="f"><span>Füttern alle wie viele Tage?</span><span class="mit"><input data-u="alle" inputmode="numeric" maxlength="2" autocomplete="off"><em>Tage</em></span></label>
      <label class="f"><span>So bist du erreichbar</span><input type="text" data-u="tel" maxlength="80" autocomplete="off" placeholder="Telefonnummer"></label>
      <label class="f"><span>Was noch wichtig ist</span><textarea data-u="text" rows="2" maxlength="600" placeholder="zum Beispiel: Schiebetür immer verriegeln"></textarea></label></div>
      <p class="hint" id="reicht" hidden></p>
      <div class="btns oben"><button type="button" class="btn hell" data-a="pdf" data-v="urlaub">${ico('zettel')}PDF erstellen</button></div></div><p class="fehler" id="pdf-f" role="alert" hidden style="padding-top:12px"></p>`},
    nach(){const u=urlaub();for(const i of $$('#mehr [data-u]')){const k=i.dataset.u,v=k==='arzt'?C.arzt:u[k];if(document.activeElement!==i&&i.value!==String(v??''))i.value=v??''}vorratHinweis()}},

  einstellungen:{t:'Einstellungen',i:()=>'*Geckoart:* zu einem anderen Gecko wechseln, jede Art hat ihr eigenes Logbuch\n*Profil:* Name, Geschlecht und Schlupf\n*Futtertiere:* was beim Füttern zur Auswahl steht\n*Bestäubung:* welches Pulver wie oft dran ist\n*Daten sichern:* alles als Datei speichern oder wieder einlesen\n'+(gecko().ruf?'*Ruf beim Antippen:* ein Tipp auf seinen Kopf spielt seinen Ruf ab\n':'')+`*Startbildschirm:* beim Öffnen läuft ein ${gecko().n} durchs Bild. Ein Tipp überspringt ihn`,h(){const an=C.feeders.filter(f=>f.on&&!f.gone).length;return`<div class="karte himmel zeilen"><button type="button" class="row weiter" data-a="blatt" data-v="art"><span class="bild artbild"><img src="${GECKO.bild('karte')}" alt=""></span><span><b>Geckoart</b><small>${esc(gecko().lang)}</small></span>${ico('rechts')}</button>${
    [['profil','tokeh','Profil',[C.name.trim(),{m:'Männchen',w:'Weibchen'}[C.sex],alter()].filter(Boolean).join(', ')||'noch leer'],['tiere','futter','Futtertiere',an?`${an===1?'1 Art':an+' Arten'} zur Auswahl`:'keine gewählt'],['pulver','pulver','Bestäubung und Rhythmus',C.dust.filter(x=>!x.gone).map(x=>x.n).join(', ')],['daten','kiste','Daten sichern',logbuecher().length>1?(n=>n?n===1?'1 Sicherung fällig':n+' Sicherungen fällig':'für jede Geckoart extra')(logbuecher().filter(ungesichert).length):C.saved?`zuletzt gesichert ${vor(C.saved)}`:'noch keine Sicherung gespeichert',sicherungFaellig()]].map(a=>reiheKl('blatt',...a)).join('')}
    ${gecko().ruf?`<label class="row"><span class="bild">${ico('ruf')}</span><span><b>Ruf beim Antippen</b><small>wenn du seinen Kopf antippst</small></span><span class="schalter"><input type="checkbox" data-ein="ruf"${C.ruf?' checked':''}><i></i></span></label>`:''}
    <label class="row"><span class="bild">${ico('start')}</span><span><b>Startbildschirm</b><small>wenn du die App öffnest</small></span><span class="schalter"><input type="checkbox" data-ein="start"${C.start?' checked':''}><i></i></span></label>
    ${reiheKl('seite','nachweis','foto','Bildnachweis','von wem die Fotos der Geckos sind')}${installieren?reiheKl('installieren','','terrarium','App installieren','mit eigenem Symbol und Fenster'):''}</div>`}},

  nachweis:{t:'Bildnachweis',i:()=>'Die Fotos stammen von Menschen, die sie auf iNaturalist zur freien Verwendung freigegeben haben. Für die App sind sie freigestellt und in Farbe und Licht angepasst. Bilder mit dem Kürzel SA stehen auch in dieser Fassung unter derselben Lizenz.',h:()=>
    [...Object.entries(ARTEN)].sort((a,b)=>(b[0]===GECKO.id)-(a[0]===GECKO.id)).map(([id,a])=>`<div class="block"><header><h2>${esc(a.lang)}</h2></header><div class="karte zeilen">${a.fotos.map(([wer,nr,liz])=>nr?netzReihe(`https://www.inaturalist.org/photos/${nr}`,'foto',wer,`${LIZENZ[liz][0]}, iNaturalist-Foto ${nr}`):`<div class="row"><span class="bild">${ico('foto')}</span><b>${esc(wer)}</b></div>`).join('')}</div></div>`).join('')+
    `<div class="block"><header><h2>Die Lizenzen</h2></header><div class="karte zeilen">${Object.values(LIZENZ).map(([n,was,wo])=>netzReihe(`https://creativecommons.org/${wo}/deed.de`,'zettel',n,was)).join('')}</div></div>`}
};
const LIZENZ={by:['CC BY 4.0','Namen nennen','licenses/by/4.0'],sa:['CC BY-SA 4.0','Namen nennen, unter gleicher Lizenz weitergeben','licenses/by-sa/4.0'],null:['CC0','gemeinfrei','publicdomain/zero/1.0']};
const netzReihe=(wo,bild,n,was)=>`<a class="row weiter" href="${wo}" target="_blank" rel="noopener"><span class="bild">${ico(bild)}</span><span><b>${esc(n)}</b><small>${esc(was)}</small></span>${ico('rechts')}</a>`;
const mutKnoepfe=(akt)=>`<div class="stimmung">${MUT.map(([t,,i],v)=>`<button type="button" data-a="mut" data-v="${v}"${akt===undefined?'':` aria-pressed="${akt===v}"`}>${ico(i)}<span>${t}</span></button>`).join('')}</div>`;

/* ---------- Zettel: Urlaubsplan und Tierarzt ---------- */
function gewohnt(){ // was und wie oft er in letzter Zeit bekommt
  const t=[...new Set(E.filter(e=>e.k==='feed'&&gefressen(e)>0&&seit(e.tag)<45&&seit(e.tag)>=0).map(e=>e.tag))],b=bilanz(),n=Math.max(1,Math.round(b.schnitt||4)),top=b.top.filter(x=>x[0]!=='brei').slice(0,2).map(x=>tier(x[0]).p);
  const alle=t.length>2?Math.max(1,Math.round(median(t.slice(0,9).flatMap((x,i)=>i+1<t.length?[nr(x)-nr(t[i+1])]:[])))):2;
  return{alle,futter:[b.br&&'1 Portion Fruchtbrei',top.length&&`${n} ${top.join(' oder ')}`].filter(Boolean).join(' oder ')};
}
function urlaub(){const u=C.urlaub||{},g=gewohnt(),gilt=/^\d{4}-\d\d-\d\d$/.test(u.bis||'')&&/^\d{4}-\d\d-\d\d$/.test(u.von||'')&&u.bis>=heute()&&u.bis>=u.von;
  return{von:gilt?u.von:plus(heute(),1),bis:gilt?u.bis:plus(heute(),7),futter:u.futter||g.futter,alle:u.alle||String(g.alle),tel:u.tel||'',text:u.text||''}}
function plan(u){
  const alle=Math.max(1,Math.min(30,Math.round(zahl(u.alle)||2))),nurBrei_=/brei/i.test(u.futter)&&!/ oder |,| und /.test(u.futter),l=letzte('feed',e=>gefressen(e)>0),gab=Object.fromEntries(C.dust.map(x=>[x.id,gepudert(x.id)])),tut=C.tasks.filter(a=>!a.gone&&a.d<=14);
  const tat=Object.fromEntries(tut.map(a=>{const e=letzte('task',e=>e.ref===a.id);return[a.id,e?e.tag:plus(u.von,-1)]})),out=[];
  let f=l?plus(l.tag,alle):u.von;if(f<u.von)f=u.von;
  for(let k=u.von,i=0;k<=u.bis&&i<62;k=plus(k,1),i++){
    const t={k,futter:k>=f,pulver:[],tun:[]};
    if(t.futter){f=plus(k,alle);
      const s=nurBrei_?[]:C.dust.filter(x=>!x.gone&&(x.d<=1||!gab[x.id]||nr(k)-nr(gab[x.id])>=x.d));for(const x of s)gab[x.id]=k;
      t.pulver=s.filter(x=>!s.some(y=>y!==x&&y.d>x.d&&y.n.includes(x.n))).map(x=>x.n)} // „Calcium + D3“ ersetzt an dem Tag das reine Calcium
    for(const a of tut)if(a.d>1&&nr(k)-nr(tat[a.id])>=a.d){tat[a.id]=k;t.tun.push(a.n)}
    out.push(t)}
  return{tage:out,alle,taeglich:tut.filter(a=>a.d<=1).map(a=>a.n)};
}
function vorratHinweis(){const p=$('#reicht');if(!p)return;const u=urlaub(),n=zahl((u.futter.match(/\d+/)||[])[0]),m=plan(u).tage.filter(t=>t.futter).length,da=C.feeders.filter(f=>!f.gone).map(f=>vorrat(f.id)).filter(v=>v!=null);
  const s=da.reduce((a,b)=>a+b,0),t=n&&m&&!/brei/i.test(u.futter)?`Für diese Zeit brauchst du etwa ${n*m} Futtertiere${da.length?`, im Vorrat sind ${s}`:''}.`:'';p.hidden=!t;p.textContent=t}

/* Eine schlichte A4-Seite mit den eingebauten PDF-Schriften, ohne fremde Bibliothek */
const BREIT=[
  [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
  [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]];
const WIN={'\u20ac':128,'\u201a':130,'\u201e':132,'\u2026':133,'\u2018':145,'\u2019':146,'\u201c':147,'\u201d':148,'\u2022':149,'\u2013':150,'\u2212':150,'\u2014':151,'\u2011':45,'\u202f':160};
const WINB={128:[556,556],130:[222,278],132:[333,500],133:[1000,1000],145:[222,278],146:[222,278],147:[333,500],148:[333,500],149:[350,350],150:[556,556],151:[1000,1000],160:[278,278],176:[400,400],183:[278,278],215:[584,584],216:[778,778],223:[611,611],248:[611,611]};
const win=t=>[...String(t)].flatMap(z=>{const c=z.codePointAt(0);if(WIN[z])return[WIN[z]];if(c>=32&&c<127||c>=160&&c<256&&c!==173)return[c];if(c<32||c===173)return[];const b=z.normalize('NFD').codePointAt(0);return b>=32&&b<127?[b]:[]});
const breiteVon=(c,b)=>c<127?BREIT[b][c-32]:WINB[c]?WINB[c][b]:(BREIT[b][String.fromCharCode(c).normalize('NFD').charCodeAt(0)-32]||556);
function pdf(titel,bild){
  const W=595,H=842,L=50,R=545,seiten=[],NAVY=gecko().druck[0];let s=null,y=0;
  const f=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255).toFixed(3)).join(' '),n=v=>(+v).toFixed(1);
  const hex=t=>win(t).map(c=>c.toString(16).padStart(2,'0')).join('');
  const p={L,R,H,get y(){return y},set y(v){y=v},
    seite(){s=[];seiten.push(s);y=50;return p},
    passt:h=>y+h<=H-58,
    breit:(t,g,b)=>win(t).reduce((a,c)=>a+breiteVon(c,b?1:0),0)*g/1000,
    wort(t,x,yy,g,{b,c=NAVY}={}){s.push(`BT /${b?'B':'N'} ${n(g)} Tf ${f(c)} rg ${n(x)} ${n(H-yy)} Td <${hex(t)}> Tj ET`)},
    umbruch(t,w,g,b){const o=[];for(const a of String(t).split('\n')){let z='';for(const v of a.split(/ +/)){const x=z?z+' '+v:v;if(z&&p.breit(x,g,b)>w){o.push(z);z=v}else z=x}o.push(z)}return o},
    text(t,{x=L,w=R-x,g=10.5,b,c,h=1.4,nach=0}={}){for(const z of p.umbruch(t,w,g,b)){if(!p.passt(g*h))p.seite();y+=g*h;p.wort(z,x,y-g*.32,g,{b,c})}y+=nach},
    titel(t){if(!p.passt(60))p.seite();y+=12;p.text(t,{g:13,b:1,nach:2})},
    strich(x1,y1,x2,y2,c=gecko().druck[5],d=.8){s.push(`${f(c)} RG ${d} w ${n(x1)} ${n(H-y1)} m ${n(x2)} ${n(H-y2)} l S`)},
    zug(a,c,d){s.push(`${f(c)} RG ${d} w 1 J 1 j ${a.map(([x,z],i)=>`${n(x)} ${n(H-z)} ${i?'l':'m'}`).join(' ')} S`)},
    feld(x,yy,w,h,c){s.push(`${f(c)} rg ${n(x)} ${n(H-yy-h)} ${n(w)} ${n(h)} re f`)},
    kasten(x,yy,w){s.push(`${f(gecko().druck[3])} RG 1 w ${n(x)} ${n(H-yy-w)} ${n(w)} ${n(w)} re S`)},
    foto(x,yy,w){if(bild)s.push(`q ${n(w)} 0 0 ${n(w*bild.h/bild.w)} ${n(x)} ${n(H-yy-w*bild.h/bild.w)} cm /Bi Do Q`)},
    blob(){
      seiten.forEach((q,i)=>{s=q;p.wort(`Aus dem ${gecko().app}, ${lang(heute())}`,L,H-30,8.5,{c:gecko().druck[3]});if(seiten.length>1){const t=`Seite ${i+1} von ${seiten.length}`;p.wort(t,R-p.breit(t,8.5),H-30,8.5,{c:gecko().druck[3]})}});
      const o=['<</Type/Catalog/Pages 2 0 R/Lang(de-DE)>>','',...['','-Bold'].map(x=>`<</Type/Font/Subtype/Type1/BaseFont/Helvetica${x}/Encoding/WinAnsiEncoding>>`)];
      if(bild)o.push(`<</Type/XObject/Subtype/Image/Width ${bild.w}/Height ${bild.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${bild.d.length}>>\nstream\n${bild.d}\nendstream`);
      const kinder=[];for(const q of seiten){const d=q.join('\n');o.push(`<</Length ${d.length}>>\nstream\n${d}\nendstream`);o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents ${o.length} 0 R/Resources<</Font<</N 3 0 R/B 4 0 R>>${bild?'/XObject<</Bi 5 0 R>>':''}>>>>`);kinder.push(o.length)}
      o[1]=`<</Type/Pages/Count ${kinder.length}/Kids[${kinder.map(k=>k+' 0 R').join(' ')}]>>`;
      o.push(`<</Title<feff${[...titel].flatMap(z=>z.length>1?[]:[z.charCodeAt(0).toString(16).padStart(4,'0')]).join('')}>/Creator(${gecko().app})>>`);
      let t='%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';const an=[];o.forEach((x,i)=>{an.push(t.length);t+=`${i+1} 0 obj\n${x}\nendobj\n`});
      const x=t.length;t+=`xref\n0 ${o.length+1}\n0000000000 65535 f \n${an.map(a=>String(a).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${o.length+1}/Root 1 0 R/Info ${o.length} 0 R>>\nstartxref\n${x}\n%%EOF`;
      const b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i);
      return new Blob([b],{type:'application/pdf'})}};
  return p.seite();
}
async function tokehJpg(){ // sein Foto auf weißem Grund
  try{const i=new Image();i.src=GECKO.bild('ganz');await i.decode();const c=document.createElement('canvas');c.width=600;c.height=Math.round(600*i.naturalHeight/i.naturalWidth);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);
    return{w:c.width,h:c.height,d:atob(c.toDataURL('image/jpeg',.86).split(',')[1])}}catch{return null}
}
function kopfPdf(p,t,u,bild){const w=bild?Math.min(165,Math.round(121*bild.w/bild.h)):0;p.foto(p.R-w,26,w);p.y=62;p.text(t,{g:23,b:1,w:Math.min(310,p.R-p.L-w-20),h:1.2,nach:3});p.text(u,{g:11.5,c:gecko().druck[2],w:300})}
function pdfArzt(bild){
  const n=C.name.trim(),p=pdf(`${n||gecko().n}: Übersicht für den Tierarzt`,bild),g=E.filter(e=>e.k==='weight'),c=letzte('length'),b=bilanz(),kl=letzte('climate'),l=letzte('feed',e=>gefressen(e)>0);
  kopfPdf(p,n||gecko().n,`Übersicht für den Tierarzt, ${lang(heute())}`,bild);p.y+=8;
  const kv=(a,v)=>{if(!v)return;const w=p.y<150?bild&&bild.w>bild.h*1.1?150:190:377;if(!p.passt(p.umbruch(v,w,10.5).length*14.7))p.seite();const y0=p.y;p.text(a,{w:112,c:gecko().druck[2]});p.y=y0;p.text(v,{x:p.L+118,w})};
  kv('Tier',`${gecko().lang} (${gecko().lat})`+({m:', Männchen',w:', Weibchen'}[C.sex]||''));kv('Alter',alter()&&`etwa ${alter()}`);kv('Gewicht',g[0]&&`${de(g[0].g)} g, gewogen am ${lang(echt(g[0]))}`);kv('Länge',c&&`${de(c.cm)} cm, gemessen am ${lang(echt(c))}`);
  p.y=Math.max(p.y,166);
  if(C.arzt.trim()){p.titel('Darum geht es');p.text(C.arzt.trim())}
  const hi=hinweise();if(hi.length){p.titel('Auffällig in den Einträgen');for(const h of hi)p.text(nb(`${h.t.replace(/\.$/,'')}. ${h.x.replace(/ Den Rhythmus änderst.*$/,'').replace(/ Vielleicht fehlt.*$/,'').replace(/ Wieg ihn.*$/,'')}`),{nach:2})}
  p.titel('Fütterung, letzte 30 Tage');
  if(b.f.length){kv('Gefüttert',`an ${b.tg} von ${Math.min(30,b.erst)} Tagen, ${b.br?`zusammen ${b.ge-b.br} Insekten und ${b.br} ${b.br===1?'Portion':'Portionen'} Fruchtbrei`:`im Schnitt ${de(b.schnitt)} Insekten je Futtertag`}`);kv('Übrig gelassen',`${Math.round(b.rest)} %`);kv(b.br?'Futter':'Futtertiere',fest(b.top.map(([k,v])=>`${v} ${tier(k).p}`).join(', ')));kv('Bestäubt mit',b.pu.map(([a,z])=>`${a} (${z}-mal)`).join(', ')||'nichts');if(l)kv('Zuletzt',`${lang(l.tag)}: ${titel(l)}`)}else p.text('Keine Fütterung eingetragen.');
  p.titel('Häutung, Kot, '+ton().m);for(const[k,a]of[['shed','Häutung'],['poop','Kot'],['call',ton().m]]){const{l:t,ab}=beobachtung(k);kv(a,t.length?`zuletzt am ${lang(t[0])}${ab?`, im Schnitt ${ab===1?'jeden Tag':`alle ${ab} Tage`}`:''}`:'nicht eingetragen')}
  const uv=letzte('task',e=>e.ref==='uvb'),kh=HOEHEN.map(([h,,wo])=>[wo,[h+'t',h+'h'].map(k=>{const w=messwert(k);return w&&[w.text+(k[1]==='h'?' Luftfeuchtigkeit':''),lang(w.t.slice(0,10))]}).filter(Boolean)]).filter(x=>x[1].length);
  if(kl||uv){p.titel('Haltung');if(!kh.length&&kl)kv('Klima',`${titel(kl)}, gemessen am ${lang(echt(kl))}`);
    for(const[wo,w]of kh)kv('Klima '+wo,w.every(x=>x[1]===w[0][1])?`${w.map(x=>x[0]).join(', ')}, gemessen am ${w[0][1]}`:w.map(x=>`${x[0]} am ${x[1]}`).join(', '));if(uv)kv('UVB-Lampe',`zuletzt gemessen oder getauscht am ${lang(uv.tag)}`)}
  if(g.length>1){p.titel('Gewicht');const a=g.slice(0,24).reverse(),t0=+datum(a[0].t),t1=+datum(a[a.length-1].t),w=a.map(e=>e.g),lo=Math.min(...w),hi_=Math.max(...w),dh=hi_-lo||1;
    if(!p.passt(112))p.seite();const y0=p.y+12,X=e=>p.L+36+(+datum(e.t)-t0)/((t1-t0)||1)*250,Y=e=>y0+74-(e.g-lo)/dh*66;
    p.strich(p.L+36,y0+82,p.L+290,y0+82);p.zug(a.map(e=>[X(e),Y(e)]),gecko().druck[1],1.6);for(const e of a)p.feld(X(e)-2.2,Y(e)-2.2,4.4,4.4,gecko().druck[0]);
    p.wort(`${de(hi_)} g`,p.L,y0+11,8.5,{c:gecko().druck[2]});p.wort(`${de(lo)} g`,p.L,y0+77,8.5,{c:gecko().druck[2]});p.wort(kurz(echt(a[0])),p.L+36,y0+95,8.5,{c:gecko().druck[2]});const e_=kurz(echt(a[a.length-1]));p.wort(e_,p.L+290-p.breit(e_,8.5),y0+95,8.5,{c:gecko().druck[2]});
    g.slice(0,7).forEach((e,i)=>{p.wort(lang(echt(e)),p.L+322,y0+8+i*14,10,{c:gecko().druck[2]});const v=`${de(e.g)} g`;p.wort(v,p.R-p.breit(v,10,1),y0+8+i*14,10,{b:1})});p.y=y0+104}
  const no=E.filter(e=>e.note&&seit(e.tag)<=60&&e.k!=='moment').slice(0,14);if(no.length){p.titel('Notizen, letzte 60 Tage');for(const e of no)kv(lang(e.tag),e.k==='note'?e.note:`${titel(e)}: ${e.note}`)}
  return p.blob();
}
function pdfUrlaub(bild){
  const n=C.name.trim(),u=urlaub(),q=plan(u),p=pdf(`Pflegeplan für ${n||'den '+gecko().n}`,bild),von=datum(u.von),bis=datum(u.bis);
  kopfPdf(p,`Pflegeplan für ${n||'den '+gecko().n}`,`${von.getDate()}. ${MOL[von.getMonth()]}${von.getFullYear()!==bis.getFullYear()?' '+von.getFullYear():''} bis ${lang(u.bis)}`,bild);
  p.y=Math.max(p.y+6,154);
  const st=E.filter(e=>e.k==='feed').slice(0,20).map(e=>+uhr(e.t).slice(0,2)+(+uhr(e.t).slice(0,2)<WECHSEL?24:0)),h=st.length>2?Math.round(median(st))%24:null;
  p.titel('So geht es');
  p.text(`Futter: ${u.futter||'siehe Vorrat'}${q.alle>1?`, alle ${q.alle} Tage`:', jeden Tag'}${h!=null?`, am besten gegen ${h} Uhr`:''}.`);
  if(q.tage.some(t=>t.pulver.length))p.text('Pulver: Insekten mit etwas Pulver in eine Dose geben, kurz schwenken, dann gleich verfüttern. Welches Pulver dran ist, steht im Plan.');
  if(q.taeglich.length)p.text(`Jeden Tag: ${und(q.taeglich)}.`);
  if(u.text.trim()){p.titel('Wichtig');p.text(u.text.trim())}
  if(u.tel.trim()){p.titel('Erreichbar');p.text(u.tel.trim(),{b:1})}
  p.titel('Plan zum Abhaken');
  const S_=[p.L+22,p.L+98,p.L+256,p.L+372],kopf=()=>{p.y+=4;const y0=p.y;[['Tag',0],['Füttern',1],['Pulver',2],['Aufgaben',3]].forEach(([t,i])=>p.wort(t,S_[i],y0+10,9.5,{b:1,c:gecko().druck[2]}));p.y=y0+15;p.strich(p.L,p.y,p.R,p.y,gecko().druck[4],1)};kopf();
  for(const t of q.tage){const d=datum(t.k),a=[[`${WT[d.getDay()]}, ${d.getDate()}. ${MO[d.getMonth()]}`,74,1],[t.futter?u.futter||'ja':'–',150],[t.futter?t.pulver.join(', ')||'ohne':'',110],[t.tun.join(', '),122]].map(([x,w,b])=>[p.umbruch(x,w,10,b),b]),z=Math.max(...a.map(x=>x[0].length)),ho=z*13+8;
    if(!p.passt(ho)){p.seite();kopf()}
    const y0=p.y;p.kasten(p.L+2,y0+5,10);a.forEach(([l,b],i)=>l.forEach((x,j)=>p.wort(x,S_[i],y0+14+j*13,10,{b})));p.y=y0+ho;p.strich(p.L,p.y,p.R,p.y)}
  return p.blob();
}

/* ---------- Blätter (Eingaben von unten) ---------- */
const feld=(id,t,ein,o='')=>`<label class="f"><span>${t}</span><span class="${ein?'mit':''}"><input data-f="${id}" id="f-${id}" inputmode="decimal" autocomplete="off" value="${esc(B.d[id]??'')}" ${o}>${ein?`<em>${ein}</em>`:''}</span></label>`;
const messfeld=(id,t,ein,o='')=>`<span class="mit"><input data-f="${id}" id="f-${id}" inputmode="decimal" autocomplete="off" aria-label="${t}" value="${esc(B.d[id]??'')}" ${o}><em>${ein}</em></span>`;
const textfeld=(id,t,ph='',max=60)=>`<label class="f"><span>${t}</span><input type="text" data-f="${id}" id="f-${id}" autocomplete="off" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(B.d[id]??'')}"></label>`;
const notizfeld=(ph='')=>`<label class="f"><span>Notiz</span><textarea data-f="note" rows="2" placeholder="${esc(ph)}">${esc(B.d.note??'')}</textarea></label>`;
const wann=()=>B.alt?`<label class="f"><span>Wann</span><input type="datetime-local" data-f="when" value="${esc(B.d.when||'')}"></label>`:wannFeld(B.d);
const fertig=(e,text)=>{const alt=B.alt,vorher=alt&&roh(alt),id=sichere(e,alt);zu();alt?melde('Geändert',()=>sichere(vorher,finde(id)||alt)):melde(text,zurueckNehmen(id));return id};
const zeit=()=>zeitOk(B.d.when)?B.d.when.slice(0,16):jetzt();
const dazu=()=>(B.d.note||'').trim()||null;
const einfach=(k,t,ph)=>({t,h:wann()+notizfeld(ph),save(){fertig({k,t:zeit(),note:dazu()},t+' eingetragen')}});
const zuletztWert=(k,q,u)=>{const e=letzte(k,e=>e[q]!=null&&(!B.alt||e.id!==B.alt.id));return e?`placeholder="zuletzt ${esc(de(e[q],2))}"`:''};
const anders=(k,q,v,u)=>{const e=letzte(k,e=>e[q]!=null);if(!e||e.tag===heute())return'';const d=v-e[q];return d?`, ${de(Math.abs(d))} ${u} ${d>0?'mehr':'weniger'} als am ${kurz(echt(e))}`:''};
const knoepfe=(a,l)=>`<div class="vorgaben">${l.map(x=>`<button type="button" data-a="${a}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
const BLATT={
  feed:()=>({t:B.alt?'Fütterung ändern':D.sheet.when?'Fütterung nachtragen':'Fütterung',h:formular('sheet',true),save(){const d=D.sheet;if(!summe(d))return'Wähl mindestens ein Futtertier und die Anzahl.';fertig(satzZuEintrag(d),'Eingetragen');einkauf()}}),
  shed:()=>einfach('shed','Häutung','zum Beispiel: Zehen frei, Haut komplett gefressen'),
  poop:()=>einfach('poop','Kot','zum Beispiel: fest, Harnsäure weiß'),
  mood:()=>({t:B.alt?'Zutrauen ändern':'Wie war er?',h:(B.alt?`<div data-p="mut">${mutKnoepfe(B.d.v)}</div>`:mutKnoepfe())+(B.alt?wann()+notizfeld():''),i:B.alt?'':'Ein Tipp trägt es gleich ein.',save:B.alt?()=>{fertig({k:'mood',t:zeit(),v:B.d.v,note:dazu()},'')}:null}),
  note:()=>({t:'Notiz',h:notizfeld('Was ist dir aufgefallen?')+wann(),save(){const n=dazu();if(!n)return'Schreib kurz auf, was dir aufgefallen ist.';fertig({k:'note',t:zeit(),note:n},'Notiz eingetragen')}}),
  call:()=>({t:ton().e,h:feld('c','Wie oft','-mal')+wann()+notizfeld('zum Beispiel: '+ton().bsp),save(){const c=zahl(B.d.c)||1;fertig({k:'call',t:zeit(),c:Math.max(1,Math.min(99,Math.round(c))),note:dazu()},ton().e+' eingetragen')}}),
  weight:()=>({t:'Gewicht',h:feld('g','Wie schwer?','g','autofocus '+zuletztWert('weight','g'))+wann()+notizfeld(),save(){const g=zahl(B.d.g);if(!(g>0&&g<2000))return`Gib das Gewicht in Gramm ein, zum Beispiel ${gecko().bsp[0]}.`;const t=anders('weight','g',g,'g');fertig({k:'weight',t:zeit(),g,note:dazu()},`${de(g)} g eingetragen${B.d.when?'':t}`)}}),
  length:()=>({t:'Länge',h:feld('cm','Von der Schnauze bis zur Schwanzspitze','cm','autofocus '+zuletztWert('length','cm'))+wann()+notizfeld(),save(){const c=zahl(B.d.cm);if(!(c>0&&c<100))return`Gib die Länge in Zentimetern ein, zum Beispiel ${gecko().bsp[1]}.`;const t=anders('length','cm',c,'cm');fertig({k:'length',t:zeit(),cm:c,note:dazu()},`${de(c)} cm eingetragen${B.d.when?'':t}`)}}),
  plus:()=>({t:'Eintragen',i:`*Häutung, Kot und ${ton().e}* sind mit einem Tipp eingetragen, mit der Uhrzeit von jetzt. Alles andere füllst du kurz aus.\nWar es früher am Tag oder an einem anderen Tag, tipp danach unten auf „Ergänzen“.`,
    h:`<div class="wahl">${['feed','shed','poop','call','mood','weight','length','climate','moment','note','stock'].map(k=>`<button type="button" class="${k}_" data-a="neu" data-v="${k}">${k==='feed'?art((letzte('feed',e=>e.food.length)?tier(letzte('feed',e=>e.food.length).food[0].f):tier('heimchen')).art):ico(ART_[k][1])}<span>${ART_[k][0]}</span></button>`).join('')}</div>`}),
  climate:()=>{const alt=B.alt&&!klimaText(B.alt).length; // ein Eintrag von früher, ohne Höhen
    return{t:'Klima',h:(alt?`<div class="drei">${feld('warm','Warm','°C')}${feld('cool','Kühl','°C')}${feld('hum','Feuchte','%')}</div>`:
      `<div class="messen"><i></i><small>Temperatur</small><small>Luft­feuchtigkeit</small>${HOEHEN.map(([h,n])=>`<b>${schicht(h)}${n}</b>${messfeld(h+'t',n+', Temperatur in °C','°C',B.d.hoehe===h?'autofocus':'')}${messfeld(h+'h',n+', Luftfeuchtigkeit in %','%')}`).join('')}</div>`)+wann()+notizfeld('zum Beispiel: nach dem Beregnen'),
    save(){const e={k:'climate',t:zeit(),note:dazu()},l=alt?ALTKLIMA:KLIMA,feucht=k=>k==='hum'||k[1]==='h';for(const k of l){const v=zahl(B.d[k]);if(v==null)continue;if(feucht(k)?v<0||v>100:v<-20||v>80)return'Ein Wert passt nicht: Temperatur in °C, Luftfeuchtigkeit von 0 bis 100 %.';e[k]=v}
      if(!l.some(k=>e[k]!=null))return'Gib mindestens einen Messwert ein.';fertig(e,'Messwerte eingetragen')}}},
  task:()=>({t:B.alt?B.alt.name||'Aufgabe':'Aufgabe',h:wann()+notizfeld(),save(){fertig({k:'task',t:zeit(),ref:B.alt.ref,name:B.alt.name,note:dazu()},'Eingetragen')}}),
  moment:()=>({t:B.alt?(B.alt.img?'Foto ändern':'Meilenstein ändern'):S.as?'Foto oder Meilenstein':'Meilenstein',
    h:`${S.as||B.d.img?`<div class="fotofeld" data-p="foto"></div>`:''}${S.as?`<label class="btn${B.d.img||B.neuBild?'':' hell'}" style="cursor:pointer">${ico('foto')}<span data-p="fotot">Foto wählen oder aufnehmen</span><input type="file" accept="image/*" id="fotowahl" class="sr"></label>`:''}
      ${textfeld('n','Was war los? (freiwillig)','zum Beispiel: Umzug ins neue Terrarium',60)}${B.alt?'':knoepfe('vorschlag',['Eingezogen','Neues Terrarium','Erste Häutung','Beim Tierarzt'])}${wann()}${notizfeld()}`,
    nach(){fotoZeigen()},
    async save(){const n=(B.d.n||'').trim(),b=B,alt=B.alt,fuer=GECKO.id;if(b.laedt)return;if(!n&&!b.neuBild&&!b.d.img)return S.as?'Wähl ein Foto oder schreib auf, was los war.':'Schreib kurz auf, was los war.';
      const e={k:'moment',t:zeit(),n:n||null,note:dazu(),img:b.d.img||null,iw:b.d.iw||null,ih:b.d.ih||null};
      if(b.neuBild){const k=$('[data-a=bsave]',blatt);b.laedt=true;k.disabled=true;k.textContent='Foto wird gespeichert';
        try{const c=b.neuBild,bl=await new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(new Error('leer')),'image/jpeg',.86)),r=await S.as.upload(bl);e.img=r.id;e.iw=c.width;e.ih=c.height}
        catch(x){b.laedt=false;if(B!==b)return;k.disabled=false;k.textContent=alt?'Speichern':'Eintragen';return x&&x.code==='quota_exceeded'?'Der Speicher auf diesem Gerät ist voll. Schaff Platz oder trag den Tag ohne Foto ein.':'Das Foto ließ sich nicht speichern. Versuch es noch einmal.'}
        b.laedt=false;if(B!==b){sichere(e,alt,fuer);return melde('Foto eingetragen')}}
      fertig(e,e.img?'Foto eingetragen':'Meilenstein eingetragen')}}),
  vergleich:()=>{const l=E.filter(e=>e.k==='moment'&&e.img),d=B.d;d.a=finde(d.a)?d.a:l[l.length-1].id;d.b=finde(d.b)?d.b:l[0].id;const fig=k=>{const e=finde(d[k]),g=E.find(x=>x.k==='weight'&&x.t<=e.t),a=alterIn(e.tag);return`<figure>${fotoBild(e.img,`alt="${esc(titel(e))}"`)}<small>${esc([a&&`${a} alt`,g&&de(g.g)+' g'].filter(Boolean).join(', '))||'&nbsp;'}</small><label class="f"><span class="sr">Foto wählen</span><select data-f="${k}" data-neu>${l.map(x=>`<option value="${esc(x.id)}"${x.id===e.id?' selected':''}>${esc(kurz(echt(x))+(x.n?`: ${x.n}`:''))}</option>`).join('')}</select></label></figure>`};
    return{t:'Vergleich',h:`<div class="vergleich">${fig('a')}${fig('b')}</div>`}},
  hinweise:()=>{const l=hinweise();if(!l.length)return{t:'Hinweise',h:'<p class="mute">Gerade fällt nichts auf.</p>'};return{t:l.length>1?'Hinweise':'Hinweis',h:l.map(h=>`<div class="karte hinw"><h3>${ico(h.i)}${esc(nb(h.t))}</h3><p>${esc(nb(h.x))}</p><button type="button" class="link" data-a="still" data-v="${esc(h.id)}">7 Tage ausblenden</button></div>`).join('')+`<p class="mute">Das liest die App nur aus deinen Einträgen, es ist keine Diagnose. Wirkt er schlapp oder frisst länger nicht, frag einen Tierarzt, der sich mit Reptilien auskennt.</p><div class="btns"><button type="button" class="btn" data-a="seite" data-v="zettel">${ico('zettel')}Zettel für den Tierarzt</button></div>`}},
  stock:()=>BLATT.vorrat(),
  vorrat:()=>{const l=C.feeders.filter(f=>(f.on&&!f.gone&&f.id!=='brei')||f.id===B.d.f).map(f=>tier(f.id));if(B.d.f&&!l.some(f=>f.id===B.d.f))l.push(tier(B.d.f));B.d.f=B.d.f||l[0]&&l[0].id;B.d.art=B.d.art||'add';return{t:B.d.gekauft?'Wie viele hast du gekauft?':'Vorrat',
    h:`<label class="f"><span>Futtertier</span><select data-f="f">${l.map(f=>`<option value="${esc(f.id)}"${f.id===B.d.f?' selected':''}>${esc(f.p)}</option>`).join('')}</select></label>${B.d.gekauft?'':`<div class="f"><span>Was willst du eintragen?</span><div data-p="art">${seg('vorratart',B.d.art,[['add','Nachgekauft'],['set','Neu gezählt']])}</div></div>`}${feld('z','Anzahl','Stück','inputmode="numeric"')}${B.alt?wann():knoepfe('stueck',['25','50','100','250'])}`,
    save(){const n=zahl(B.d.z);if(!(n>=0&&n<100000)||(B.d.art==='add'&&!n))return'Gib die Anzahl ein, zum Beispiel 50.';fertig({k:'stock',t:zeit(),f:B.d.f,add:B.d.art==='add'?Math.round(n):null,set:B.d.art==='set'?Math.round(n):null},'Vorrat eingetragen');einkauf()}}},
  notiz:()=>({t:'Notiz ändern',h:`<label class="f"><span>Was steht an?</span><textarea data-f="n" id="f-n" rows="2" maxlength="200">${esc(B.d.n)}</textarea></label><div class="f"><span>Wofür</span><div data-p="zw">${zweckWahl()}</div></div>`,
    save(){const n=(B.d.n||'').trim();if(!n)return'Schreib kurz auf, was ansteht.';schreibe([notiz(B.alt.id,{...B.alt,n,w:B.d.w})]);zu();melde('Notiz geändert')},
    del(){const z=B.alt;zu();notizWeg(z)}}),
  aufgabe:()=>({t:B.alt?'Aufgabe ändern':'Neue Aufgabe',h:textfeld('n','Was ist zu tun?','zum Beispiel: Moos besprühen')+feld('d','Alle wie viele Tage?','Tage','inputmode="numeric"')+notizfeld('Hinweis, der beim Öffnen hier steht'),
    save(){const n=(B.d.n||'').trim(),d=Math.round(zahl(B.d.d)||0);if(!n)return'Gib der Aufgabe einen Namen.';if(!(d>=1&&d<=3650))return'Gib den Abstand in Tagen ein, zum Beispiel 14.';const a={id:B.alt?B.alt.id:neueId(),n,d,note:(B.d.note||'').trim()};einstellen({tasks:B.alt?C.tasks.map(x=>x.id===a.id?a:x):[...C.tasks,a]});zu();melde('Aufgabe gespeichert')},
    del:B.alt?()=>{const vorher=C.tasks;einstellen({tasks:C.tasks.map(x=>x.id===B.alt.id?{...x,gone:true}:x)});zu();melde('Aufgabe gelöscht',()=>einstellen({tasks:vorher}))}:null}),
  profil:()=>{const j=new Date().getFullYear();return{t:'Profil',h:textfeld('name','Name',`Wie heißt dein ${gecko().n}?`,30)+`<div class="f"><span>Geschlecht</span><div data-p="sex">${seg('sex',B.d.sex,[['m','Männchen'],['w','Weibchen'],['','unbekannt']])}</div></div><div class="f"><span>Geschlüpft (ungefähr reicht)</span><div class="zwei"><select data-f="bm" aria-label="Monat"><option value="">Monat</option>${MOL.map((m,i)=>`<option value="${p2(i+1)}"${B.d.bm===p2(i+1)?' selected':''}>${m}</option>`).join('')}</select><select data-f="by" aria-label="Jahr"><option value="">Jahr</option>${Array.from({length:31},(_,i)=>`<option${B.d.by===String(j-i)?' selected':''}>${j-i}</option>`).join('')}</select></div></div>`,
    save(){const by=B.d.by,bm=B.d.bm;einstellen({name:(B.d.name||'').trim(),sex:B.d.sex||'',born:by?`${by}-${bm||'01'}`:''});zu();melde('Profil gespeichert')}}},
  art:()=>{const neu=artOffen,mein=id=>{const b=logbuch(id);return b&&(b.n||b.z||b.name)?1:0};return{neu, // die eigenen Geckos stehen vorn
    t:neu?'Welche Geckoart hast du?':'Geckoart',i:'Jede Geckoart hat ihr eigenes Logbuch: Einträge, Fotos, Aufgaben, Vorrat, Tafel und Sicherung sind getrennt. Du kannst jederzeit wechseln, dabei geht nichts verloren.\nDie Art bestimmt auch Farben, Bilder und Texte der App und die Vorschläge für Futter und Aufgaben.',
    h:`<div class="arten" role="group" aria-label="Geckoart">${Object.entries(ARTEN).sort((a,b)=>mein(b[0])-mein(a[0])).map(([id,a])=>`<button type="button" class="artk" data-art="${id}" data-a="artwahl" data-v="${id}" aria-pressed="${!artOffen&&id===GECKO.id}"><img src="${GECKO.bild('karte',id)}" width="360" height="250" alt="" decoding="async"><b>${esc(a.kurz||a.lang)}</b>${artZeile(id)}<i>${ico('haken')}</i></button>`).join('')}</div><div class="artx" data-p="artx" aria-live="polite">${artOffen?`<button type="button" class="btn" data-a="blatt" data-v="daten">${ico('kiste')}Ich habe schon eine Sicherung</button>`:artText()}</div>`,
    nach:umsehen,knopf:'Fertig',save(){if(neu&&artOffen)return'Tippe zuerst auf deine Geckoart.';zu();if(neu)frisch()}}},
  ziele:()=>({t:'Zielwerte',i:'Trag ein, was für dein Terrarium gilt. Was du leer lässt, zählt nicht.\nLiegt ein Messwert daneben, meldet sich die App unter „Füttern“.',
    h:HOEHEN.map(([h,n])=>`<div class="messen"><b>${schicht(h)}${n}</b><small>ab</small><small>bis</small>${[['t','Temperatur','°C'],['h','Luft­feuchtigkeit','%']].map(([q,w,u])=>`<span>${w}</span>${[' ab',' bis'].map((x,i)=>messfeld(h+q+i,n+', '+w.replace('\u00ad','')+x,u)).join('')}`).join('')}</div>`).join(''),
    save(){const g={};for(const k of KLIMA){const a=zahl(B.d[k+'0']),b=zahl(B.d[k+'1']);if(a!=null&&b!=null&&a>b)return`${HOEHEN.find(x=>x[0]===k[0])[1]}, ${k[1]==='t'?'Temperatur':'Luftfeuchtigkeit'}: Bei „ab“ muss der kleinere Wert stehen.`;g[k]=[a,b]}einstellen({goal:g});zu();melde('Zielwerte gespeichert')}}),
  tiere:()=>({t:'Futtertiere',i:'Eingeschaltete Tiere stehen beim Füttern zur Auswahl. Mit dem Pfeil rückt eines nach vorn.',h:`<div data-p="tl">${tierListe()}</div><div class="zwei" style="grid-template-columns:minmax(0,1fr) auto;align-items:end">${textfeld('neu','Eigenes Futtertier','zum Beispiel: Regenwurm',24)}<button type="button" class="btn" data-a="tierneu" style="min-height:50px">Dazu</button></div>`}),
  pulver:()=>({t:'Bestäubung und Rhythmus',i:'1 Tag heißt: bei jeder Fütterung. Das Pulver ist dann schon vorausgewählt.\nBei mehr Tagen zählt die App ab dem letzten Tag, an dem du es eingetragen hast, und zeigt, wann es wieder dran ist.',h:`${B.d.l.map((x,i)=>`<div class="pzeile"><label class="f"><span>${i?'<span class="sr">Name</span>':'Name'}</span><input type="text" data-i="${i}" data-g="n" maxlength="30" value="${esc(x.n)}"></label><label class="f"><span>${i?'<span class="sr">Kürzel</span>':'Kürzel'}</span><input type="text" data-i="${i}" data-g="s" maxlength="3" value="${esc(x.s)}"></label><label class="f"><span>${i?'<span class="sr">Alle Tage</span>':'Tage'}</span><input inputmode="numeric" data-i="${i}" data-g="d" maxlength="3" value="${esc(x.d)}"></label><button type="button" class="rund" data-a="pulverweg" data-v="${i}" aria-label="${esc(x.n||'Pulver')} entfernen">${ico('weg')}</button></div>`).join('')}<div class="btns"><button type="button" class="btn" data-a="pulverneu">${ico('mehr')}Weiteres Pulver</button></div>`,
    save(){const l=[];for(const x of B.d.l){const n=String(x.n).trim(),d=Math.round(zahl(x.d)||0);if(!n)return'Gib jedem Pulver einen Namen.';if(!(d>=1&&d<=365))return`Gib bei ${n} einen Abstand von 1 bis 365 Tagen ein.`;l.push({id:x.id,n,s:String(x.s).trim()||n.slice(0,2),d})}
      einstellen({dust:[...l,...C.dust.filter(x=>!l.some(y=>y.id===x.id)).map(x=>({...x,gone:true}))]});D.home.dust=null;zu();melde('Rhythmus gespeichert')}}),
  daten:()=>{const l=logbuecher(),mehr=l.length>1,wann=b=>b.saved?`zuletzt ${vor(b.saved)}`:'noch nie gespeichert';return{t:'Daten sichern',i:'Löschst du die App, sind alle Einträge weg. Leg deshalb ab und zu eine Sicherung ab, zum Beispiel in iCloud Drive. Darin stecken Einträge, Tafel, Einstellungen und Fotos.\nJede Geckoart hat ihre eigene Sicherung. Beim Einlesen erkennt die App, zu welcher sie gehört, und es kommt nur dazu, was dort noch fehlt.\nDie Tabelle öffnest du mit Excel oder Numbers.',nach:umsehen,
    h:`<p class="mute">${!mehr&&E.length?`${E.length===1?'1 Eintrag':E.length+' Einträge'} seit dem ${esc(lang(E[E.length-1].tag))}, nur`:'Alles liegt nur'} auf diesem Gerät</p><div class="karte zeilen">${l.map(b=>`<button type="button" class="row weiter${ungesichert(b)?' due':''}" data-a="json" data-v="${b.id}"><span class="bild${mehr?` artbild" data-art="${b.id}`:''}">${mehr?`<img src="${GECKO.bild('karte',b.id)}" alt="">`:ico('kiste')}</span><span><b>${mehr?esc(ARTEN[b.id].n)+' sichern':'Sicherung speichern'}</b><small>${esc([mehr&&b.name,wann(b)].filter(Boolean).join(', '))}</small></span>${ico('rechts')}</button>`).join('')}<label class="row weiter" style="cursor:pointer"><span class="bild">${ico('hoch')}</span><span><b>Sicherung einlesen</b></span><input type="file" accept=".json,application/json" id="einlesen" class="sr">${ico('rechts')}</label><button type="button" class="row weiter" data-a="csv"><span class="bild">${ico('verlauf')}</span><span><b>Als Tabelle speichern</b>${mehr?`<small>vom ${esc(gecko().n)}</small>`:''}</span>${ico('rechts')}</button></div>`}}};
const tierListe=()=>C.feeders.filter(f=>!f.gone&&(f.id!=='brei'||f.on||gecko().brei)).map((f,i)=>{const x=tier(f.id);return`<div class="row" style="grid-template-columns:44px minmax(0,1fr) auto auto auto"><span class="bild tier">${art(x.art)}</span><b>${esc(x.liste)}</b>${KAT[f.id]?'<span></span>':`<button type="button" class="rund" data-a="tierweg" data-v="${esc(f.id)}" aria-label="${esc(x.p)} entfernen">${ico('weg')}</button>`}<button type="button" class="rund" data-a="tierhoch" data-v="${esc(f.id)}" aria-label="${esc(x.liste)} nach vorn"${i?'':' style="visibility:hidden"'}>${ico('hoch')}</button><label class="schalter"><input type="checkbox" data-tier="${esc(f.id)}" aria-label="${esc(x.liste)} anbieten"${f.on?' checked':''}><i></i></label></div>`}).join('');
const zweckWahl=()=>seg('zweckblatt',B.d.w,[['tier','Fürs Tier besorgen'],['kauf','Besorgen'],['tun','Erledigen']]);
const eintragWeg=e=>{loesche(e);if(e.img&&S.as)muell(e);melde('Gelöscht',()=>sichere(roh(e),e))};
const notizWeg=z=>{schreibe([notiz(z.id,null)]);melde('Notiz gelöscht',()=>schreibe([notiz(z.id,z)]))};
const ausgefuellt=b=>JSON.stringify([b.d,b.type==='feed'?D.sheet:0]);
function auf(type,d={},alt=null){B={type,d,alt};zeigBlatt();B.leer=ausgefuellt(B)}
function zeigBlatt(){blaseZu(true);const s=B.def=BLATT[B.type]();
  if(B.alt&&ART_[B.alt.k]&&!s.del)s.del=()=>{const e=B.alt;zu();eintragWeg(e)};
  blatt.innerHTML=`<div class="blatt"><header class="himmel"><h2 id="blatt-t" tabindex="-1">${esc(s.t)}</h2>${s.i?info(s.t,s.i):''}<button type="button" class="rund" data-a="zu" aria-label="Schließen">${ico('x')}</button></header>${s.h}<p class="fehler" role="alert" hidden></p>${s.save||s.del?`<div class="fuss">${s.del?`<button type="button" class="btn" data-a="bdel" style="min-height:56px">${ico('weg')}Löschen</button>`:''}${s.save?`<button type="button" class="cta" data-a="bsave">${s.knopf||(B.alt||['profil','ziele','pulver','aufgabe'].includes(B.type)?'Speichern':'Eintragen')}</button>`:''}</div>`:''}</div>`;
  if(!blatt.open){blatt.showModal();blatt.scrollTop=0;if(!$('[autofocus]',blatt))$('#blatt-t').focus({preventScroll:true})} // sonst umrahmt Safari den ersten Knopf
  if(B.type==='feed')formBauen('sheet');
  s.nach&&s.nach();
}
function zu(ohne){B=null;if(!blatt.open)return;if(ohne!==true)abtauchen(blatt);blatt.close()}
blatt.addEventListener('close',()=>{B=null;blaseZu(true);blatt.innerHTML=''});
blatt.addEventListener('click',e=>{if(e.target===blatt)zu()});
blatt.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input:not([type=checkbox],[type=file])')){e.preventDefault();B.type==='tiere'?A.tierneu():B.def.save&&A.bsave()}});

/* ---------- Fotos ---------- */
function fotoZeigen(){const f=$('[data-p=foto]',blatt);if(!f)return;f.textContent='';const n=B.neuBild;
  if(n){n.className='vorschau';f.append(n)}else if(B.d.img){f.innerHTML=fotoBild(B.d.img,'class="vorschau" alt=""')}
  const t=$('[data-p=fotot]',blatt);if(t){t.textContent=n||B.d.img?'Anderes Foto':'Foto wählen oder aufnehmen';t.parentNode.classList.toggle('hell',!(n||B.d.img))}}
async function verkleinern(file){ // längste Seite 1600 Pixel, aufrecht wie aufgenommen
  let b;try{b=await createImageBitmap(file,{imageOrientation:'from-image'})}catch{b=await new Promise((ok,no)=>{const i=new Image(),u=URL.createObjectURL(file);i.onload=()=>ok(i);i.onerror=no;i.src=u})}
  const w=b.naturalWidth||b.width,h=b.naturalHeight||b.height,k=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
  const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(b,0,0,c.width,c.height);b.close&&b.close();return c;
}
async function aufnahme(file){ // Aufnahmezeit aus einem JPEG (EXIF DateTimeOriginal), damit ältere Fotos am richtigen Tag landen
  try{const v=new DataView(await file.slice(0,262144).arrayBuffer());if(v.getUint16(0)!==0xffd8)return null;
    for(let i=2;i+4<v.byteLength;){const m=v.getUint16(i),l=v.getUint16(i+2);if((m&0xff00)!==0xff00)return null;
      if(m===0xffe1&&v.getUint32(i+4)===0x45786966){const t=i+10,le=v.getUint16(t)===0x4949,u2=o=>v.getUint16(t+o,le),u4=o=>v.getUint32(t+o,le),such=(o,tag)=>{for(let j=0,n=u2(o);j<n;j++)if(u2(o+2+j*12)===tag)return u4(o+2+j*12+8);return null};
        const ex=such(u4(4),0x8769),z=ex&&such(ex,0x9003);if(!z)return null;let s='';for(let j=0;j<16;j++)s+=String.fromCharCode(v.getUint8(t+z+j));
        const d=s.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)$/);return d&&d[1]>'2000'?`${d[1]}-${d[2]}-${d[3]}T${d[4]}:${d[5]}`:null}
      i+=2+l}}catch{}return null}
async function fotoWaehlen(file){const b=B;try{const[c,t]=await Promise.all([verkleinern(file),aufnahme(file)]);if(B!==b)return;b.neuBild=c;fotoZeigen();
    if(t&&!b.d.when&&t<=jetzt()){b.d.when=t;const w=$('[data-p=wann]',blatt);if(w){const i=$('input',w);i.hidden=false;i.value=t;$$('.seg button',w).forEach(x=>x.setAttribute('aria-pressed',x.dataset.v==='x'))}}
    $('.fehler',blatt).hidden=true}
  catch{if(B===b)fehlerBlatt('Das Bild ließ sich nicht öffnen. Versuch es mit einem anderen Foto.')}}
// Ein gelöschtes Foto erst entfernen, wenn „Rückgängig“ nicht mehr zur Wahl steht
function muell(e){const art=GECKO.id;setTimeout(()=>{if(art!==GECKO.id||finde(e.id)||E.some(x=>x.img===e.img))return;S.as.delete(e.img).catch(()=>{})},12000)}

/* ---------- Hinweis mit Rückgängig ---------- */
let tzeit=0,tAb=0,tWeg=null;
function meldeWeg(){const t=$('#toast');if(t.hidden||tWeg)return;const a=tWeg=regt(t,[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 24px'}],170,'ease-in');if(!a)return t.hidden=true;a.onfinish=()=>{if(tWeg===a){tWeg=null;t.hidden=true}}}
function melde(text,zurueck,mehr,frage,eigen){const t=$('#toast'),ab=tAb=Date.now()+350;clearTimeout(tzeit);if(tWeg){tWeg.cancel();tWeg=null}
  t.innerHTML='<div class="zeile"><span></span></div>';const z=$('.zeile',t);$('span',z).textContent=text;
  const k=(n,f)=>{const b=document.createElement('button');b.type='button';b.textContent=n;b.onclick=()=>{if(Date.now()<ab)return;t.hidden=true;f()};z.append(b)};
  if(mehr)k('Ergänzen',mehr);if(zurueck)k('Rückgängig',zurueck);if(eigen)k(...eigen);
  if(frage)t.insertAdjacentHTML('beforeend',`<div class="frag"><p>Wie war er?</p>${mutKnoepfe()}</div>`);
  t.hidden=true;void t.offsetWidth;t.hidden=false;tzeit=setTimeout(meldeWeg,eigen?eigen[2]||20000:frage?11000:zurueck||mehr?7000:2600);
}

/* ---------- Sprechblase am kleinen i ---------- */
let blase=null,schluck=false; // offene Sprechblase {b: ihr i, el, y: Stand beim Öffnen}
function blaseZu(sofort){if(!blase)return;const{b,el}=blase;blase=null;b.setAttribute('aria-expanded','false');if(sofort||RUHE.matches)return el.remove();el.classList.add('zu');setTimeout(()=>el.remove(),130)}
function blaseAuf(b){
  const el=document.createElement('div');el.className='blase';el.setAttribute('role','note');
  for(const z of b.dataset.x.split('\n')){const p=document.createElement('p');nb(z).split('*').forEach((t,i)=>{if(i%2){const f=document.createElement('b');f.textContent=t;p.append(f)}else p.append(t)});el.append(p)} // *fett*
  b.after(el);b.setAttribute('aria-expanded','true');
  // unter dem i, rechtsbündig dazu. Ist dort bis zur Leiste oder zum Hinweis kein Platz, dann darüber
  const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,w=el.offsetWidth,h=el.offsetHeight,l=Math.max(12,Math.min(innerWidth-12-w,x-w+26));
  const n=$('#nav').getBoundingClientRect(),t=$('#toast'),boden=Math.min(B||n.top<innerHeight/2?innerHeight:n.top,B||t.hidden?innerHeight:t.getBoundingClientRect().top)-10,ueber=y+18+h>boden&&y-18-h>10;
  el.style.left=l+'px';el.style.top=(ueber?y-18-h:Math.max(10,Math.min(y+18,boden-h)))+'px';el.style.setProperty('--p',x-l+'px');el.classList.toggle('ueber',ueber);
  blase={b,el,y:(B?blatt:$('#main')).scrollTop};
}
// Ein Tipp daneben schließt sie nur, wie in anderen Apps auch. So wird dabei nichts aus Versehen eingetragen.
document.addEventListener('pointerdown',e=>{schluck=false;if(offen&&!e.target.closest('.wegfeld')){schluck=!e.target.closest('#nav,#toast');zeileZu()}if(!blase||e.target.closest('.info'))return;schluck=!e.target.closest('#nav,#toast');blaseZu()},true);
document.addEventListener('click',e=>{if(schluck&&e.isTrusted){schluck=false;e.preventDefault();e.stopPropagation()}},true);
for(const w of['pointerup','pointercancel'])document.addEventListener(w,()=>{if(schluck)setTimeout(()=>{schluck=false},400)},true); // iOS meldet nicht zu jedem Tipp einen Klick
document.addEventListener('keydown',e=>{if(blase&&e.key==='Escape'){e.preventDefault();e.stopPropagation();blaseZu()}},true);
for(const w of[$('#main'),blatt])w.addEventListener('scroll',()=>{if(blase&&Math.abs(w.scrollTop-blase.y)>30)blaseZu()},{passive:true});
addEventListener('resize',()=>blaseZu(true));

/* ---------- Effekte ---------- */
// Knöpfe geben unter dem Finger nach und federn zurück, von der Berührung aus läuft ein Lichtkreis. Beim Scrollen und Wischen bleibt beides aus.
let druck=null;
function druckAn(d){clearTimeout(d.t);if(!d.an){d.an=Date.now();d.b.classList.add('druck');welle(d.b,d.x,d.y)}}
function druckWeg(){const d=druck;druck=null;if(d){clearTimeout(d.t);d.b.classList.remove('druck')}}
function welle(b,x,y){
  if(RUHE.matches||b.matches('.kopf,.rumpf,.info,.link,.seg button,summary'))return;
  const r=b.getBoundingClientRect(),w=document.createElement('s'),g=2*Math.hypot(Math.max(x-r.left,r.right-x),Math.max(y-r.top,r.bottom-y)); // reicht bis in die fernste Ecke
  w.className='welle';w.style.cssText=`--x:${x-r.left}px;--y:${y-r.top}px;--g:${g}px`;b.append(w);b.classList.add('hell_');setTimeout(()=>{w.remove();if(!$('.welle',b))b.classList.remove('hell_')},650)}
document.addEventListener('pointerdown',e=>{druckWeg();const b=e.button||schluck||e.target.closest('.wegfeld')?null:e.target.closest('button,summary,label.btn,label.row');if(!b||b.disabled)return;
  const d=druck={b,x:e.clientX,y:e.clientY};d.t=setTimeout(()=>druckAn(d),e.pointerType==='touch'?55:0)});
document.addEventListener('pointerup',()=>{const d=druck;if(!d)return;druckAn(d);setTimeout(()=>{if(druck===d)druck=null;d.b.classList.remove('druck')},Math.max(0,120-Date.now()+d.an))});
document.addEventListener('pointercancel',druckWeg);
const regt=(el,bilder,duration,easing='ease-out',o={})=>el&&!RUHE.matches&&el.animate?el.animate(bilder,{duration,easing,...o}):null;
const auftauchen=el=>regt(el,[{opacity:.1,transform:'translateY(14px)'},{opacity:1,transform:'none'}],280);
// Geschafft: Punkte in seinen Farben sprühen auseinander
function funken(el,n=12){
  if(RUHE.matches||!el||!el.animate)return;const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  for(let i=0;i<n;i++){const s=document.createElement('s'),w=(i+Math.random()*.6)/n*2*Math.PI,l=r.width*.3+26+Math.random()*30,g=6+Math.random()*8,an=k=>`translate(${Math.cos(w)*l*k}px,${Math.sin(w)*l*k}px)`;
    s.className='funke_';s.style.cssText=`left:${x-g/2}px;top:${y-g/2}px;width:${g}px;height:${g}px;background:${['var(--koralle)','var(--gold)',el.closest('.himmel')?'var(--b13)':'var(--n7)','#fff'][i%4]}`;document.body.append(s);
    s.animate([{transform:an(.3)+' scale(.3)',opacity:1},{transform:an(.9)+' scale(1)',opacity:1,offset:.5},{transform:an(1.1)+' scale(0)',opacity:.4}],{duration:480+Math.random()*220,easing:'cubic-bezier(.15,.7,.35,1)'}).onfinish=()=>s.remove()}
}
// Auswahl aus zwei oder drei Feldern: Die Markierung gleitet von der alten zur neuen Stelle
function gleitend(el,tu){const vor=$('.seg [aria-pressed=true]',el),x=vor&&vor.offsetLeft;tu();const n=$('.seg [aria-pressed=true]',el);
  if(!vor||!n||!n.offsetWidth||n.offsetLeft===x)return;
  n.classList.remove('gleit');void n.offsetWidth;n.style.setProperty('--von',x-n.offsetLeft+'px');n.classList.add('gleit');
  const a=$$('.seg button',el).find(b=>b.offsetLeft===x),f=b=>getComputedStyle(b).color;if(a){const k=[f(a),f(n)];regt(n,[{color:k[0]},{color:k[1]}],260);regt(a,[{color:k[1]},{color:k[0]}],260)}}
// Eine Liste wird neu sortiert: Jede Zeile gleitet an ihren neuen Platz
function umordnen(sel,tu){const k=x=>$('[data-id]',x).dataset.id,vor=Object.fromEntries($$(sel).map(x=>[k(x),x.getBoundingClientRect().top]));tu();
  for(const x of $$(sel)){const d=vor[k(x)]-x.getBoundingClientRect().top;if(d)regt(x,[{transform:`translateY(${d}px)`},{transform:'none'}],420,'cubic-bezier(.3,.8,.25,1)')}}
// Mit den Pfeilen wechselt der Monat genauso wie mit einem Wisch
function monatGleiten(r,html){const k=$('#kal'),m=$('#monat'),b=k.offsetWidth+16;if(RUHE.matches||!k.animate)return;
  if(k._a)k._a();$$('.neben',k).forEach(n=>n.remove());
  const h=k.offsetHeight,n=document.createElement('div');n.className='kal neben';n.inert=true;n.style.left=-r*b+'px';n.innerHTML=html;k.append(n);m.classList.add('wischt');
  const a=k.animate([{transform:`translateX(${r*b}px)`,height:n.offsetHeight+'px'},{transform:'none',height:h+'px'}],{duration:340,easing:'cubic-bezier(.3,.75,.25,1)'});
  const ende=k._a=a.onfinish=()=>{if(k._a!==ende)return;k._a=null;a.cancel();n.remove();m.classList.remove('wischt')}; // ein Wisch oder der nächste Pfeil kürzt ab
  regt($('#mon'),[{opacity:0,transform:`translateX(${r*12}px)`},{opacity:1,transform:'none'}],260);auftauchen($('#liste'))}
// Das Fenster ist schon zu, sein Abbild rutscht noch nach unten weg. So wartet die App nie auf eine Bewegung.
function abtauchen(el){
  if(RUHE.matches||!el.animate||!el.firstElementChild)return;
  const r=el.getBoundingClientRect(),g=document.createElement('div'),d=document.createElement('div'),k=el.firstElementChild.cloneNode(true),alt=$$('input,textarea,select',el);
  $$('input,textarea,select',k).forEach((x,i)=>{if(x.type!=='file')x.value=alt[i].value;x.checked=alt[i].checked});
  const c=$$('canvas',el);$$('canvas',k).forEach((x,i)=>x.getContext('2d').drawImage(c[i],0,0));
  for(const x of[k,...$$('*',k)])for(const n of['id','data-a','data-f','data-p','data-form','autofocus'])x.removeAttribute(n);
  g.className='geist';d.className='geist grund';g.inert=d.inert=true;g.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;g.append(k);document.body.append(d,g);g.scrollTop=el.scrollTop;
  d.animate([{opacity:1},{opacity:0}],{duration:240,fill:'both'});
  g.animate([{transform:'none',opacity:1},innerWidth<900?{transform:'translateY(100%)',opacity:1}:{transform:'scale(.95)',opacity:0}],{duration:240,easing:'cubic-bezier(.4,.05,.7,.6)',fill:'both'}).onfinish=()=>{d.remove();g.remove()}
}

/* ---------- Seitenwechsel ---------- */
// Die Seiten liegen nebeneinander: Füttern, Verlauf, Terrarium, Tokeh und dahinter seine Unterseiten. Beim Wechseln, getippt oder gewischt,
// gleiten zwei Seiten zugleich. Umgeschaltet ist dabei sofort, die Bewegung kommt nur obendrauf und lässt sich jederzeit abkürzen.
const REIHE=[...TABS.map(t=>t[0]),'mehr'],ort={}; // ort: wie weit eine Seite gescrollt war, als man sie verlassen hat
const seite_=(t=T.tab)=>$('#v-'+t);
let neben=null,lauf=null; // die zweite gerade sichtbare Seite und das vorzeitige Ende der laufenden Bewegung
// Wo eine Seite steht: 0 = Mitte, -1 = links draußen, 1 = rechts draußen. Unterwegs ist sie etwas kleiner und blasser.
const lage=p=>({transform:`translateX(${(p*100).toFixed(3)}%) scale(${(1-.08*Math.abs(p)).toFixed(4)})`,opacity:(1-.6*Math.abs(p)).toFixed(3)});
const tiefe=p=>({transform:`scale(${(1-.07*p).toFixed(4)})`,opacity:(1-.65*p).toFixed(3)}); // Seite hinter der Tafel: 1 = ganz verdeckt, 0 = vorn
const mitte=el=>{const m=$('#main');el.style.transformOrigin=`50% ${m.scrollTop+m.clientHeight/2-el.offsetTop}px`}; // Mitte des Bildschirms, die Seite selbst kann viel länger sein
// Eine Seite kommt neu ins Bild: Ringe füllen sich, Linien ziehen sich auf (siehe .kommt in style.css)
function kommt(el){clearTimeout(el._k);el.classList.remove('kommt');void el.offsetWidth;el.classList.add('kommt');el._k=setTimeout(()=>el.classList.remove('kommt'),1400)}
function danebenlegen(el,oben){neben=el;el.hidden=false;el.inert=true;el.classList.add('daneben');el.style.top=oben+'px';$('#main').classList.add('wechselt')}
const nachVorn=el=>{el.classList.remove('daneben');el.inert=false;el.style.top='';neben=null};
function aufraeumen(){
  for(const el of $$('main>section')){el.inert=false;el.classList.remove('daneben');el.style.top=el.style.transform=el.style.opacity=el.style.transformOrigin='';el.hidden=el!==seite_()}
  neben=null;$('#main').classList.remove('wechselt');statusfarbe()}
function bewege(wege,ms,easing){ // wege: [Seite, von, bis]
  const a=wege.map(([el,...b])=>el.animate(b,{duration:ms,easing,fill:'both'}));
  const ende=()=>{if(lauf!==ende)return;lauf=null;clearTimeout(uhr);a.forEach(x=>x.cancel());aufraeumen()},uhr=setTimeout(ende,ms+20);
  lauf=ende}
const danach=f=>lauf?setTimeout(f,400):f();
const leiste_=()=>parseFloat(getComputedStyle(seite_(),'::before').height)||0; // Höhe der Statusleiste, wenn die Seite darunter beginnt
// tu() schaltet um und zeichnet. Danach gleitet die neue Seite herein und die alte hinaus. Die Tafel rutscht nach unten weg, d Punkte weit ist sie schon gezogen.
function wechsel(tu,d=0){
  if(lauf)lauf();if(neben)nachVorn(neben);
  const m=$('#main'),alt=seite_(),y=m.scrollTop,o=alt.offsetTop,i=REIHE.indexOf(T.tab),h=m.clientHeight;ort[T.tab]=y;tu();
  const neu=seite_(),j=REIHE.indexOf(T.tab);if(neu===alt)return;if(RUHE.matches||!neu.animate)return aufraeumen();
  if(!d)kommt(neu);if(j<0)return; // die Tafel bringt ihre eigene Bewegung mit
  danebenlegen(alt,m.scrollTop+o-y);mitte(alt);mitte(neu);
  if(i<0)return bewege([[alt,{transform:`translateY(${d}px)`},{transform:`translateY(${h}px)`}],[neu,tiefe(1-d/h),tiefe(0)]],d?240:320,d?'cubic-bezier(.3,.5,.5,1)':'cubic-bezier(.4,.05,.4,1)');
  const r=Math.sign(j-i);bewege([[alt,lage(0),lage(-r)],[neu,lage(r),lage(0)]],380,'cubic-bezier(.3,.75,.25,1)');
}
// Leiste unten: Die himmelblaue Pille gleitet mit, beim Wischen folgt sie dem Finger
const nav=$('#nav');
nav.innerHTML='<s class="pille" aria-hidden="true"><s></s></s>'+TABS.map(([v,t],i)=>(i===2?`<button type="button" class="plus" data-a="plus" aria-label="Etwas eintragen">${ico('mehr')}</button>`:'')+`<button type="button" data-a="tab" data-v="${v}">${ico(v)}<span>${t}</span></button>`).join('');
const REITER=$$('[data-a=tab]',nav);
function pille(i,frei){const alt=nav._i;nav._i=i;nav.classList.toggle('zieht',!!frei);nav.classList.toggle('ohne',i<0);
  if(i>=0){nav.style.setProperty('--i',i);nav.style.setProperty('--m',Math.max(0,Math.min(1,i-1)).toFixed(3)); // --m: wie weit sie am Plus in der Mitte vorbei ist
    nav.style.setProperty('--z',frei?Math.abs(i-Math.round(i)).toFixed(3):0)}
  REITER.forEach((b,k)=>b.classList.toggle('an',k===Math.round(i)));
  if(!frei&&alt>=0&&i>=0&&Math.abs(alt-i)>.4&&!RUHE.matches)$('.pille s',nav).animate([{transform:'none'},{transform:'scale(1.5,.84)',offset:.35},{transform:'none'}],{duration:400,easing:'ease-out'})}
function navZeigen(){
  const wo=T.tab==='mehr'?'tokeh':T.tab,faellig=C.tasks.filter(a=>!a.gone&&aufgabeStand(a).due).length,marke={terrarium:faellig&&[faellig,faellig+' fällig'],tokeh:sicherungFaellig()&&['!','Sicherung fällig']};
  for(const b of REITER){const v=b.dataset.v,x=marke[v];v===wo?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
    let i=$('i',b);if(!x){i&&i.remove();continue}if(!i){i=document.createElement('i');b.append(i)}i.textContent=x[0];i.setAttribute('aria-label',x[1])}
  if(!(zug&&zug.an===ZIEHEN.seite))pille(TABS.findIndex(t=>t[0]===wo));
}

/* ---------- Aktionen ---------- */
const kontext=el=>{const f=el.closest('[data-form]');return f?[D[f.dataset.form],f.dataset.form]:[B?B.d:{},null]};
const sanft=()=>RUHE.matches?'auto':'smooth';
const hinzurListe=()=>$('#liste').scrollIntoView({block:'nearest',behavior:sanft()});
const hoch=()=>$('#main').scrollTo({top:0,behavior:sanft()});
const SOFORT=['shed','poop','call'];
// Von hier fliegen die Tiere los: von ihrer Kachel oder, wenn die nicht zu sehen ist, vom Knopf
function startPunkte(e,b){const c=b.getBoundingClientRect(),o=[];
  for(const x of e.food){if(x.f==='brei')continue;const t=$$('#home .tile').find(t=>t.dataset.v===x.f),r=t&&$('.tb',t).getBoundingClientRect(),ok=r&&r.right>20&&r.left<innerWidth-20&&r.top>0&&r.bottom<innerHeight;
    for(let i=0;i<Math.min(6,x.n);i++)o.push({art:tier(x.f).art,x:(ok?r.left+r.width/2:c.left+c.width/2)+(i%3-1)*(ok?9:26),y:ok?r.top+r.height/2:c.top})}
  return o.slice(0,6)}
function zettelMerken(){const u={...(C.urlaub||{})},alt=urlaub();let neu=false,a=null;
  for(const i of $$('#mehr [data-u]')){const k=i.dataset.u,v=i.value.trim();if(k==='arzt'){if(v!==C.arzt)a=v}else if(v!==String(alt[k]||'')){u[k]=v;neu=true}}
  if(neu){u.von=u.von||alt.von;u.bis=u.bis||alt.bis}
  if(neu||a!=null)einstellen({...(neu?{urlaub:u}:{}),...(a!=null?{arzt:a}:{})})}
const A={
  info(b){const auf=blase&&blase.b===b;blaseZu();if(!auf)blaseAuf(b)},
  tab(b){const v=b.dataset.v,da=T.tab===v;wechsel(()=>{T.tab=v;F_.frisch.clear();if(v==='verlauf'){V.tag=null;V.m=heute().slice(0,7)}V.n=60;if(!da)$('#main').scrollTop=0;zeigen()});if(da)hoch()},
  seite(b){if(B)zu();wechsel(()=>{T.tab='mehr';T.seite=b.dataset.v;V.n=60;$('#main').scrollTop=0;zeigen()})},
  zurueck(){wechsel(()=>{T.tab='tokeh';zeigen();$('#main').scrollTop=ort.tokeh||0})},
  tafel(b,d){const m=$('#main');F_.frisch.clear();
    if(T.tab==='tafel')return wechsel(()=>{T.tab=T.vorher||'futter';zeigen();m.scrollTop=ort[T.tab]||0},d);
    wechsel(()=>{T.vorher=T.tab;T.tab='tafel';m.scrollTop=0;zeigen()});m.classList.add('guck');setTimeout(()=>m.classList.remove('guck'),700)},
  zweck(b){anschreiben(b.dataset.v)},
  zweckblatt(b){B.d.w=b.dataset.v;const w=$('[data-p=zw]',blatt);gleitend(w,()=>{w.innerHTML=zweckWahl()})},
  abhaken(b){const z=Z.find(z=>z.id===b.dataset.id);if(!z)return;if(!z.ok)funken(b);F_.frisch.add(z.id);schreibe([notiz(z.id,{...z,ok:z.ok?null:jetzt()})]);if(z.ok)return;if(z.w==='tier')lecken();if(z.f&&vorrat(z.f)!=null)auf('vorrat',{f:z.f,art:'add',gekauft:1})},
  notiz(b){const z=Z.find(z=>z.id===b.dataset.id);z&&auf('notiz',{n:z.n,w:z.w},z)},
  wischen(){const l=Z.filter(z=>z.ok);if(!l.length)return;schreibe(l.map(z=>notiz(z.id,null)));melde(l.length===1?'1 Notiz gelöscht':`${l.length} Notizen gelöscht`,()=>schreibe(l.map(z=>notiz(z.id,z))))},
  kachel(b){const[d,n]=kontext(b),v=b.dataset.v,war=aktuell(d)===v;d.cur=v;if(war||!d.food[v])d.food[v]=Math.min(99,(d.food[v]||0)+1);formZeigen(n);
    regt($('.tb',b),[{transform:'none'},{transform:'translateY(-10px) rotate(-8deg) scale(1.07)',offset:.35},{transform:'translateY(1px) rotate(3deg)',offset:.7},{transform:'none'}],400);regt($('.zahl',b),[{transform:'scale(1.8)'},{transform:'none'}],300,'cubic-bezier(.3,1.6,.5,1)')},
  num(b){const[d,n]=kontext(b),c=aktuell(d),v=+b.dataset.v;d.cur=c;d.food[c]=d.food[c]===v?0:v;formZeigen(n)},
  inc(b){const[d,n]=kontext(b),c=aktuell(d);d.cur=c;d.food[c]=Math.min(99,(d.food[c]||0)+1);formZeigen(n)},
  dec(b){const[d,n]=kontext(b),c=aktuell(d);d.cur=c;d.food[c]=Math.max(0,(d.food[c]||0)-1);formZeigen(n)},
  pulver(b){const[d,n]=kontext(b),v=b.dataset.v,s=staub(d);d.dust=s.includes(v)?s.filter(x=>x!==v):C.dust.map(x=>x.id).filter(x=>x===v||s.includes(x));formZeigen(n)},
  ate(b){const[d,n]=kontext(b);d.ate=b.dataset.v;formZeigen(n)},
  teil(b){const[d,n]=kontext(b);d.part=Math.max(0,Math.min(summe(d),gefr(d)+ +b.dataset.v));formZeigen(n)},
  via(b){const[d,n]=kontext(b);d.via=d.via===b.dataset.v?null:b.dataset.v;formZeigen(n)},
  wann(b){const[d,n]=kontext(b),w=b.closest('[data-p=wann]'),i=$('input',w);d.when=b.dataset.v?d.when||jetzt():null;i.hidden=!d.when;i.value=d.when||'';gleitend(w,()=>$$('.seg button',w).forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===(d.when?'x':''))));n&&formZeigen(n)},
  fuettern(b){const d=D.home,alt=wieder_(d);if(!summe(d)&&!alt)return;
    if(alt)d.food=Object.fromEntries(alt.food.map(x=>[x.f,x.n]));
    const e=satzZuEintrag(d),tag=tagVon(e.t),heut=tag===heute(),start=heut&&e.eaten?startPunkte(e,b):null,text=`${fest(futterText(e.food))} ${mitPulver(d)} eingetragen`;
    D.home=entwurf();homeNeu();const n={tag};neu=n;setTimeout(()=>{if(neu===n)neu={tag:''}},1500);
    const zeig=start&&!M.an&&!RUHE.matches;if(zeig)M.an=true;
    const id=sichere(e),knapp=einkauf();if(zeig)schnapp(start);else hoch();
    melde(text+(knapp.length?`. ${und(knapp.map(x=>x[1]))}: Vorrat knapp, steht auf der Tafel.`:''),()=>{zurueckNehmen(id)();if(knapp.length){knapp.forEach(x=>F_.nochmal.add(x[0]));schreibe(knapp.map(x=>notiz(x[0],null)))}},null,heut&&!(TAG.get(heute())||[]).some(x=>x.k==='mood'))},
  rufen,
  wedeln,
  mut(b){const v=+b.dataset.v;if(b.closest('#toast')&&Date.now()<tAb)return;
    if(B&&B.alt){B.d.v=v;$('[data-p=mut]',blatt).innerHTML=mutKnoepfe(v);return}
    funken(b);if(B)zu();const id=sichere({k:'mood',t:jetzt(),v,note:null}),f=v===3?letzte('feed'):null,auch=f&&f.tag===heute()&&!f.via; // „Aß von der Pinzette“ gilt auch für die Fütterung von heute
    if(auch)sichere({...roh(f),via:'pinzette'},f);
    melde(`${MUT[v][1]}: eingetragen`,()=>{zurueckNehmen(id)();const x=auch&&finde(f.id);x&&sichere({...roh(x),via:null},x)},()=>{const x=finde(id);x&&bearbeiten(x)})},
  tag(b){wechsel(()=>{V.art='futter';V.tag=b.dataset.v;V.m=V.tag.slice(0,7);V.f='alles';V.q=$('#suche').value='';T.tab='verlauf';$('#main').scrollTop=0;zeigen()});danach(hinzurListe)},
  kalart(b){V.art=b.dataset.v||'futter';V.tag=null;V.f=V.art==='rufe'?'call':'alles';V.n=60;zeigen();regt($('#kal'),[{opacity:0},{opacity:0,offset:.2},{opacity:1}],460);auftauchen($('#liste'))},
  rufkalender(){wechsel(()=>{V.art='rufe';V.tag=null;V.f='call';V.m=heute().slice(0,7);T.tab='verlauf';$('#main').scrollTop=0;zeigen()})},
  monat(b){const r=+b.dataset.v,k=$('#kal'),html=b.tagName&&k._h;V.m=monatPlus(V.m,r);V.tag=null;V.n=60;zeigen();if(html)monatGleiten(r,html)},
  kaltag(b){V.tag=V.tag===b.dataset.v?null:b.dataset.v;V.f=V.art==='rufe'&&!V.tag?'call':'alles';V.q=$('#suche').value='';zeigen();auftauchen($('#liste'));if(V.tag)hinzurListe()},
  filter(b){V.f=b.dataset.v;V.tag=null;V.n=60;zeigen();auftauchen($('#liste'));const l=$('#filter'),f=$('[aria-pressed=true]',l);if(f)l.scrollTo({left:f.offsetLeft-(l.clientWidth-f.offsetWidth)/2,behavior:sanft()})},
  mehrzeigen(){V.n+=60;zeigen()},
  nachtragen(b){const w=V.tag===heute()?null:V.tag+(b.dataset.v==='call'?'T23:00':'T21:00');if(b.dataset.v==='call')return auf('call',{when:w});D.sheet=entwurf({when:w});auf('feed')},
  zeige(b){wechsel(()=>{V.art=b.dataset.v==='call'&&!gecko().tags?'rufe':'futter';V.f=b.dataset.v;V.tag=null;V.q=$('#suche').value='';T.tab='verlauf';zeigen();$('#filter').scrollIntoView({block:'start'});$('#main').scrollTop-=leiste_();const f=$('#filter [aria-pressed=true]');if(f)$('#filter').scrollLeft=f.offsetLeft-60})},
  ereignis(b){const k=b.dataset.v;if(!SOFORT.includes(k))return auf(k);funken(b.tagName?b:$('.plus',nav));const id=sichere(k==='call'?{k,t:jetzt(),c:1,note:null}:{k,t:jetzt(),note:null});
    melde(ART_[k][0]+' eingetragen',zurueckNehmen(id),()=>{const x=finde(id);x&&bearbeiten(x)})},
  plus(){auf('plus')},
  // Aus dem Plus-Fenster: gleich eintragen oder an Ort und Stelle zum passenden Formular wechseln
  neu(b){const k=b.dataset.v;if(SOFORT.includes(k)){zu();return A.ereignis({dataset:{v:k}})}
    if(k==='feed')D.sheet=entwurf();auf(k);blatt.scrollTop=0;auftauchen($('.blatt',blatt));($('[autofocus]',blatt)||$('#blatt-t')).focus({preventScroll:true})},
  reif(b){const v=b.dataset.v,m=$('#main');if(v==='futter')return m.scrollTo({top:$('#home').getBoundingClientRect().top+m.scrollTop-leiste_(),behavior:sanft()});
    wechsel(()=>{T.tab='terrarium';m.scrollTop=0;zeigen();if(v==='klima')m.scrollTop=$('#klima').getBoundingClientRect().top-leiste_()})},
  bearbeiten(b){const e=finde(b.dataset.id);e&&bearbeiten(e)},
  blatt(b){const v=b.dataset.v,d={};if(v==='profil')Object.assign(d,{name:C.name,sex:C.sex,by:String(C.born).slice(0,4),bm:String(C.born).slice(5,7)});
    if(v==='ziele')for(const k of KLIMA)for(const i of[0,1]){const x=zielwert(k)[i];d[k+i]=x==null?'':de(x)}
    if(v==='pulver')d.l=C.dust.filter(x=>!x.gone).map(x=>({...x}));auf(v,d)},
  vorrat(b){auf('vorrat',{f:b.dataset.v})},
  klima(b){auf('climate',{hoehe:b.dataset.v})},
  stueck(b){B.d.z=b.dataset.v;$('#f-z',blatt).value=b.dataset.v},
  vorschlag(b){B.d.n=b.dataset.v;$('#f-n',blatt).value=b.dataset.v},
  still(b){const alt=C.hush||{},neu={};for(const k in alt)neu[k]=/^\d{4}-/.test(alt[k]||'')&&seit(alt[k])<30?alt[k]:null;neu[b.dataset.v]=heute();einstellen({hush:neu});hinweise().length?zeigBlatt():zu()},
  aufgabe(b){const a=C.tasks.find(x=>x.id===b.dataset.id);a&&auf('aufgabe',{n:a.n,d:a.d,note:a.note||''},a)},
  erledigt(b){const a=C.tasks.find(x=>x.id===b.dataset.id);if(!a)return;funken(b);F_.getan=a.id;setTimeout(()=>{if(F_.getan===a.id)F_.getan=''},900);let id;umordnen('#terra .aufg',()=>{id=sichere({k:'task',t:jetzt(),ref:a.id,name:a.n,note:null})});melde(a.n+': erledigt',zurueckNehmen(id))},
  zu,
  async bsave(){const m=await B.def.save();if(typeof m==='string')fehlerBlatt(m)},
  bdel(){B.def.del()},
  sex(b){B.d.sex=b.dataset.v;const w=$('[data-p=sex]',blatt);gleitend(w,()=>{w.innerHTML=seg('sex',B.d.sex,[['m','Männchen'],['w','Weibchen'],['','unbekannt']])})},
  vorratart(b){B.d.art=b.dataset.v;const w=$('[data-p=art]',blatt);gleitend(w,()=>{w.innerHTML=seg('vorratart',B.d.art,[['add','Nachgekauft'],['set','Neu gezählt']])})},
  // Eine andere Geckoart: Die App schlägt ihr Logbuch auf. Steht dort schon etwas, ist man am Ziel und das Blatt geht zu
  async artwahl(b){const id=b.dataset.v,neu=B.def.neu;if(blaettert)return;if(!artOffen&&id===GECKO.id)return neu?undefined:zu();
    $('.fehler',blatt).hidden=true;blaettert=true;
    try{if(await bilderFehlen(id))return;
      if(neu)await mitnehmen(id);const x=await aufschlagen(id);
      for(const k of $$('.artk',blatt))k.setAttribute('aria-pressed',k===b);
      await farbwelle(b,id,()=>{umschlagen(id,x,neu);if(!B||B.type!=='art')return;if(!neu&&(E.length||Z.length||C.name.trim()))return zu(true);
        artZeilen();const t=$('[data-p=artx]',blatt);t.innerHTML=artText();auftauchen(t);$('.fuss',blatt).scrollIntoView({block:'nearest',behavior:sanft()});
        regt($('.artk[aria-pressed=true] img',blatt),[{transform:'none'},{transform:'scale(1.1) rotate(-3deg)',offset:.4},{transform:'none'}],420)})}
    catch{fehlerBlatt('Das Logbuch ließ sich nicht öffnen. Versuch es noch einmal.')}finally{blaettert=false}},
  tierhoch(b){const l=[...C.feeders],i=l.findIndex(f=>f.id===b.dataset.v);let j=i-1;while(j>=0&&l[j].gone)j--;if(j<0)return;[l[i],l[j]]=[l[j],l[i]];einstellen({feeders:l});$('[data-p=tl]',blatt).innerHTML=tierListe()},
  tierweg(b){einstellen({feeders:C.feeders.map(f=>f.id===b.dataset.v?{...f,on:false,gone:true}:f)});$('[data-p=tl]',blatt).innerHTML=tierListe()},
  tierneu(){const i=$('#f-neu',blatt),n=i.value.trim();if(!n)return i.focus();einstellen({feeders:[...C.feeders,{id:'x'+neueId(),n,on:true}]});i.value=B.d.neu='';$('[data-p=tl]',blatt).innerHTML=tierListe()},
  pulverneu(){B.d.l.push({id:'p'+neueId(),n:'',s:'',d:7});zeigBlatt()},
  pulverweg(b){B.d.l.splice(+b.dataset.v,1);zeigBlatt()},
  csv(){const z=v=>{const s=String(v??'');return/[;"\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s};
    const r=[['Datum','Uhrzeit','Art','Was','Gegeben','Gefressen','Bestäubung','Wie','Notiz'],...[...E].reverse().map(e=>[e.t.slice(0,10).split('-').reverse().join('.'),uhr(e.t),ART_[e.k][0],e.k==='feed'?futterText(e.food):titel(e),...(e.k!=='feed'?['','']:nurBrei(e.food)?[gegeben(e),gefressen(e)]:[gegeben(e)-portionen(e),insekten(e)]),e.dust.map(i=>pulver(i).n).join(', '),WIE[e.via]||'',e.note||''])];
    datei(gecko().n+'-Logbuch.csv','\ufeff'+r.map(x=>x.map(z).join(';')).join('\r\n'),'Tabelle gespeichert')},
  async json(b){const id=b.dataset.v,a=ARTEN[id],teile=[];
    try{let e=E,z=Z,c=C,n=0;if(id!==GECKO.id){const x=await aufschlagen(id),r=auswerten(id,x.months,x.cfg);e=r.e;z=r.z;c=einstellungen(r.c,a)}
      teile.push(JSON.stringify({app:'tokeh-logbuch',v:1,config:Object.fromEntries(Object.keys(VORGABE).filter(k=>k!=='saved').map(k=>[k,k==='art'?id:c[k]])),log:Object.fromEntries(e.map(e=>[e.id,roh(e)])),tafel:Object.fromEntries(z.map(({id,...z})=>[id,z]))}).slice(0,-1),',"fotos":{');
      for(const f of new Set(e.filter(e=>e.img).map(e=>e.img))){const t=await GERAET.fotos.alsText(f);if(t)teile.push(`${n++?',':''}${JSON.stringify(f)}:"${t}"`)}}catch{return fehlerBlatt('Die Einträge und Fotos ließen sich nicht lesen. Versuch es noch einmal.')}
    datei(`${a.n}-Sicherung ${heute()}.json`,new Blob([...teile,'}}']),'Sicherung gespeichert',()=>{schreibe([{p:'config/app',d:{saved:heute()}}],id);umsehen()})},
  hinweisweg(b){try{localStorage.setItem('tokeh.'+b.dataset.v,'1')}catch{}netz()},
  installieren(){if(installieren)installieren.prompt()},
  async pdf(b){const v=b.dataset.v,f=$('#pdf-f'),sag=t=>{f.hidden=false;f.textContent=t;f.scrollIntoView({block:'nearest'})};f.hidden=true;zettelMerken();
    const u=urlaub();if(v==='urlaub'&&$('[data-u=bis]').value<$('[data-u=von]').value)return sag('„Bis“ liegt vor „Von“.');
    b=$(`[data-a=pdf][data-v=${v}]`);b.disabled=true;
    try{const bild=await tokehJpg();await GERAET.sichern({filename:v==='arzt'?`${gecko().n} Tierarzt ${heute()}.pdf`:`${gecko().n} Pflegeplan ${u.von}.pdf`,data:v==='arzt'?pdfArzt(bild):pdfUrlaub(bild)});melde('PDF gespeichert')}
    catch(x){if(x&&x.code==='tippen')datei(x.datei.name,x.datei,'PDF gespeichert');else if(!x||x.code!=='declined')sag('Das Speichern hat nicht geklappt. Versuch es noch einmal.')}
    b.disabled=false}
};
function bearbeiten(e){
  if(e.k==='feed'){const g=gegeben(e),f=gefressen(e);D.sheet=entwurf({food:Object.fromEntries(e.food.map(x=>[x.f,x.n])),cur:e.food[0]&&e.food[0].f,dust:[...e.dust],ate:f===0&&g?'none':f<g?'part':'all',part:f<g?f:null,via:e.via||null,when:e.t.slice(0,16),note:e.note||''});return auf('feed',{},e)}
  const d={when:e.t.slice(0,16),note:e.note||''};
  if(e.k==='weight')d.g=de(e.g,2);if(e.k==='length')d.cm=de(e.cm,2);if(e.k==='call')d.c=e.c||1;if(e.k==='mood')d.v=e.v;
  if(e.k==='moment')Object.assign(d,{n:e.n||'',img:e.img,iw:e.iw,ih:e.ih});
  if(e.k==='climate')for(const k of[...KLIMA,...ALTKLIMA])d[k]=e[k]==null?'':de(e[k],2);
  if(e.k==='stock')Object.assign(d,{f:e.f,art:e.set!=null?'set':'add',z:e.set!=null?e.set:e.add});
  auf(e.k,d,e);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]'),t=$('#toast');
  if(offen&&e.target.closest('.wegfeld')){const z=offen;offen=null;return ZIEHEN.weg.los(z,true)}
  if(!t.hidden&&Date.now()>tAb&&$('.frag',t)&&!t.contains(e.target))meldeWeg();
  if(b&&!b.disabled&&A[b.dataset.a]){seite_().classList.remove('kommt');A[b.dataset.a](b)}});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='zettel')return zweckeZeigen();
  if(t.id==='suche'){V.q=t.value;V.tag=null;V.n=60;$$('#kal [aria-pressed=true]').forEach(x=>x.setAttribute('aria-pressed','false'));listeZeigen();return}
  if(t.dataset.g&&B){B.d.l[+t.dataset.i][t.dataset.g]=t.value;return}
  if(t.dataset.f){const[d,n]=kontext(t);d[t.dataset.f]=t.value;if(n&&t.dataset.f==='when')formZeigen(n);if('neu'in t.dataset)zeigBlatt()}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.u)return zettelMerken();
  if(t.dataset.ein){C[t.dataset.ein]=t.checked;if(t.dataset.ein==='start')try{localStorage.setItem('tokeh.start',t.checked?'1':'0')}catch{}$('#mehr')._h=SEITE.einstellungen.h();return einstellen({[t.dataset.ein]:t.checked})} // Der Schalter ist schon umgelegt, die Seite muss nicht neu gezeichnet werden
  if(t.dataset.tier){einstellen({feeders:C.feeders.map(f=>f.id===t.dataset.tier?{...f,on:t.checked}:f)});return}
  if(t.id==='fotowahl'&&t.files[0])return fotoWaehlen(t.files[0]);
  if(t.id==='einlesen'&&t.files[0])t.files[0].text().then(einlesen).catch(()=>fehlerBlatt('Die Datei ließ sich nicht lesen.'))});
$('#zettel').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(zettel())anschreiben(F_.w)}});
// Beim Anschreiben die Tastatur offen lassen, damit gleich die nächste Notiz folgen kann
$('#zwecke').addEventListener('pointerdown',e=>{if(document.activeElement===$('#zettel'))e.preventDefault()});
$('#zwecke').addEventListener('mousedown',e=>e.preventDefault());

/* ---------- Wischen ---------- */
// Zur Seite: nächste oder vorige Seite, von einer Unterseite zurück. Im Kalender zur Seite: anderer Monat. Eintrag oder Notiz nach links: löschen.
// Fenster und Tafel nach unten: schließen.
// Alles geht weiterhin auch mit Tippen. Die Geste muss feststehen, bevor die Seite selbst zu scrollen beginnt (auf dem iPhone nach etwa 10 Punkten).
let zug=null,gesperrt=0; // {ziel, x,y: Start, quer,runter: was hier geht, an: was es geworden ist, el, d: Weg, v: Tempo in Punkten je ms}
const gleite=(el,css,ms)=>new Promise(ok=>{if(RUHE.matches)ms=0;gesperrt=Date.now()+ms;
  el.style.transition=ms?Object.keys(css).map(k=>`${k} ${ms}ms cubic-bezier(.25,.8,.35,1)`).join():'';void el.offsetWidth;Object.assign(el.style,css);setTimeout(()=>{el.style.transition='';ok()},ms)});
const klappe=(el,ms)=>{el.style.height=el.offsetHeight+'px';el.style.minHeight=0;return gleite(el,{height:'0px',padding:'0px',opacity:0},ms)};
// Weit genug gezogen und nicht zurückgezuckt, oder kurz und schnell
const reicht=(z,s,weit,kurz,schnell)=>s*z.d>weit&&s*z.v>-.3||s*z.d>kurz&&s*z.v>schnell;
let offen=null;const AUF=122; // die Zeile, deren „Löschen“ gerade offen steht, und wie weit
const zeileZu=()=>{const z=offen;offen=null;if(z){z.ok=false;ZIEHEN.weg.los(z,false)}};
const ZIEHEN={
  seite:{
    an(z){const m=$('#main');z.m=m;z.el=seite_();z.b=m.clientWidth;z.y=m.scrollTop;z.o=z.el.offsetTop;z.i=REIHE.indexOf(T.tab);z.r=0;m.classList.add('wechselt');mitte(z.el)},
    zieh(z){if(!z.d)return;const r=z.d<0?1:-1;
      if(r!==z.r){ // auf dieser Seite liegt der Nachbar schon daneben und kommt mit
        if(z.n){nachVorn(z.n);z.n.hidden=true}
        z.r=r;z.t=z.i>3?r<0&&'tokeh':(TABS[z.i+r]||[])[0];z.n=z.t?seite_(z.t):null;
        if(z.n){danebenlegen(z.n,0);ANSICHT[z.t]();z.yn=Math.max(0,Math.min(ort[z.t]||0,z.n.offsetHeight+z.o-z.m.clientHeight));z.n.style.top=z.y+z.o-z.yn+'px';mitte(z.n);if(!RUHE.matches)kommt(z.n)}}
      z.p=(z.n?z.d:z.d*.2)/z.b;Object.assign(z.el.style,lage(z.p));if(z.n)Object.assign(z.n.style,lage(z.p+r));if(z.i<4)pille(z.i-z.p,true)},
    ja:z=>!!z.n&&reicht(z,-z.r,z.b*.33,28,.3),
    los(z,ja){const{m,el:alt,n:neu,r,y,yn}=z,p=z.p||0,v=Math.abs(z.v),rest=(ja?1-Math.abs(p):Math.abs(p))*z.b,ms=Math.max(170,Math.min(380,ja?2.1*rest/Math.max(v,.55):160+rest));
      const kurve=`cubic-bezier(.25,${Math.max(.1,Math.min(1,.25*v*ms/Math.max(rest,1))).toFixed(2)},.3,1)`; // beginnt so schnell, wie der Finger war
      if(!ja){if(z.i<4)pille(z.i);if(RUHE.matches)return aufraeumen();return bewege([[alt,lage(p),lage(0)],...(neu?[[neu,lage(p+r),lage(r)]]:[])],ms,kurve)}
      const a=document.activeElement;if(a&&alt.contains(a))a.blur();
      ort[T.tab]=y;F_.frisch.clear();T.tab=z.t;nachVorn(neu);danebenlegen(alt,0);
      zeigen();m.scrollTop=yn;alt.style.top=m.scrollTop+z.o-y+'px';mitte(alt);mitte(neu);
      if(RUHE.matches)return aufraeumen();
      bewege([[alt,lage(p),lage(-r)],[neu,lage(p+r),lage(0)]],ms,kurve)}},
  weg:{
    an(z){z.b=z.el.offsetWidth;z.k=z.el.closest('.karte,.tafel');z.k.classList.add('wischt');z.f=document.createElement('span');z.f.className='wegfeld';z.f.setAttribute('aria-hidden','true');z.f.innerHTML=ico('weg')+'Löschen';z.el.append(z.f)},
    zieh(z){z.el.style.transform=`translateX(${Math.min(0,z.d)}px)`;z.f.classList.toggle('scharf',-z.d>z.b*.55)},
    ja:z=>-z.d>z.b*.55&&z.v>-.45, // ganz durchgezogen und ruhig losgelassen. Ein schneller Wisch löscht nie, er könnte der Seite gegolten haben.
    async los(z,ja){const{el,k}=z,g=el.parentNode;
      if(!ja){z.f.classList.remove('scharf');
        if(z.ok&&reicht(z,-1,54,24,.3)){offen=z;return gleite(el,{transform:`translateX(${-AUF}px)`},220)} // „Löschen“ bleibt offen stehen
        await gleite(el,{transform:'translateX(0px)'},240);el.style.transform='';z.f.remove();return k.classList.remove('wischt')}
      z.f.classList.add('scharf');await gleite(el,{transform:`translateX(${-z.b-40}px)`},170);
      // Die Zeile klappt ein, die letzte ihrer Gruppe samt Überschrift
      const t=$$('.row,.notiz',g).length>1||V.tag&&g.closest('#liste')?null:g.matches('.gruppe')?$('h2',g):g.previousElementSibling;
      await Promise.all([klappe(el,200),...(t&&t.matches('.tagk,h2')?[klappe(t,200),gleite(g,{padding:'0px'},200)]:[])]);
      g.style.padding='';k.classList.remove('wischt');
      const id=(el.dataset.id?el:$('[data-id]',el)).dataset.id,e=finde(id),n=Z.find(n=>n.id===id);e?eintragWeg(e):n&&notizWeg(n)}},
  monat:{
    an(z){if(z.el._a)z.el._a();z.b=z.el.offsetWidth+16;z.n={};$('#monat').classList.add('wischt')},
    zieh(z){const r=z.d<0?1:-1; // der Nachbarmonat liegt schon daneben und kommt mit
      if(!(r in z.n)){z.n[r]=null;if(r<0||!$('#vor').disabled){const n=z.n[r]=document.createElement('div');n.className='kal neben';n.inert=true;n.style.left=r*z.b+'px';n.innerHTML=monatHtml(monatPlus(V.m,r));z.el.append(n)}}
      z.el.style.transform=`translateX(${z.n[r]?z.d:z.d*.22}px)`},
    ja:z=>!!z.n[z.d<0?1:-1]&&reicht(z,Math.sign(z.d),z.b*.28,24,.3),
    async los(z,ja){const r=z.d<0?1:-1,s=z.el.style;
      if(ja){setze($('#mon'),monatName(monatPlus(V.m,r)));s.height=z.el.offsetHeight+'px';await gleite(z.el,{transform:`translateX(${-r*z.b}px)`,height:z.n[r].offsetHeight+'px'},260)}else await gleite(z.el,{transform:'translateX(0px)'},240);
      s.transform=s.height='';$('#monat').classList.remove('wischt');for(const n of $$('.neben',z.el))n.remove();
      if(ja)A.monat({dataset:{v:r}})}},
  zu:{laengs:true,
    an(z){const m=$('#main'),v=T.vorher||'futter';if(z.el===blatt)return; // hinter der Tafel liegt die Seite, auf die es zurückgeht
      const n=z.n=seite_(v);z.h=m.clientHeight;danebenlegen(n,0);ANSICHT[v]();n.style.top=m.scrollTop+z.el.offsetTop-(ort[v]||0)+'px';mitte(n)},
    zieh(z){const d=Math.max(0,z.d);z.el.style.transform=`translateY(${d}px)`;if(z.n)Object.assign(z.n.style,tiefe(Math.max(0,1-d/z.h)));else z.el.style.setProperty('--zu',Math.min(1,d/z.el.offsetHeight).toFixed(3))},
    ja:z=>reicht(z,1,Math.min(150,z.el.offsetHeight*.35),30,.45),
    async los(z,ja){const{el,n}=z,b=B,e=D.sheet,d=Math.max(1,z.d);
      if(n){if(ja)return A.tafel(null,d);if(RUHE.matches)return aufraeumen();
        return bewege([[el,{transform:`translateY(${d}px)`},{transform:'none'}],[n,tiefe(1-d/z.h),tiefe(1)]],260,'cubic-bezier(.25,.8,.35,1)')}
      el.style.setProperty('--zu',ja?1:0);await gleite(el,{transform:ja?'translateY(100%)':'translateY(0px)'},ja?220:260);
      if(ja){zu(true); // schon etwas ausgefüllt? Dann führt der Hinweis unten zurück
        if(b&&b.def.save&&!b.laedt&&(b.neuBild||ausgefuellt(b)!==b.leer))melde(b.alt?'Änderung nicht gespeichert':'Nicht eingetragen',null,null,false,['Weiter ausfüllen',()=>{if(b.type==='feed')D.sheet=e;B=b;zeigBlatt()},9000])}
      el.style.transform='';el.style.removeProperty('--zu')}}
};
function greifen(e){
  if(zug)loslassen(); // ein zweiter Finger bricht ab
  if(e.touches.length>1||schluck||Date.now()<gesperrt)return;
  if(lauf)lauf();
  const t=e.target,p=e.touches[0],leiste=t.closest('.tiles,.filter'),z={ziel:t,x:p.clientX,y:p.clientY,t:e.timeStamp,d:0,v:0},m=$('#main'),fenster=blatt.open?blatt:T.tab==='tafel'?$('#v-tafel'):null;
  if(fenster&&innerWidth<900&&p.clientY>=fenster.getBoundingClientRect().top&&(t.closest('.blatt>header')||(blatt.open?blatt:m).scrollTop<=0&&!(t===document.activeElement&&t.matches('input,textarea'))))z.runter=['zu',fenster];
  if(!blatt.open){const r=t.closest('.row[data-a=bearbeiten],.notiz');if(r)z.quer=['weg',r];else if(t.closest('#monat'))z.quer=['monat',$('#kal')]}
  // Nicht wechseln: in Leisten, die selbst zur Seite scrollen, in Diagrammen und Feldern, und in Safari am Rand, dort blättert der Browser
  z.seite=!blatt.open&&T.tab!=='tafel'&&!t.closest('.chart,.skala,input,textarea,select')&&!(leiste&&leiste.scrollWidth>leiste.clientWidth+1)&&(ALS_APP||p.clientX>22&&p.clientX<innerWidth-22);
  if(z.quer||z.runter||z.seite)zug=z;
}
function ziehen(e){
  const z=zug;if(!z)return;const p=e.touches[0],x=p.clientX-z.x,y=p.clientY-z.y;
  if(!z.an){const a=Math.abs(x),b=Math.abs(y);if(Math.max(a,b)<5)return;
    let w=y>0&&b>a?z.runter:null,s=5;
    if(a>b*1.3){const q=z.quer&&z.quer[0];
      // Eine Zeile geht nur nach links, und nach dem neuesten Monat kommt keiner mehr: Dann gilt der Wisch der Seite
      if(q&&!(q==='weg'&&x>0||q==='monat'&&x<0&&$('#vor').disabled))w=z.quer;
      else if(z.seite){if(a<9&&e.cancelable)return;if(a>b*1.6){w=['seite'];s=9}}} // erst, wenn die Richtung eindeutig ist
    if(!w||!e.cancelable){zug=null;return}
    druckWeg();z.an=ZIEHEN[w[0]];z.el=w[1];z.x+=s*Math.sign(x);z.y+=s*Math.sign(y);z.an.an(z)} // ohne Ruck anfassen
  if(e.cancelable)e.preventDefault();
  const d=z.an.laengs?p.clientY-z.y:p.clientX-z.x,dt=e.timeStamp-z.t;if(dt>0){z.v=z.v*.3+(d-z.d)/dt*.7;z.t=e.timeStamp}
  z.d=d;z.an.zieh(z);
}
function loslassen(e){const z=zug;zug=null;if(!z||!z.an)return;if(e&&e.timeStamp-z.t>90)z.v=0;z.ok=!!e&&e.type==='touchend';z.an.los(z,z.ok&&z.an.ja(z))}
for(const w of[$('#main'),blatt]){
  w.addEventListener('touchstart',greifen,{passive:true});w.addEventListener('touchmove',ziehen,{passive:false});
  for(const n of['touchend','touchcancel'])w.addEventListener(n,loslassen,{passive:true})}

/* ---------- Dateien ---------- */
const fehlerBlatt=m=>{const f=$('.fehler',blatt);if(f){f.hidden=false;f.textContent=m;f.scrollIntoView({block:'nearest'})}};
function datei(filename,data,text,danach){
  return GERAET.sichern({filename,data}).then(()=>{if(danach)danach();zu();melde(text)}).catch(x=>{
    if(x&&x.code==='declined')return;
    if(x&&x.code==='tippen'){zu();return melde('Die Datei ist fertig.',null,null,false,['Speichern',()=>datei(filename,x.datei,text,danach)])}
    fehlerBlatt('Das Speichern hat nicht geklappt. Versuch es noch einmal.')});
}
async function einlesen(txt){
  let j;try{j=JSON.parse(txt)}catch{}
  if(!j||j.app!=='tokeh-logbuch'||!j.log||typeof j.log!=='object')return fehlerBlatt('Das ist keine Sicherung aus dieser App.');
  // Zu welcher Geckoart sie gehört, steht darin. Sicherungen aus der Zeit vor der Auswahl sind vom Tokeh
  const art=j.config&&ARTEN[j.config.art]&&![...Object.entries(j.log),...Object.entries(j.tafel||{})].some(vorAuswahl)?j.config.art:'tokeh',fremd=art!==GECKO.id;
  if(fremd&&await bilderFehlen(art))return;
  if(artOffen)await mitnehmen(art);
  const x=fremd?await aufschlagen(art):S,r=auswerten(art,x.months,x.cfg),hier=new Map([...r.e,...r.z].map(e=>[e.id,e])),aelter=(id,e)=>hier.has(id)&&(hier.get(id).u||0)>=(e.u||0);
  const da_=new Set(await GERAET.fotos.kennungen());let bilder=0;
  for(const[id,f]of Object.entries(j.fotos||{})){if(!bildId(id)||da_.has(id)||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f))continue;await GERAET.fotos.ausText(id,f);da_.add(id);bilder++}
  const ops={};let n=0;
  for(let[id,e]of Object.entries(j.log)){if(!/^[\w-]{1,40}$/.test(id)||!e||!ART_[e.k]||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.t)||aelter(id,e))continue;
    if(e.img&&!da_.has(e.img))e={...e,img:null,iw:null,ih:null}; // Foto liegt der Sicherung nicht bei
    (ops[pfad(e.t)]=ops[pfad(e.t)]||{})[id]=e;n++}
  const l=Object.entries(ops).map(([p,e])=>({p,d:{e}}));
  for(const[id,z]of Object.entries(j.tafel||{})){if(!/^[\w-]{1,40}$/.test(id)||!z||z.k!=='tafel'||!z.n||!ZWECK[z.w]||aelter(id,z))continue;l.push({p:TAFEL,d:{e:{[id]:z}}});n++}
  // Einstellungen nur dort übernehmen, wo hier noch nichts geändert wurde
  const c={};if(j.config)for(const k of Object.keys(VORGABE))if(k!=='saved'&&k!=='art'&&j.config[k]!=null&&typeof j.config[k]===typeof VORGABE[k]&&(r.c[k]==null||r.c[k]===''))c[k]=j.config[k];
  if(Object.keys(c).length)l.push({p:'config/app',d:c});
  const was=[n&&(n===1?'1 Eintrag':n+' Einträge'),bilder&&(bilder===1?'1 Foto':bilder+' Fotos')].filter(Boolean).join(' und '),wo=fremd?` beim ${ARTEN[art].n}`:'',fertig=()=>{zu();melde(was?`${was}${wo} eingelesen`:`Alles schon${wo} vorhanden`)};
  GECKO.merke(art);if(l.length)schreibe(l,art);if(!fremd)return fertig();
  let y=x;try{await leeren();y=await aufschlagen(art)}catch{} // sonst liegt noch alles in S.box und zählt trotzdem mit
  const k=$('#einlesen',blatt);return farbwelle(k&&k.closest('.row')||blatt,art,()=>{umschlagen(art,y);fertig()});
}

/* ---------- Zeichnen und Start ---------- */
$('#main').addEventListener('scroll',statusfarbe,{passive:true});
function homeNeu(){$('#home').innerHTML=formular('home');$('#home [data-p=tiles]')._h=null}
function zeigen(){
  navZeigen();
  for(const s of $$('main>section'))s.hidden=s.id!=='v-'+T.tab&&s!==neben;
  ANSICHT[T.tab]();knopfZeigen();netz();statusfarbe();if(blase&&!blase.b.offsetParent)blaseZu(true);
  if(offen&&!offen.el.isConnected){offen.k.classList.remove('wischt');offen=null}
  if(zug&&!zug.ziel.isConnected)loslassen();
}
function alles(){rechne();zeigen()}
kleide(GECKO.id);

const ziel_=h=>{if(h==='tafel'||TABS.some(t=>t[0]===h)){T.tab=h;return true}if(SEITE[h]){T.tab='mehr';T.seite=h;return true}return false};
addEventListener('hashchange',()=>wechsel(()=>{if(ziel_(location.hash.slice(1)))zeigen()}));
// Angefangene Eingabe behalten, falls iOS die App im Hintergrund beendet
const ENT='tokeh.entwurf';
const entwurfMerken=()=>{try{const d=D.home;summe(d)||d.note?localStorage.setItem(ENT,JSON.stringify({z:Date.now(),art:GECKO.id,d,mehr:!!($('#home details')||{}).open})):localStorage.removeItem(ENT)}catch{}};
let letzterTag=heute(),REG=null,geprueft=Date.now();
const wachwerden=()=>{
  if(document.visibilityState!=='visible')return entwurfMerken();
  versuch=0;senden();himmelZeigen();
  if(REG&&Date.now()-geprueft>3600000){geprueft=Date.now();REG.update().catch(()=>{})}
  if(letzterTag!==heute()){letzterTag=heute();V.m=letzterTag.slice(0,7);V.tag=null;alles();if(S.bereit)umsehen()}
};
document.addEventListener('visibilitychange',wachwerden);addEventListener('pagehide',entwurfMerken);setInterval(wachwerden,300000);

let installieren=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installieren=e;if(T.tab==='mehr')zeigen()});
addEventListener('appinstalled',()=>{installieren=null;if(T.tab==='mehr')zeigen()});

/* Betrieb ohne Netz: sw.js legt alle Dateien auf dem Gerät ab. Erst wenn das ganz geklappt hat, meldet die App „Fertig“.
   Danach startet sie immer aus dieser Ablage, auch wenn es die Internetadresse nicht mehr gibt. */
const aktiv=r=>new Promise(ok=>{if(r.active)return ok(true);const w=r.installing||r.waiting;if(!w)return ok(false);
  w.addEventListener('statechange',()=>{if(w.state==='activated')ok(true);else if(w.state==='redundant')ok(false)})});
async function ablegen(n=0){
  let da=false;try{REG=await navigator.serviceWorker.register('sw.js');da=await aktiv(REG)}catch{}
  ablage=da?'fertig':'laedt';if(da)dauerhaft();else setTimeout(()=>ablegen(n+1),Math.min(30000,2500*1.5**n));
  netz();
}
function start(){
  let mehr=false;
  try{const x=JSON.parse(localStorage.getItem(ENT)||'null');localStorage.removeItem(ENT);if(x&&x.d&&Date.now()-x.z<7200000&&(x.art||GECKO.id)===GECKO.id){D.home=entwurf(x.d);mehr=x.mehr}}catch{}
  ziel_(location.hash.slice(1));if(!ANSICHT[T.tab])T.tab='futter';
  rechne();homeNeu();if(mehr)$('#home details').open=true;
  if(WEB&&'serviceWorker'in navigator){
    const sw=navigator.serviceWorker,schonDa=!!sw.controller;ablage=schonDa?'fertig':'laedt';
    sw.addEventListener('controllerchange',()=>{if(schonDa)melde('Neue Version geladen',null,null,false,['Neu starten',()=>{entwurfMerken();location.reload()}])});
    ablegen();
  }
  // Das Startbild gibt die App frei: Jetzt erst kommt die Seite sichtbar herein
  document.addEventListener('startweg',()=>{statusfarbe();kommt(seite_());artFragen()});if(!window.STARTBILD){const s=$('#start');if(s)s.remove()}
  zeigen();verbinden();
}
start();
}
