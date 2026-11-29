export const it = {
  htmlLang: 'it',
  numberLocale: 'it-IT',
  languageName: 'Italiano',
  switchTo: { label: 'English', title: 'Switch to English' },
  theme: { toDark: 'Passa al tema scuro', toLight: 'Passa al tema chiaro' },
  meta: {
    title: '{site}: confronto tassi e rendimenti netti dei conti deposito',
    description:
      'Confronta i conti deposito e i conti correnti remunerati italiani: rendimento netto per il tuo importo, durata, svincolo e bollo.',
  },
  header: {
    intro:
      'Confronta i tassi dei conti deposito italiani e vedi quanto rendono davvero, al netto di tasse e bollo, sul tuo importo.',
    updated: 'Dati aggiornati al {date}.',
  },
  footer: {
    source:
      'Fonte dei dati: foglio Excel della community di {forum}, curato su base volontaria da {curator}. Sito indipendente e non affiliato.',
    disclaimer:
      'Le informazioni sono indicative e non costituiscono consulenza finanziaria: verifica sempre i dati sul foglio informativo della banca. Rendimenti calcolati con imposta sostitutiva al {tax}% e bollo allo {stamp}%.',
  },
  table: {
    filters: {
      amount: 'Importo',
      editAmount: 'Modifica l’importo',
      type: 'Tipo',
      duration: 'Durata',
      durationAny: 'Qualsiasi durata',
      from: 'da',
      to: 'a',
      advanced: 'Filtri avanzati',
      searchBank: 'Cerca banca',
      searchPlaceholder: 'es. Illimity',
      earlyExitOnly: 'Solo svincolabili',
      showExpired: 'Mostra promo scadute',
    },
    types: { fixed: 'Vincolato', free: 'Libero', semi_free: 'Semi libero' },
    duration: { free: 'Libero', months: '{n} mesi' },
    resultsOne: '{n} offerta trovata',
    resultsOther: '{n} offerte trovate',
    columns: {
      bank: 'Banca / conto',
      type: 'Tipo',
      duration: 'Durata',
      grossRate: 'Tasso lordo',
      netAnnual: 'Netto annuo',
      netMaturity: 'Netto a scadenza',
      stamp: 'Bollo',
      details: 'Calcolo',
    },
    stamp: { none: 'No', perYear: '{amount}/anno', title: 'Imposta di bollo a carico del cliente: riduce il rendimento netto' },
    staleData: 'I dati hanno {n} giorni: tassi e promo potrebbero essere cambiati. Verifica sempre sul sito della banca.',
    showCalc: 'Mostra il calcolo',
    hideCalc: 'Nascondi il calcolo',
    calc: {
      annualTitle: 'Su un anno',
      maturityTitle: 'A scadenza ({days} giorni)',
      base: 'Importo su cui si applica il tasso',
      baseCapped: 'Importo su cui si applica il tasso (limitato al massimale)',
      gross: 'Interessi lordi ({rate}%)',
      tax: 'Imposta sostitutiva ({tax}%)',
      stampPct: 'Bollo ({pct}% dell’importo)',
      stampFixed: 'Bollo (importo fisso)',
      stampBelowMin: 'Bollo (non dovuto fino a {amount})',
      stampTimes: '{times} × {unit}',
      noStamp: 'Bollo (a carico della banca)',
      stampNote: 'Il numero di addebiti ({times}) non è intero perché il bollo è calcolato in proporzione alla durata del deposito.',
      stampTiming: 'Il bollo reale dipende dalla banca e da quando chiude l’estratto conto (spesso il 31 dicembre): il valore mostrato è una stima e può differire, soprattutto per depositi brevi aperti vicino a fine anno.',
      net: 'Netto',
    },
    earlyExit: 'svincolabile',
    detail: {
      noNotes: 'Nessuna nota.',
      interestArrears: 'Interessi posticipati',
      interestAdvance: 'Interessi anticipati',
      cap: 'massimale {amount}',
      promoUntil: 'promo fino al {date}',
      infoSheet: 'foglio informativo del {date}',
    },
  },
};

export type Dictionary = typeof it;
