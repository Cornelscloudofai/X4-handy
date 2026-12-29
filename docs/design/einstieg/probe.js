// Probestück „Die erste Fahrt“: kleine Bühne im Spiellook. Preise, Orte und Mengen stammen aus einem neuen Spiel mit Handels-Start.
const svg = (p, n = 22) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const FELDER = [
  ['Sektor', '<path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z"/>'],
  ['Stationen', '<path d="M12 3.5 20.5 12 12 20.5 3.5 12z"/><path d="M12 8.5 15.5 12 12 15.5 8.5 12z" fill="currentColor"/>'],
  ['Flotte', '<path d="M4 17 20 12 4 7l3 5z"/><path d="M7 12h6"/>'],
  ['Planer', '<rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="9.5" width="6" height="5" rx="1"/><path d="M8.5 6.5c4 0 3 5.5 7 5.5M8.5 17.5c4 0 3-5.5 7-5.5"/>'],
  ['Aufträge', '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8.5h6M9 12h6M9 15.5h4"/>'],
  ['Handel', '<ellipse cx="12" cy="6.5" rx="6.5" ry="2.5"/><path d="M5.5 6.5v5c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-5"/><path d="M5.5 11.5v5c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-5"/>'],
];
// linke und rechte Kante der sechs Felder im gemalten Rahmen (Anteile der Breite)
const KANTEN = [[4.46, 19.01], [20.4, 34.43], [35.73, 49.54], [50.84, 64.73], [66.03, 80.3], [81.55, 95.35]];
const lage = (i) => `left:${KANTEN[i][0]}%;width:${(KANTEN[i][1] - KANTEN[i][0]).toFixed(2)}%`;

// Orte: Lage auf der Bühne; Schild über oder unter der Station
const ORTE = {
  hp: { n: 'Handelsposten', vom: 'vom Handelsposten', zum: 'zum Handelsposten', x: 243, y: 361, s: 'unten', km: [25, -40] },
  si: { n: 'Siliziumwerk', vom: 'vom Siliziumwerk', zum: 'zum Siliziumwerk', x: 75, y: 185, s: 'unten', km: [-80, -150] },
  me: { n: 'Metallhütte', vom: 'von der Metallhütte', zum: 'zur Metallhütte', x: 331, y: 329, s: 'oben', km: [80, -60] },
  gr: { n: 'Grenzposten', vom: 'vom Grenzposten', zum: 'zum Grenzposten', x: 75, y: 489, s: 'oben', km: [-80, 40] },
  we: { n: 'Zhin-Werft', vom: 'von der Werft', zum: 'zur Werft', x: 355, y: 505, s: 'oben', km: [95, 50] },
};
const WAREN = {
  en: { n: 'Energiezellen', c: '#ffd84d', vol: 1, ic: '<rect x="6.5" y="5" width="11" height="15.5" rx="2"/><path d="M10 3.5h4"/><path d="M12.8 8 9.8 13h4l-2.8 5"/>', kauf: { hp: [11.15, 170000] }, verk: { si: 21.59, me: 20.8, gr: 19.8, we: 19.1 } },
  hu: { n: 'Hüllenteile', c: '#3fe0c5', vol: 12, ic: '<path d="M4 6.5h16v11H4z"/><path d="M4 12h16M12 6.5v11"/>', kauf: { me: [240.5, 176], hp: [272, 387] }, verk: { we: 291.5, hp: 272 } },
  cl: { n: 'Claytronik', c: '#b690ff', vol: 24, ic: '<path d="M12 3.5 19.5 7.5v9L12 20.5 4.5 16.5v-9z"/><path d="M4.5 7.5 12 11.5l7.5-4M12 11.5v9"/>', kauf: { hp: [2346, 90] }, verk: { we: 2604 } },
  sc: { n: 'Siliziumscheiben', c: '#ff9b62', vol: 18, ic: '<circle cx="12" cy="12" r="8"/><path d="M7 9h10M6 12h12M7 15h10M12 4v16"/>', kauf: { si: [359, 200] }, verk: { hp: 396 } },
};
const cr = (n) => Math.round(n).toLocaleString('de-DE');

{
  const halter = document.getElementById('halter'), bu = document.getElementById('buehne');
  const passend = new ResizeObserver(() => { const s = halter.clientWidth / 430; bu.style.transform = `scale(${s})`; halter.style.height = `${764 * s}px`; });
  passend.observe(halter);
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lauf = 0; // Nummer des Durchgangs: alte Abläufe hören auf, wenn neu begonnen wird
  let geld, zeige, schiffe, an, neu, preis, funk, wahl, zettel, tafel, ende, weiter, frei, plus;

  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  bu.innerHTML = '<svg class="linien" viewBox="0 0 430 764"></svg><div class="lage"></div><div class="flieger"></div><div class="hudl"></div><div class="oben"></div><div class="unten"></div><div class="ueber"></div>';
  const [LIN, LAGE, FLI, HUD, OBEN, UNTEN, UEBER] = ['.linien', '.lage', '.flieger', '.hudl', '.oben', '.unten', '.ueber'].map((q) => bu.querySelector(q));

  // ---- Rechnen ----
  const menge = (w, k) => Math.floor(Math.min(1350 / WAREN[w].vol, WAREN[w].kauf[k][1], geld / WAREN[w].kauf[k][0]));
  const rechne = (z) => { const n = menge(z.w, z.k), ein = n * WAREN[z.w].kauf[z.k][0], aus = n * preis[z.w][z.v]; return { n, ein, aus, rest: aus - ein }; };
  const bestes = (w) => { let b = null; for (const k in WAREN[w].kauf) for (const v in preis[w]) if (v !== k) { const r = rechne({ w, k, v }).rest; if (!b || r > b.r) b = { k, v, r }; } return b; };
  const minuten = (s, z) => { const [a, b] = [ORTE[z.k].km, ORTE[z.v].km]; return Math.max(1, Math.round((28 + Math.hypot(a[0] - b[0], a[1] - b[1]) / 2.513 + 30) / 60)); };

  // ---- Zeichnen ----
  function zHud() { HUD.innerHTML = `<span>Familie Zhin <small>Tag 1</small></span><b>${cr(zeige)} Cr</b>`; }
  function zLeiste() {
    let l = UNTEN.querySelector('.leiste');
    if (!l) UNTEN.append(l = el('<div class="leiste"></div>'));
    l.innerHTML = FELDER.map(([n, p], i) => an.has(i) ? `<button style="${lage(i)}" class="${neu === i ? 'neu' : (tafel ? i === 2 : i === 0) ? 'an' : ''}" data-feld="${i}">${svg(p)}${n}</button>` : `<span class="aus" style="${lage(i)}">${svg(p)}</span>`).join('');
  }
  function zSchiffe() {
    for (const s of schiffe) {
      if (!s.el) { s.el = el(`<button class="schiff" aria-label="${s.n}"><img src="tuatara.webp" alt=""></button>`); s.nm = el(`<span class="sname">${s.n}</span>`); s.el.onclick = () => s.tipp?.(); FLI.append(s.el, s.nm); }
      s.el.hidden = s.nm.hidden = !!s.fort; s.el.classList.toggle('ruf', !!s.ruf);
      s.el.style.left = s.nm.style.left = s.x + 'px'; s.el.style.top = s.y + 'px'; s.nm.style.top = s.y + 28 + 'px'; s.nm.hidden = s.fort || s.fliegt || !!zettel;
      s.el.firstChild.style.transform = `rotate(${s.w + 90}deg)`;
    }
  }
  function zLage() {
    const z = zettel?.z; LAGE.innerHTML = '';
    for (const id in ORTE) {
      const o = ORTE[id]; let t = null;
      if (z?.w) {
        const W = WAREN[z.w], kauf = W.kauf[id], verk = preis[z.w][id];
        if (kauf && (!z.k || z.k === id)) t = ['k', 'kaufen für', kauf[0], z.k === id];
        else if (verk && z.k && z.k !== id) t = ['v', 'zahlt', verk, z.v === id];
      }
      if (t) {
        const x = Math.max(62, Math.min(368, o.x)), y = o.s === 'oben' ? `bottom:${764 - o.y + 17}px` : `top:${o.y + 17}px`;
        const b = el(`<button class="schild ${t[0]} ${o.s} ${t[3] ? 'gew' : (t[0] === 'v' && z.v) ? 'leise' : ''}" style="left:${x}px;${y}"><small>${o.n}</small><b>${cr(t[2])} Cr</b></button>`);
        b.setAttribute('aria-label', `${o.n}: ${t[1]} ${cr(t[2])} Credits`);
        b.onclick = () => { if (t[0] === 'k') { z.k = z.k === id && Object.keys(W0(z)).length > 1 ? null : id; if (z.v === z.k) z.v = null; } else z.v = id; zettel.neu(); };
        LAGE.append(b);
      } else LAGE.append(el(`<span class="ort" style="left:${Math.max(46, Math.min(384, o.x))}px;top:${o.y + 13}px">${o.n}</span>`));
    }
    zLinie();
  }
  const W0 = (z) => WAREN[z.w].kauf;
  function zLinie() {
    const teile = [], z = zettel?.z, s = zettel?.s;
    const weg = (a, b, k) => `<path class="${k}" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`;
    if (z?.k && s) teile.push(weg(s, ORTE[z.k], 'an'));
    if (z?.k && z?.v) teile.push(weg(ORTE[z.k], ORTE[z.v], 'hof'), weg(ORTE[z.k], ORTE[z.v], 'weg'));
    if (!z) for (const q of schiffe) if (q.fliegt) teile.push(weg(ORTE[q.jetzt.k], ORTE[q.jetzt.v], 'hof'), weg(ORTE[q.jetzt.k], ORTE[q.jetzt.v], 'weg'));
    LIN.innerHTML = `<defs><linearGradient id="farbe" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="430" y2="764"><stop stop-color="#ffb547"/><stop offset=".5" stop-color="#3fe0c5"/><stop offset="1" stop-color="#ffb547"/></linearGradient></defs>${teile.join('')}`;
  }

  // ---- Funk und Antworten ----
  const FARBE = { Vesh: '#ffc08a', Nim: '#9fd3ff' };
  let gelesen = 0;
  function rufe(wer, text, wartet) {
    funk?.remove();
    funk = el(`<button class="funk"><i style="color:${FARBE[wer]}">${wer}${wer === 'Vesh' ? ', Frachter Karrak' : ''}</i><p>${text}</p>${wartet && gelesen < 2 ? '<em>Antippen zum Weiterlesen</em>' : ''}</button>`);
    if (!wartet) funk.style.pointerEvents = 'none';
    OBEN.append(funk);
  }
  const still = () => { funk?.remove(); funk = null; };
  const sag = (wer, text) => new Promise((ok) => { rufe(wer, text, true); weiter = () => { weiter = null; gelesen++; ok(); }; });
  bu.addEventListener('click', (e) => { if (weiter && !e.target.closest('.leiste,.ende')) weiter(); });
  const frage = (liste) => new Promise((ok) => {
    wahl = el(`<div class="wahl">${liste.map((t) => `<button>${t}</button>`).join('')}</div>`);
    [...wahl.children].forEach((b, i) => (b.onclick = (e) => { e.stopPropagation(); wahl.remove(); wahl = null; ok(i); }));
    UEBER.append(wahl);
  });

  // ---- Der Zettel ----
  function schreibe(s, o = {}) {
    return new Promise((ok) => {
      const z = { w: null, k: null, v: null, oft: false, pct: 10, ...(s.z ?? {}) };
      const box = el('<section class="zettel" aria-label="Fahrzettel"></section>');
      UEBER.append(box);
      const zu = (r) => { box.remove(); zettel = null; zLage(); zSchiffe(); ok(r); };
      const neuZ = () => {
        if (z.w && !z.k) { const ks = Object.keys(WAREN[z.w].kauf); if (ks.length === 1) z.k = ks[0]; }
        const vs = z.w && z.k ? Object.keys(preis[z.w]).filter((v) => v !== z.k) : [];
        if (vs.length === 1) z.v = vs[0]; else if (z.v && !vs.includes(z.v)) z.v = null;
        const fertig = z.w && z.k && z.v, r = fertig ? rechne(z) : null;
        const wort = (k, t, leer, art = '') => `<button data-w="${k}" class="${t ? art : 'leer'} ${leer ? 'jetzt' : ''}">${t ?? { w: 'welche Ware?', k: 'von wo?', v: 'wohin?' }[k]}</button>`;
        let satz = `Fährt ${wort('w', z.w && WAREN[z.w].n, !z.w)} ${wort('k', z.k && ORTE[z.k].vom, z.w && !z.k, 'k')} ${wort('v', z.v && ORTE[z.v].zum, z.k && !z.v, 'v')}`;
        satz += o.oft ? `, <button data-w="oft" class="${o.zeigOft && !z.oft ? 'leer jetzt' : ''}">${z.oft ? 'immer wieder' : 'einmal'}</button>${z.oft ? `, ab <button data-w="pct">${z.pct} %</button> Gewinn` : ''}.` : '.';
        box.innerHTML = `<div class="zk"><span>Fahrzettel, ${s.n}</span>${o.rat ? '<button data-w="rat">Vesh fragen</button>' : ''}${o.weg ? '<button data-w="weg">Weglegen</button>' : ''}</div><p class="satz">${satz}</p>`
          + (!z.w ? `<p class="hilf">Vorn steht, was gerade am meisten einbringt.</p><div class="waren">${Object.keys(WAREN).map((w) => [w, bestes(w)]).sort((a, b) => b[1].r - a[1].r).map(([w, b]) => `<button data-ware="${w}"><span style="color:${WAREN[w].c}">${svg(WAREN[w].ic, 24)}</span>${WAREN[w].n}<b>+${cr(b.r)} Cr</b></button>`).join('')}</div>`
            : !fertig ? `<p class="hilf">${!z.k ? 'Tippe auf der Karte auf ein grünes Schild. Dort wird eingekauft.' : 'Tippe auf der Karte auf ein gelbes Schild. Dorthin geht die Ware.'}</p>`
              : `<div class="rechnung"><div><small>${cr(r.n)} Stück kosten</small>${cr(r.ein)} Cr</div><div><small>und bringen</small>${cr(r.aus)} Cr</div><div><small>Bleibt, in ${minuten(s, z)} min</small><b>+${cr(r.rest)} Cr</b></div></div>`)
          + (z.w ? `<button class="los" ${fertig ? '' : 'disabled'}>Losfliegen</button>` : '');
        box.querySelectorAll('[data-ware]').forEach((b) => (b.onclick = () => { if (z.w !== b.dataset.ware) { z.w = b.dataset.ware; z.k = z.v = null; } o.beiWare?.(z.w); neuZ(); }));
        box.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => {
          const k = b.dataset.w;
          if (k === 'w') z.w = z.k = z.v = null; else if (k === 'k') z.k = null, z.v = null; else if (k === 'v') z.v = null;
          else if (k === 'oft') z.oft = !z.oft; else if (k === 'pct') z.pct = { 5: 10, 10: 20, 20: 30, 30: 5 }[z.pct];
          else if (k === 'rat') return o.rat(); else if (k === 'weg') return zu(null);
          neuZ();
        }));
        const los = box.querySelector('.los'); if (los) los.onclick = () => { s.z = { ...z }; zu(s.z); };
        zLage();
      };
      zettel = { z, s, neu: neuZ }; zSchiffe(); neuZ();
    });
  }

  // ---- Fliegen ----
  const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function flieg(s, ziel, nr) {
    const [x0, y0] = [s.x, s.y], dx = ziel.x - x0, dy = ziel.y - y0, weg = Math.hypot(dx, dy), ms = ruhig ? 60 : 500 + weg * 9;
    if (weg > 4) s.w = Math.atan2(dy, dx) * 180 / Math.PI;
    const t0 = performance.now();
    return new Promise((ok) => {
      const schritt = (t) => {
        if (nr !== lauf) return;
        const f = Math.min(1, (t - t0) / ms), e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
        s.x = x0 + dx * e; s.y = y0 + dy * e; zSchiffe();
        if (f < 1) requestAnimationFrame(schritt); else ok();
      };
      requestAnimationFrame(schritt);
    });
  }
  function buche(d, o) {
    geld += d; const von = zeige, t0 = performance.now(), nr = lauf;
    const p = el(`<span class="plus" style="left:${Math.max(70, Math.min(360, o.x))}px;top:${o.y - 40}px;color:${d > 0 ? '#7df0a0' : '#ff9f97'}">${d > 0 ? '+' : '−'}${cr(Math.abs(d))} Cr</span>`);
    LAGE.parentNode.append(p); setTimeout(() => p.remove(), 1800);
    const z = (t) => { if (nr !== lauf) return; const f = Math.min(1, (t - t0) / 700); zeige = von + (geld - von) * f; zHud(); if (f < 1) requestAnimationFrame(z); };
    requestAnimationFrame(z);
  }
  async function fahre(s, nr) {
    const z = s.jetzt = s.z; s.fliegt = true; zSchiffe(); zLinie();
    await flieg(s, ORTE[z.k], nr); if (nr !== lauf) return 0;
    const r = rechne(z); buche(-r.ein, ORTE[z.k]); await warte(ruhig ? 50 : 700);
    await flieg(s, ORTE[z.v], nr); if (nr !== lauf) return 0;
    const aus = r.n * preis[z.w][z.v]; buche(aus, ORTE[z.v]);
    preis[z.w][z.v] = Math.max(WAREN[z.w].verk[z.v] * 0.9, preis[z.w][z.v] * 0.967); // volleres Lager, etwas weniger Geld
    await warte(ruhig ? 50 : 800); s.fliegt = false; zSchiffe(); zLinie(); return aus - r.ein;
  }
  /** Fährt, was auf dem Zettel steht: einmal oder immer wieder; ein geänderter Zettel gilt ab der nächsten Fahrt */
  async function fahrplan(s, nr) {
    if (s.faehrt) return;
    s.faehrt = true;
    for (;;) {
      const z = s.z;
      if (rechne(z).n < 1) await warte(1500); else await fahre(s, nr);
      if (nr !== lauf) return;
      if (s.z === z && !z.oft) break;
    }
    s.faehrt = false;
  }

  // ---- Flotte ----
  const satzVon = (z) => `Fährt ${WAREN[z.w].n} ${ORTE[z.k].vom} ${ORTE[z.v].zum}, ${z.oft ? 'immer wieder' : 'einmal'}.`;
  function flotte(beiTipp) {
    tafel?.remove();
    const wartet = schiffe.filter((s) => !s.fort && !s.z), unter = schiffe.filter((s) => !s.fort && s.z);
    const zeile = (s) => `<div class="zeile"><img src="tuatara.webp" alt=""><p><strong>${s.n}</strong>${s.z ? satzVon(s.z) : 'Hat noch keinen Fahrzettel.'}</p><button data-s="${schiffe.indexOf(s)}">${s.z ? 'Zettel ändern' : 'Fahrzettel ausfüllen'}</button></div>`;
    tafel = el(`<div class="tafel"><h4>Flotte</h4>${wartet.length ? `<h5>Wartet auf dich</h5>${wartet.map(zeile).join('')}` : ''}${unter.length ? `<h5>Unterwegs</h5>${unter.map(zeile).join('')}` : ''}</div>`);
    tafel.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { zuTafel(); beiTipp(schiffe[b.dataset.s]); }));
    OBEN.append(tafel); zLeiste();
  }
  const zuTafel = () => { tafel?.remove(); tafel = null; zLeiste(); };
  UNTEN.addEventListener('click', (e) => { const f = e.target.closest('[data-feld]')?.dataset.feld; if (f === '2' && frei) { if (tafel) zuTafel(); else { still(); flotte(frei); } } else if (f === '0') zuTafel(); });

  // ---- Ablauf ----
  const SPRUCH = {
    en: 'Genau, die nehmen wir. Und jetzt schau mal auf die Karte, da siehst du, wer wie viel dafür zahlt.',
    hu: 'Hüllenteile gehen auch, die braucht Sae in der Werft eigentlich immer. Es bleibt nur etwas weniger für dich übrig.',
    cl: 'Kannst du machen. Aber die sind so teuer, dass du von deinem Geld gerade mal zwölf Stück bekommst. Der Rest vom Laderaum bleibt dann leer.',
    sc: 'Die stellt das Siliziumwerk selber her. Das geht auch, es lohnt sich bloß nicht so.',
  };
  async function start() {
    const nr = ++lauf, noch = () => nr === lauf;
    geld = zeige = 30000; an = new Set([0]); neu = -1; zettel = tafel = funk = wahl = weiter = frei = null; gelesen = 0;
    OBEN.innerHTML = UEBER.innerHTML = FLI.innerHTML = UNTEN.innerHTML = '';
    preis = Object.fromEntries(Object.entries(WAREN).map(([w, d]) => [w, { ...d.verk }]));
    schiffe = [{ n: 'Tuatara KRT-359', x: 150, y: 372, w: 0 }, { n: 'Tuatara FRF-322', x: 108, y: 388, w: 0, fort: true }];
    zHud(); zLeiste(); zSchiffe(); zLage();
    const [a, b] = schiffe;
    await sag('Nim', 'Vesh, die Tuatara steht ja immer noch da.'); if (!noch()) return;
    rufe('Vesh', 'Ja, das sehe ich auch. Guten Morgen erst mal! Hast du heute schon was gegessen?');
    const i = await frage(['Ja, gerade eben.', 'Nein, ich wollte erst mal fliegen.']); if (!noch()) return;
    await sag('Vesh', i ? 'Dann aber nachher. Ich stelle dir was zurück.' : 'Schön. Dann können wir ja los.');
    await sag('Vesh', 'Also, das Siliziumwerk hat mich heute früh schon zweimal angefunkt. Denen gehen die Energiezellen aus, und beim Handelsposten stapeln die sich bis unter die Decke.');
    await sag('Nim', 'Und warum holen die sich die dann nicht selber?');
    await sag('Vesh', 'Womit denn? Ihr Frachter steht seit dem Angriff bei Sae in der Werft. Deswegen zahlen sie ja auch fast das Doppelte von dem, was die Zellen beim Handelsposten kosten.');
    if (!noch()) return;
    rufe('Vesh', 'Tipp mal dein Schiff an, dann schreiben wir den Fahrzettel zusammen.');
    a.ruf = true; zSchiffe(); await new Promise((ok) => (a.tipp = ok)); if (!noch()) return;
    a.tipp = null; a.ruf = false; rufe('Vesh', 'Als Erstes schreibst du auf, was du fahren willst. Ich würde die Energiezellen nehmen.');
    await schreibe(a, { beiWare: (w) => rufe('Vesh', SPRUCH[w]) }); if (!noch()) return;
    still(); let g = await fahre(a, nr); if (!noch()) return;
    await sag('Vesh', `So, das war’s schon. ${cr(g)} Credits bleiben für dich übrig.`);
    await sag('Nim', 'Fliegen wir gleich noch mal?');
    await sag('Vesh', 'Können wir. Es wird nur jedes Mal ein bisschen weniger, weil die jetzt ja wieder was im Lager haben.'); if (!noch()) return;
    do {
      rufe('Vesh', 'Weißt du was, schreib einfach <b>immer wieder</b> auf den Zettel. Dann fliegt die Tuatara allein, und du hast die Hände frei.');
      await schreibe(a, { oft: true, zeigOft: true }); if (!noch()) return;
      still(); if (!a.z.oft) { await fahre(a, nr); if (!noch()) return; }
    } while (!a.z.oft);
    fahrplan(a, nr); await warte(ruhig ? 200 : 2600); if (!noch()) return;
    b.fort = false; zSchiffe(); an.add(2); neu = 2; zLeiste();
    rufe('Vesh', 'Unten in deiner Leiste geht gerade die Flotte an. Da findest du alle deine Schiffe. Sae hat nämlich gestern die zweite Tuatara fertig bekommen.');
    const s2 = await new Promise((ok) => (frei = ok)); if (!noch()) return;
    neu = -1; frei = null; still(); zLeiste();
    await schreibe(s2, { oft: true, rat: () => rufe('Vesh', 'Schau dir mal die Hüllenteile an. Die Metallhütte gibt sie billiger ab als der Handelsposten, und die Werft zahlt gut.') }); if (!noch()) return;
    still(); fahrplan(s2, nr);
    await warte(ruhig ? 200 : 2200); if (!noch()) return;
    await sag('Vesh', 'Siehst du, das ging jetzt ganz ohne mich.');
    still();
    frei = async (s) => { if (await schreibe(s, { oft: true, weg: true }) && noch()) fahrplan(s, nr); };
    for (const s of schiffe) s.tipp = () => { if (!zettel && !tafel) frei(s); };
    ende = el('<div class="ende"><h4>Das war das Probestück</h4><p>Einmal hat Vesh es dir gezeigt, einmal habt ihr es zusammen gemacht, und beim zweiten Schiff warst du allein. So soll jede neue Sache im Spiel dazukommen.</p><button>Weiter ausprobieren</button><button>Noch mal von vorn</button></div>');
    const [w, v] = ende.querySelectorAll('button'); w.onclick = () => ende.remove(); v.onclick = () => { ende.remove(); start(); };
    UEBER.append(ende);
  }
  start();
}
