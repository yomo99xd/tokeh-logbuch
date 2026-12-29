/* Tokeh-Logbuch: Speicher, Fotos und Dateien auf diesem Gerät.
   Alles liegt in der IndexedDB des Browsers, nichts geht ins Netz:
     blaetter   Schlüssel = Pfad (log/2026-12, log/tafel, config/app), Inhalt = das Dokument.
                Jede Geckoart hat ihr eigenes Logbuch: Das des Tokeh war zuerst da und liegt ohne Vorsatz, die anderen unter krone/…, tag/… und so weiter
     fotos      Schlüssel = Kennung, Inhalt = { typ, daten }
   Soll die App später mit einem eigenen Server reden, genügt es, diese Datei auszutauschen:
   app.js benutzt nur GERAET.db, GERAET.fotos, GERAET.sichern und GERAET.ios. */
const GERAET=(()=>{
'use strict';
const NAME='tokeh',FASSUNG=1;
let offen=null;
const oeffnen=()=>new Promise((ok,nein)=>{
  const r=indexedDB.open(NAME,FASSUNG),uhr=setTimeout(()=>nein(new Error('keine Antwort')),4000); // iOS antwortet beim ersten Mal manchmal gar nicht
  r.onupgradeneeded=()=>{for(const l of['blaetter','fotos'])if(!r.result.objectStoreNames.contains(l))r.result.createObjectStore(l)};
  r.onerror=()=>{clearTimeout(uhr);nein(r.error)};
  r.onsuccess=()=>{clearTimeout(uhr);const d=offen=r.result;d.onversionchange=()=>{d.close();offen=null};d.onclose=()=>{offen=null};ok(d)};
});
// iOS trennt die Datenbank manchmal, wenn die App lange im Hintergrund lag. Dann einmal neu öffnen und wiederholen.
async function vorgang(lager,art,tun,nochmal=true){
  try{
    const d=offen||await oeffnen();
    return await new Promise((ok,nein)=>{
      const t=d.transaction(lager,art,{durability:art==='readwrite'?'strict':'default'}),erg={};
      tun(t.objectStore(lager),erg);
      t.oncomplete=()=>ok(erg.wert);t.onabort=t.onerror=()=>nein(t.error||new Error('abgebrochen'));
    });
  }catch(x){
    const voll=x&&x.name==='QuotaExceededError';
    if(!voll){offen=null;if(nochmal)return vorgang(lager,art,tun,false)}
    throw{code:voll?'quota_exceeded':'unavailable',message:String(x&&x.message||x)};
  }
}

/* ---------- Dokumente ---------- */
const kopie=o=>o&&typeof o==='object'?JSON.parse(JSON.stringify(o)):o;
const istObjekt=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const mische=(a,b)=>{const c={...a};for(const k in b)c[k]=istObjekt(b[k])&&istObjekt(c[k])?mische(c[k],b[k]):b[k];return c};
const hoerer=new Set(),kanal='BroadcastChannel'in self?new BroadcastChannel(NAME):null;
const sag=()=>hoerer.forEach(f=>f());
if(kanal)kanal.onmessage=sag; // ein zweites offenes Fenster zieht nach
const geaendert=()=>{sag();if(kanal)kanal.postMessage(1)};
const folge=(holen,ok,nein)=>{let an=true;const f=()=>holen().then(s=>{if(an)ok(s)},x=>{if(an&&nein)nein(x)});hoerer.add(f);f();return()=>{an=false;hoerer.delete(f)}};
const blatt=(pfad,d)=>({id:pfad.slice(pfad.lastIndexOf('/')+1),exists:d!==undefined,data:()=>d});
const db={
  doc(pfad){
    const lesen=()=>vorgang('blaetter','readonly',(l,e)=>{const q=l.get(pfad);q.onsuccess=()=>{e.wert=q.result}}).then(d=>blatt(pfad,d));
    const setzen=tun=>vorgang('blaetter','readwrite',l=>{const q=l.get(pfad);q.onsuccess=()=>l.put(tun(q.result),pfad)}).then(geaendert);
    return{get:lesen,set:d=>setzen(()=>kopie(d)),update:d=>setzen(alt=>mische(alt||{},kopie(d))),onSnapshot:(ok,nein)=>folge(lesen,ok,nein)};
  },
  collection(name){
    const lesen=()=>vorgang('blaetter','readonly',(l,e)=>{const r=IDBKeyRange.bound(name+'/',name+'/\uffff'),k=l.getAllKeys(r),v=l.getAll(r);v.onsuccess=()=>{e.wert=k.result.map((p,i)=>blatt(p,v.result[i]))}}).then(docs=>({docs}));
    return{get:lesen,onSnapshot:(ok,nein)=>folge(lesen,ok,nein)};
  },
  // Alle Blätter, deren Pfad passt, als [Pfad, Inhalt]
  blaetter:passt=>vorgang('blaetter','readonly',(l,e)=>{e.wert=[];const k=l.getAllKeys();k.onsuccess=()=>{for(const p of k.result)if(passt(p)){const q=l.get(p);q.onsuccess=()=>e.wert.push([p,q.result])}}}),
  // Ein ganzes Logbuch in einem Zug unter einen anderen Vorsatz legen: Entweder zieht alles um oder nichts
  umziehen:(von,nach)=>vorgang('blaetter','readwrite',l=>{const k=l.getAllKeys();k.onsuccess=()=>{for(const p of k.result){
    if(!(von?p.startsWith(von):/^(log|config)\//.test(p)))continue;
    const z=nach+p.slice(von.length),q=l.get(p),r=l.get(z);r.onsuccess=()=>{l.put(r.result?mische(r.result,q.result):q.result,z);l.delete(p)}}}}).then(()=>{if(kanal)kanal.postMessage(1)})
};

/* ---------- Fotos ---------- */
const LEER='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',adressen=new Map(),unterwegs=new Set();
const foto=id=>vorgang('fotos','readonly',(l,e)=>{const q=l.get(id);q.onsuccess=()=>{e.wert=q.result}});
const merke=(id,f)=>{const u=URL.createObjectURL(new Blob([f.daten],{type:f.typ}));adressen.set(id,u);for(const i of document.querySelectorAll(`img[data-foto="${id}"]`))i.src=u;return u};
const ablegen=(id,f)=>vorgang('fotos','readwrite',l=>{l.put(f,id)}).then(()=>{merke(id,f);return{id}});
const fotos={
  // sofort eine Adresse; ist das Foto noch nicht geladen, wird es in alle Bilder mit data-foto nachgereicht
  url(id){
    if(!adressen.has(id)&&!unterwegs.has(id)){unterwegs.add(id);foto(id).then(f=>{if(f&&!adressen.has(id))merke(id,f)}).catch(()=>{}).finally(()=>unterwegs.delete(id))}
    return adressen.get(id)||LEER;
  },
  async upload(blob){return ablegen('f'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),{typ:blob.type||'image/jpeg',daten:await blob.arrayBuffer()})},
  delete:id=>vorgang('fotos','readwrite',l=>{l.delete(id)}).then(()=>{const u=adressen.get(id);if(u)URL.revokeObjectURL(u);adressen.delete(id)}),
  kennungen:()=>vorgang('fotos','readonly',(l,e)=>{const q=l.getAllKeys();q.onsuccess=()=>{e.wert=q.result}}),
  async alsText(id){const f=await foto(id);if(!f)return null;const b=new Uint8Array(f.daten);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return`data:${f.typ};base64,${btoa(s)}`},
  ausText(id,text){const[kopf,rest]=text.split(','),s=atob(rest),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return ablegen(id,{typ:kopf.slice(5).split(';')[0],daten:b.buffer})}
};

/* ---------- Dateien ---------- */
// iPhone und iPad: das Teilen-Menü mit „In Dateien sichern“. Sonst ein normaler Download.
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const TYP={pdf:'application/pdf',csv:'text/csv',json:'application/json'};
async function sichern({filename,data}){
  const f=data instanceof File?data:new File([data],filename,{type:TYP[filename.split('.').pop()]||'application/octet-stream'});
  if(ios&&navigator.canShare&&navigator.canShare({files:[f]})){
    try{await navigator.share({files:[f]});return}
    catch(x){
      if(x&&x.name==='AbortError')throw{code:'declined'};
      if(x&&x.name==='NotAllowedError')throw{code:'tippen',datei:f}; // hat zu lange gedauert, iOS will einen neuen Fingertipp
    }
  }
  const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),60000);
}
return{db,fotos,sichern,ios};
})();
