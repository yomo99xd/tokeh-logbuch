/* Gecko-Logbuch auf dem iPhone: Speicher, Fotos und Dateien.
   Diese Datei ersetzt in der App das geraet.js der Web-App und bietet dasselbe an: GERAET.db, GERAET.fotos, GERAET.sichern und GERAET.ios.
   Die Einträge liegen nicht im Speicher des Browsers, den iOS bei Platzmangel leeren darf, sondern als Dateien in der App (Speicher.swift).
   Alle Blätter zusammen sind eine Datei. Sie steht hier im Arbeitsspeicher und wird nach jeder Änderung ganz geschrieben, die Fotos liegen einzeln.
   In der Datei steht auch die gewählte Geckoart: Wüsste die App sie nicht mehr, würde sie neu fragen und könnte Logbücher vermischen. */
const IPHONE={ruf:(tun,rest={})=>webkit.messageHandlers.iphone.postMessage({tun,...rest})}; // das Gegenstück ist Bruecke.swift
const GERAET=(()=>{
'use strict';
const ruf=(tun,rest)=>IPHONE.ruf(tun,rest).catch(x=>{const t=String(x&&x.message||x);throw{code:t.includes('voll')?'quota_exceeded':'unavailable',message:t}});
const kopie=o=>o&&typeof o==='object'?JSON.parse(JSON.stringify(o)):o;
const istObjekt=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const mische=(a,b)=>{const c={...a};for(const k in b)c[k]=istObjekt(b[k])&&istObjekt(c[k])?mische(c[k],b[k]):b[k];return c};

/* ---------- Logbuch ---------- */
let blaetter=null,laedt=null,art='';
const laden=()=>laedt||(laedt=(async()=>{
  for(let stufe=0;;stufe++){ // ist die Datei beschädigt, gilt der Stand vom Tag davor
    const t=await ruf('laden',{stufe});if(t==null)return blaetter=new Map();
    let d=null;try{d=JSON.parse(t)}catch{}
    if(d&&d.app==='gecko-logbuch'&&istObjekt(d.blaetter)){blaetter=new Map(Object.entries(d.blaetter));art=d.art||'';
      if(art&&!GECKO.gemerkt()){GECKO.merke(art);if(localStorage.getItem('tokeh.art')===art){location.reload();return new Promise(()=>{})}} // dann stimmen auch Farben und Startbild
      if(!stufe)aufraeumen().catch(()=>{});return}
  }
})().catch(x=>{laedt=null;throw x}));
// Schreibt den ganzen Stand. Wer etwas ändert, solange noch geschrieben wird, kommt zusammen mit allen anderen beim nächsten Mal dran
let laeuft=Promise.resolve(),naechstes=null;
const schreiben=()=>naechstes||(naechstes=laeuft.then(()=>{naechstes=null;art=GECKO.gemerkt();
  const p=ruf('schreiben',{text:JSON.stringify({app:'gecko-logbuch',v:1,art,blaetter:Object.fromEntries(blaetter)})});laeuft=p.catch(()=>{});return p}));
// Fotos, zu denen es keinen Eintrag mehr gibt. Nur gleich beim Öffnen, dann ist gerade keins unterwegs
async function aufraeumen(){
  if(!blaetter.size)return;const da=await ruf('fotoListe'),gebraucht=new Set(),merke=d=>{for(const e of Object.values(d&&d.e||{}))if(e&&e.img)gebraucht.add(e.img)};
  blaetter.forEach(merke);for(const o of JSON.parse(localStorage.getItem('tokeh.box')||'[]'))merke(o&&o.d);
  for(const id of da)if(!gebraucht.has(id))await ruf('fotoLoeschen',{id});
}
const hoerer=new Set(),sag=()=>hoerer.forEach(f=>f());
const folge=(holen,ok,nein)=>{let an=true;const f=()=>holen().then(s=>{if(an)ok(s)},x=>{if(an&&nein)nein(x)});hoerer.add(f);f();return()=>{an=false;hoerer.delete(f)}};
const blatt=pfad=>{const d=kopie(blaetter.get(pfad));return{id:pfad.slice(pfad.lastIndexOf('/')+1),exists:d!==undefined,data:()=>d}};
const db={
  doc(pfad){
    const lesen=()=>laden().then(()=>blatt(pfad)),setzen=tun=>laden().then(()=>{blaetter.set(pfad,tun(blaetter.get(pfad)));return schreiben()}).then(sag);
    return{get:lesen,set:d=>setzen(()=>kopie(d)),update:d=>setzen(alt=>mische(alt||{},kopie(d))),onSnapshot:(ok,nein)=>folge(lesen,ok,nein)};
  },
  collection(name){
    const lesen=()=>laden().then(()=>({docs:[...blaetter.keys()].filter(p=>p.startsWith(name+'/')).sort().map(blatt)}));
    return{get:lesen,onSnapshot:(ok,nein)=>folge(lesen,ok,nein)};
  },
  // Alle Blätter, deren Pfad passt, als [Pfad, Inhalt]
  blaetter:passt=>laden().then(()=>[...blaetter.keys()].filter(passt).sort().map(p=>[p,kopie(blaetter.get(p))])),
  // Ein ganzes Logbuch unter einen anderen Vorsatz legen. Es steht in einer Datei, deshalb zieht alles um oder nichts
  umziehen:(von,nach)=>laden().then(()=>{for(const p of [...blaetter.keys()]){
    if(!(von?p.startsWith(von):/^(log|config)\//.test(p)))continue;
    const z=nach+p.slice(von.length),d=blaetter.get(p);blaetter.delete(p);blaetter.set(z,blaetter.has(z)?mische(blaetter.get(z),d):d)}return schreiben()})
};

/* ---------- Fotos ---------- */
const inhalt=b=>new Promise((ok,nein)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]||'');r.onerror=()=>nein(r.error);r.readAsDataURL(b)});
const fotos={
  url:id=>'foto/'+id, // liefert Dateien.swift
  async upload(blob){const id='f'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);await ruf('fotoSchreiben',{id,typ:blob.type||'image/jpeg',daten:await inhalt(blob)});return{id}},
  delete:id=>ruf('fotoLoeschen',{id}),
  kennungen:()=>ruf('fotoListe'),
  alsText:id=>ruf('fotoLesen',{id}),
  ausText(id,text){const[kopf,rest]=text.split(',');return ruf('fotoSchreiben',{id,typ:kopf.slice(5).split(';')[0],daten:rest}).then(()=>({id}))}
};

/* ---------- Dateien ---------- */
// Das Teilen-Menü mit „In Dateien sichern“. Die Datei geht in Stücken hinüber, eine Sicherung mit vielen Fotos kann groß sein
const STUECK=3<<20;
async function sichern({filename,data}){
  const b=data instanceof Blob?data:new Blob([data]);
  await ruf('teilenAnfang',{name:filename});
  for(let i=0;i<b.size;i+=STUECK)await ruf('teilenStueck',{daten:await inhalt(b.slice(i,i+STUECK))});
  if(await ruf('teilen')!=='fertig')throw{code:'declined'};
}
return{db,fotos,sichern,ios:true,
  artMerken(){if(blaetter&&GECKO.gemerkt()!==art)schreiben().catch(()=>{})}};
})();
