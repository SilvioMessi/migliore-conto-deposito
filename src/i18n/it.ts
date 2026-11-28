export const it = {
  htmlLang: 'it',
  numberLocale: 'it-IT',
  languageName: 'Italiano',
  switchTo: { label: 'English', title: 'Switch to English' },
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
      amount: 'Importo (€)',
      type: 'Tipo',
      duration: 'Durata',
      searchBank: 'Cerca banca',
      searchPlaceholder: 'es. Illimity',
      earlyExitOnly: 'Solo svincolabili',
      showExpired: 'Mostra promo scadute',
      all: 'Tutti',
      allDurations: 'Tutte',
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
    },
    earlyExit: 'svincolabile',
    detail: {
      noNotes: 'Nessuna nota.',
      interestArrears: 'Interessi posticipati',
      interestAdvance: 'Interessi anticipati',
      stampClient: 'bollo a carico cliente',
      stampBank: 'bollo a carico banca',
      cap: 'massimale {amount}',
      promoUntil: 'promo fino al {date}',
      infoSheet: 'foglio informativo del {date}',
    },
  },
};

export type Dictionary = typeof it;
