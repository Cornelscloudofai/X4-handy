// Übrige Teile der Seite: Sätze, Aufgabenfolge, Dialoge, Zuordnung und das Standbild der Handelskarte
{
  const setze = (id, h) => (document.getElementById(id).innerHTML = h);
  const k = (t) => `<u class="k">${t}</u>`, v = (t) => `<u class="v">${t}</u>`, w = (t) => `<u>${t}</u>`;

  setze('saetze', [
    ['Einmal kaufen und verkaufen', `Fährt ${w('Energiezellen')} ${k('vom Handelsposten')} ${v('zum Siliziumwerk')}, ${w('einmal')}.`],
    ['Handelsroute mit Mindestgewinn', `Fährt ${w('Energiezellen')} ${k('vom Handelsposten')} ${v('zum Siliziumwerk')}, ${w('immer wieder')}, ab ${w('10 %')} Gewinn.`],
    ['Route mit mehreren Abnehmern', `Fährt ${w('Energiezellen')} ${k('vom Handelsposten')} ${v('zum Siliziumwerk')} oder ${v('zur Metallhütte')}, je nachdem, wer mehr zahlt.`],
    ['Lieferauftrag: Ware, Menge und Ziel stehen schon da', `Bringt <b>83 Hüllenteile</b> <b>zur Zhin-Werft</b> für <b>32.000 Cr</b>, innerhalb von zwei Stunden. Kauft ein ${k('bei der Metallhütte')}.`],
    ['Einkauf für die eigene Station', `Holt ${w('Hüllenteile')} ${k('von der Metallhütte')} ${v('für Station Alpha')}, ${w('bis das Lager voll ist')}.`],
    ['Laderaum verkaufen', `Bringt die 1.350 Energiezellen, die schon an Bord sind, ${v('zur Werft')}.`],
    ['Schiff allein handeln lassen (Sektorhandel, Stationshandel)', `Sucht sich selbst Geschäfte ${w('im Sektor Zhin')} mit ${w('Energiezellen')}.`],
    ['Miner', `Holt ${w('Erz')} ${k('vom Erzfeld')} und bringt es ${v('zur Metallhütte')}, ${w('immer wieder')}.`],
    ['Warteschlange', `Danach: Fährt ${w('Hüllenteile')} ${k('von der Metallhütte')} ${v('zur Werft')}, ${w('einmal')}.`],
  ].map(([n, s]) => `<article><small>${n}</small><p class="satz">${s}</p></article>`).join('')
    + '<article><small>Kauf- und Verkaufsorder: Hier fährt gar kein eigenes Schiff</small><p class="satz">Andere bringen <u>Hüllenteile</u> <u class="v">zu Station Alpha</u>. Ich zahle bis zu <u class="k">250 Cr</u> je Stück.</p></article>');

  // Reihenfolge, in der die Felder angehen (Nummer in FELDER)
  const an = new Set([0]);
  setze('weg', [
    ['Zellen fürs Siliziumwerk', 'Vesh schreibt mit dir den ersten Fahrzettel. Du kaufst billig ein, verkaufst teurer und siehst, was übrig bleibt. Bis zum ersten Start steht die Zeit still.', null],
    ['Gleich noch mal', 'Du ergänzt den Zettel um „immer wieder“. Von da an fliegt das Schiff allein, und zum ersten Mal weißt du genau, woher dein Geld kommt.', 2],
    ['Nims Frage', 'Nim will wissen, was das Teuerste ist, das man fahren kann. Du suchst auf der Handelskarte eine Fracht für dein zweites Schiff und merkst dabei, dass teuer nicht dasselbe ist wie viel Gewinn.', 5],
    ['Jemand wartet', 'Dein erster Lieferauftrag. Ziel, Menge und Lohn stehen fest, du suchst die günstigste Stelle zum Einkaufen. Die Frist ist lang genug, um in Ruhe zu schauen.', 4],
    ['Zwei Tage ohne Vesh', 'Vesh muss mit der Karrak nach Tharka. Du sollst 100.000 Cr verdienen, und wie, das ist deine Sache. Es kommen keine Hinweise. Wer nicht weiterweiß, kann Vesh anfunken.', null],
    ['Das dritte Schiff', 'Jetzt entscheidest du: ein Miner, der selbst Rohstoffe holt, oder noch ein Transporter. Für Miner gibt es denselben Zettel, nur dass die Ware vom Feld kommt.', null],
    ['Die erste eigene Halle', 'Sae zeigt dir, wie man selbst etwas herstellt. Die Station sagt in einem Satz, was ihr fehlt, und ein Tipp auf „Holen“ öffnet den fast fertigen Fahrzettel.', 1],
  ].map(([t, x, f]) => {
    if (f != null) an.add(f);
    const leiste = FELDER.map(([, p], i) => `<span style="${lage(i)}" class="${!an.has(i) ? 'aus' : i === f ? 'neu' : ''}">${svg(p, 18)}</span>`).join('');
    return `<li><div><h4>${t}</h4><p>${x}</p></div><div><div class="kl" aria-hidden="true">${leiste}</div><div class="dazu">${f != null ? `Neu: ${FELDER[f][0]}` : t.startsWith('Zellen') ? 'Am Anfang: nur der Sektor' : 'Kein neues Menü'}</div></div></li>`;
  }).join(''));

  const F = { Vesh: '#ffc08a', Nim: '#9fd3ff', Sae: '#ff9a72' };
  setze('szenen', [
    ['Aufgabe 3, am Handelsposten', [
      ['Nim', 'Was ist eigentlich das Teuerste, was du je gefahren hast?'],
      ['Vesh', 'Claytronik. Zweitausenddreihundert Credits das Stück, und so eine Kiste ist kaum größer als du.'],
      ['Nim', 'Dann nehmen wir doch die!'],
      ['Vesh', 'Schau erst mal nach, wie viel Geld da ist. Davon kriegen wir vielleicht zwanzig Stück, und der Rest vom Laderaum fliegt leer mit.'],
      ['Nim', 'Und wenn wir ganz viel Geld haben?'],
      ['Vesh', 'Dann reden wir noch mal drüber.'],
    ]],
    ['Aufgabe 5, morgens am Dock', [
      ['Vesh', 'Du, ich muss mit der Karrak rüber nach Tharka und bin erst übermorgen wieder da. Kommst du so lange ohne mich klar?'],
      [null, 'Und wenn etwas schiefgeht?'],
      ['Vesh', 'Dann funkst du mich an, dafür habe ich das Ding ja. Aber schau erst mal selber. Du weißt inzwischen, wie es geht.'],
      ['Nim', 'Darf ich mit?'],
      ['Vesh', 'Du hast morgen Schule.'],
      ['Nim', 'Die ist doch noch kaputt.'],
      ['Vesh', 'Netter Versuch. Die ist seit Montag wieder auf.'],
    ]],
    ['Aufgabe 7, in der Werft', [
      ['Sae', 'Sag mal, du fährst jetzt seit über einer Woche fremde Sachen durch die Gegend. Willst du nicht langsam mal selber was herstellen?'],
      [null, 'Was fehlt dir denn am meisten?'],
      ['Sae', 'Metall. Mir fehlt eigentlich alles, aber ohne Metall brauche ich mit dem Rest gar nicht erst anzufangen.'],
      ['Sae', 'Ich gebe dir einen Bauplatz direkt neben der Hütte. Das Material musst du aber selber besorgen, meins ist verplant.'],
    ]],
  ].map(([t, z]) => `<div><h4>${t}</h4>${z.map(([wer, s]) => wer ? `<p><b style="color:${F[wer]}">${wer}</b>${s}</p>` : `<p class="du"><b>Du</b>${s}</p>`).join('')}</div>`).join(''));

  setze('felder', [
    ['Sektor', 'Die Karte. Tippst du etwas an, siehst du höchstens drei Dinge, die du dort tun kannst.', 'Alle Angaben zu Station, Feld oder Tor, Wirtschaft, Sicherheit, Erkundung'],
    ['Handel', 'Die Handelskarte mit den Waren, die dir gerade am meisten bringen.', 'Liste aller Waren, Suche, Preiskurven, Rezepte, Sonderangebote, alle Sektoren'],
    ['Aufträge', 'Dein aktuelles Kapitel und die Lieferaufträge als halb ausgefüllte Fahrzettel.', 'Szenen, Ruf, Schiffsbestellungen, Baupläne'],
    ['Flotte', 'Zuerst Schiffe, die auf dich warten, dann die anderen, jedes mit seinem Satz.', 'Pilot, Fahrten, Laderaum, Heimatstation, Warteschlange, Verkaufen'],
    ['Stationen', 'Was fehlt der Station, und wovon hat sie zu viel? Daneben stehen „Holen“ und „Verkaufen“.', 'Module, Lager, Reserven, Kauf- und Verkaufsorder, Lieferreihenfolge, Verlauf'],
    ['Planer', 'Bleibt, wie er ist. Er geht nur später an.', 'Produktionsketten, Entwürfe, Fließbild'],
    ['Menü oben', 'Bleibt, wie es ist.', 'Einsatzzentrale mit allen Kämpfen, Unternehmen, Hilfe, Einstellungen, Spielstände'],
  ].map((z) => `<tr>${z.map((s) => `<td>${s}</td>`).join('')}</tr>`).join(''));

  // Standbild der Handelskarte: gleiche Bühne, um 140 Bildpunkte nach oben geschoben
  const mini = document.getElementById('mini'), O = ORTE, hoch = 140;
  const schild = (id, art, preis, extra = '', kl = '') => { const o = O[id], x = Math.max(66, Math.min(364, o.x)); return `<span class="schild ${art} ${o.s} ${kl}" style="left:${x}px;${o.s === 'oben' ? `bottom:${420 - (o.y - hoch) + 17}px` : `top:${o.y - hoch + 17}px`}"><small>${o.n}</small><b>${preis} Cr</b>${extra ? `<small>${extra}</small>` : ''}</span>`; };
  mini.innerHTML = `<div class="buehne"><svg class="linien" viewBox="0 0 430 420"><path class="hof" d="M${O.me.x} ${O.me.y - hoch}L${O.we.x} ${O.we.y - hoch}"/><path class="weg" style="stroke:#ffb547" d="M${O.me.x} ${O.me.y - hoch}L${O.we.x} ${O.we.y - hoch}"/></svg>${schild('me', 'k', '241', 'Angebot', 'gew')}${schild('hp', 'k', '272', 'vor 8 min', 'alt')}${schild('we', 'v', '292', '', 'gew')}<span class="ort" style="left:75px;top:58px">Siliziumwerk</span><span class="ort" style="left:75px;top:362px">Grenzposten</span></div>`;
  const passt = new ResizeObserver(() => { const s = mini.clientWidth / 430; mini.firstChild.style.transform = `scale(${s})`; mini.style.height = `${420 * s}px`; });
  passt.observe(mini);
}
