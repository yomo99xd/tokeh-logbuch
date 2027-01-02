/* Die Geckoarten: Namen, Farben, Bilder und Vorgaben. Diese Datei läuft als erste, damit schon das Startbild zur gewählten Art passt.
   Eine weitere Art braucht: einen Eintrag hier, einen Farbblock [data-art=…] in style.css und einen Ordner arten/<Kennung>/ mit den Bildern.
     n      Name in Sätzen („dein Kronengecko“), lang: ganzer Name, lat: wissenschaftlicher Name, des: im zweiten Fall
     x      Kurzbeschreibung bei der Auswahl, kurz: Name auf der Karte dort
     reiter Beschriftung in der Leiste unten, app: Name der App und ihrer Dateien
     grund  Farbe der Seite (--n1), oben: Farbe über dem Startbild, beide für die Statusleiste
     druck  sechs Farben für die PDF-Zettel, von dunkel nach hell
     tags   am Tag wach, dann zählt der Mond nicht, ruf: Aufnahme beim Antippen, brei: frisst auch Fruchtbrei
     maul   wo im Bild kopf.webp das Maul ist, als Anteil der Breite. Es liegt immer am unteren Rand
     schwanz wo sich der Schwanz im Bild unten auf „Füttern“ dreht, ohne Angabe gibt es kein eigenes Bild dafür
     masse  Größe der Bilder in Punkten, zeigt: was auf dem großen Bild zu sehen ist
     futter was beim Füttern zuerst zur Auswahl steht, tun: Aufgaben [Kennung, Name, alle wie viele Tage, Hinweis]
     bsp    Beispiele für Gewicht und Länge eines erwachsenen Tiers
     Dazu im Ordner: app.webmanifest und die vier Symbole für den Home-Bildschirm. Die Karte steht außerdem in sw.js
     fotos  Bildnachweis [wer, Nummer bei iNaturalist, Lizenz] */
const ARTEN=(()=>{
  const wasser=['wasser','Wassernapf frisch füllen',1],tiere=['futter','Futtertiere versorgen',2],scheiben=['scheiben','Scheiben putzen',14],
    uvb=['uvb','UVB-Lampe messen oder tauschen',180,'Wann sie getauscht werden soll, steht beim Hersteller.'],
    sprueh=['spruehen','Terrarium besprühen',1],wetbox=['wetbox','Wetbox feucht halten',3],schale=['schale','Calciumschale auffüllen',7];
  return{__proto__:null,
    leopard:{n:'Leopardgecko',kurz:'Leopardgecko',lang:'Leopardgecko',lat:'Eublepharis macularius',des:'des Leopardgeckos',reiter:'Gecko',app:'Gecko-Logbuch',
      x:'Der Klassiker für Einsteiger. Er lebt am Boden, mag es eher trocken, wird abends munter und ist oft recht zutraulich.',
      grund:'#18142e',oben:'#221d42',druck:['#231e44','#493e7c','#4d4675','#756e99','#a59ec4','#d6d1e6'],maul:.325,schwanz:[.475,.569],bsp:[60,21],
      masse:{kopf:[660,638],rumpf:[1160,860],schwanz:[1160,860],ganz:[1160,645],klettert:[1180,616],haengt:[720,712]},zeigt:'Ein Leopardgecko von der Seite: gelb und weiß mit dunklen Flecken, der Schwanz dick und geringelt',
      futter:['heimchen','steppe','mittelmeer','schabe','heuschrecke','mehlwurm'],tun:[wasser,tiere,wetbox,schale,scheiben,uvb],
      fotos:[['Taylor DiTarando',335350575,'by'],['Viktor Strenada',766915451,'by'],['Zinogre',78770991,'sa'],['Zinogre',78694002,'sa']]},
    krone:{n:'Kronengecko',kurz:'Kronengecko',lang:'Kronengecko',lat:'Correlophus ciliatus',des:'des Kronengeckos',reiter:'Gecko',app:'Gecko-Logbuch',
      x:'Der mit den Wimpern. Er klettert gern, braucht ein hohes Regenwald-Terrarium und frisst neben Insekten oft Fruchtbrei.',
      grund:'#081e14',oben:'#092b1b',druck:['#0b3522','#1d5635','#3a5c47','#62806c','#93b19c','#c9dccf'],maul:.271,bsp:[40,20],brei:true,
      masse:{kopf:[660,638],rumpf:[1160,800],ganz:[1160,800],klettert:[1180,544],haengt:[600,1670]},zeigt:'Ein Kronengecko von der Seite: goldgelb, mit Stacheln wie Wimpern über den Augen und einem Kamm am Hinterkopf',
      futter:['brei','heimchen','steppe','mittelmeer','schabe'],tun:[wasser,sprueh,tiere,scheiben,uvb],
      fotos:[['Lennart Hudel',33604286,'by'],['Lennart Hudel',33605620,'by'],['Lennart Hudel',33606417,'by'],['Jessica Utrup',585462468,'by']]},
    tag:{n:'Taggecko',kurz:'Madagaskar-Taggecko',lang:'Madagaskar-Taggecko',lat:'Phelsuma grandis',des:'des Taggeckos',reiter:'Gecko',app:'Gecko-Logbuch',
      x:'Auffällig bunt und am Tag wach. Eher zum Beobachten: Seine Haut ist sehr empfindlich, UVB und Feuchtigkeit müssen stimmen.',
      grund:'#001e20',oben:'#002a2c',druck:['#00383a','#005f5f','#2b5f5e','#558483','#87b2b0','#c4dcda'],maul:.325,schwanz:[.289,.487],bsp:[60,25],brei:true,tags:true,
      masse:{kopf:[660,638],rumpf:[1160,830],schwanz:[1160,830],ganz:[1160,818],klettert:[1180,369],haengt:[640,1157]},zeigt:'Ein Madagaskar-Taggecko von oben: leuchtend grün mit roten Flecken, die Zehen breit wie kleine Scheiben',
      futter:['heimchen','steppe','mittelmeer','brei','schabe'],tun:[wasser,sprueh,tiere,scheiben,uvb],
      fotos:[['Marius Burger',186603848,null],['Marius Burger',188293904,null],['Matteo Bellucci',455920501,'by'],['Emanuele Santarelli',376328202,'sa']]},
    fett:{n:'Fettschwanzgecko',kurz:'Afrikanischer Fettschwanzgecko',lang:'Afrikanischer Fettschwanzgecko',lat:'Hemitheconyx caudicinctus',des:'des Fettschwanzgeckos',reiter:'Gecko',app:'Gecko-Logbuch',
      x:'Dem Leopardgecko ähnlich, aber oft etwas ruhiger und zurückhaltender. Er mag es etwas feuchter.',
      grund:'#24140d',oben:'#341d13',druck:['#3f2417','#6b432c','#6e4f3c','#927460','#bca28f','#e2d3c6'],maul:.286,schwanz:[.323,.602],bsp:[55,20],
      masse:{kopf:[660,638],rumpf:[1160,850],schwanz:[1160,850],ganz:[1160,541],klettert:[1180,474],haengt:[640,496]},zeigt:'Ein Afrikanischer Fettschwanzgecko von der Seite: breite braune und helle Bänder, der Schwanz dick und geringelt',
      futter:['heimchen','steppe','mittelmeer','schabe','heuschrecke','mehlwurm'],tun:[wasser,tiere,wetbox,schale,scheiben,uvb],
      fotos:[['Chris Vynbos',16133991,'sa'],['Bailey Duncan',733389992,'by']]},
    tokeh:{n:'Tokeh',kurz:'Tokeh',lang:'Tokeh',lat:'Gekko gecko',des:'des Tokeh',reiter:'Tokeh',app:'Tokeh-Logbuch',
      x:'Bekannt, eindrucksvoll und laut. Er wehrt sich und beißt kräftig zu, deshalb eher etwas für Erfahrene.',
      grund:'#0a1831',oben:'#0e2246',druck:['#0f2347','#23497f','#3d5a80','#5b7391','#8fabc9','#c9d8e8'],maul:.304,schwanz:[.087,.451],bsp:[180,27],ruf:true,
      masse:{kopf:[660,638],rumpf:[681,689],schwanz:[819,789],ganz:[1160,1257],klettert:[1179,462],haengt:[690,1044]},zeigt:'Ein Tokeh von oben: graubraune Haut mit orangen Flecken, der Schwanz hell und dunkel geringelt',
      futter:null,tun:null,fotos:[['Bilder vom Herausgeber der App']]},
    riese:{n:'Riesengecko',kurz:'Neukaledonischer Riesengecko',lang:'Neukaledonischer Riesengecko',lat:'Rhacodactylus leachianus',des:'des Riesengeckos',reiter:'Gecko',app:'Gecko-Logbuch',
      x:'Einer der größten lebenden Geckos. Spannend für Fortgeschrittene mit Platz für ein großes Terrarium zum Klettern.',
      grund:'#0d1c1c',oben:'#122827',druck:['#17302f','#33564f','#45605a','#6b857d','#9bb3aa','#cfdcd6'],maul:.302,bsp:[250,35],brei:true,
      masse:{kopf:[660,638],rumpf:[1160,800],ganz:[1160,805],klettert:[1180,408],haengt:[600,1782]},zeigt:'Ein Neukaledonischer Riesengecko von oben: kräftig gebaut, braun mit hellen Flecken, der Schwanz kurz',
      futter:['brei','heimchen','steppe','schabe','heuschrecke'],tun:[wasser,sprueh,tiere,scheiben,uvb],
      fotos:[['Chuck Wilson',599688593,null],['Lennart Hudel',33611667,'by'],['Lennart Hudel',33606355,'by'],['Lennart Hudel',33603671,'by']]}
  }})();
const GECKO={
  id:'tokeh',wunsch:'',
  get art(){return ARTEN[this.id]},
  // Der Tokeh war zuerst da, seine Bilder liegen deshalb noch neben der App
  bild(was,id=this.id){return id==='tokeh'&&was!=='karte'?({ganz:'tokeh-ganz',klettert:'tokeh-klettert',haengt:'tokeh-haengt'}[was]||was)+'.webp':`arten/${id}/${was}.webp`},
  // Alle Bilder, die eine Art zusätzlich braucht. Die des Tokeh sind immer dabei
  bilder(id=this.id){return id==='tokeh'?[]:['laeufer',...Object.keys(ARTEN[id].masse)].map(b=>this.bild(b,id))},
  // Setzt alles, was außerhalb der Seiten liegt. app.js zeichnet danach die Seiten neu
  setze(id){
    if(!ARTEN[id])return;
    this.id=id;const a=this.art,h=document.documentElement;
    h.dataset.art=id;h.style.setProperty('--maul',a.maul);if(a.schwanz)h.style.setProperty('--dreh',a.schwanz.map(x=>x*100+'%').join(' '));
    this.schild();
  },
  // Name und Symbol, wie sie auf den Home-Bildschirm kommen. Solange nichts gewählt ist, bleiben sie allgemein
  schild(){
    const id=this.gemerkt(),a=ARTEN[id]||{app:'Gecko-Logbuch',reiter:'Gecko'},o=id&&id!=='tokeh'?`arten/${id}/icon-`:'',l=(r,u)=>{const e=document.querySelector(`link[rel="${r}"]`);if(e&&e.getAttribute('href')!==u)e.setAttribute('href',u)};
    document.title=a.app;const m=document.querySelector('meta[name="apple-mobile-web-app-title"]');if(m)m.content=a.reiter;
    l('manifest',id?`arten/${id}/app.webmanifest`:'manifest.webmanifest');l('apple-touch-icon',o?o+'180.png':'icon-kopf-180.png');l('icon',o?o+'192.webp':'icon-kopf-192.png');
  },
  // Welche Geckoart gerade dran ist. Sie bestimmt auch, welches Logbuch die App aufschlägt
  wahl:'',
  gemerkt(){return this.wahl},
  merke(id){if(this.wahl===id)return;this.wahl=id;try{localStorage.setItem('tokeh.art',id)}catch{}this.schild()}
};
try{const id=localStorage.getItem('tokeh.art');if(ARTEN[id])GECKO.wahl=id}catch{}
// Wer die App mit dem Symbol seiner Art ablegt, startet mit ?art=… in der Adresse. Das gilt, bis etwas gewählt ist
if(!GECKO.gemerkt()){const w=new URLSearchParams(location.search).get('art');if(ARTEN[w])GECKO.wunsch=w}
GECKO.setze(GECKO.gemerkt()||GECKO.wunsch||'tokeh');
document.querySelector('meta[name="theme-color"]').content=GECKO.art.grund;
// Die Bilder, die gleich zu sehen sind, schon jetzt holen
for(const b of['laeufer','kopf']){const l=document.createElement('link');l.rel='preload';l.as='image';l.href=GECKO.bild(b);document.head.append(l)}
