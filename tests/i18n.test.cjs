const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/i18n.js');
const tr=globalThis.SangerI18n.translate;
test('static UI and help are translated without mutating Italian',()=>{
  assert.equal(tr('Analisi di sequenze Sanger','it'),'Analisi di sequenze Sanger');
  assert.equal(tr('Analisi di sequenze Sanger','en'),'Sanger sequencing analysis');
  assert.equal(tr('Che cos\u0027è il Phred score?','en'),'What is a Phred score?');
  assert.equal(tr('Mott · p = 0,001 (più restrittivo)','en'),'Mott · p = 0.001 (more stringent)');
});
test('dynamic coordinates and counts remain intact',()=>{
  assert.equal(tr('Prima base FASTA → rCRS 15.990. Basi FASTA 580 e 581 → rCRS 16.569 e 1.','en'),'First FASTA base → rCRS 15,990. FASTA bases 580 and 581 → rCRS 16,569 and 1.');
  assert.equal(tr('857 basi conservate · 43 escluse a sinistra, 190 a destra · Mott','en'),'857 bases retained · 43 excluded on the left, 190 on the right · Mott');
  assert.equal(tr('52 basi mantenute hanno qualità inferiore a Q20. Il trimming Mott può mantenere basi interne di bassa qualità.','en'),'52 retained bases have quality below Q20. Mott trimming may retain internal low-quality bases.');
});
test('scientific symbols and untranslated inputs are preserved',()=>{
  for(const s of ['C16069T','A','−','NC_012920.1','Example7.ab1','Q20','857','*','?'])assert.equal(tr(s,'en'),s);
});

test('license and AB1 parser attribution are localized',()=>{
  const intro='SangerLab è un software open source distribuito con licenza MIT. Il parser AB1 è adattato da';
  assert.equal(tr(intro,'it'),intro);
  assert.equal(tr(intro,'en'),'SangerLab is open-source software released under the MIT license. The AB1 parser is adapted from');
  const details='. Gli algoritmi di trimming, allineamento e analisi delle varianti mitocondriali sono implementati separatamente in SangerLab. Tutte le analisi vengono eseguite localmente nel browser, senza installazioni, account o trasferimento dei dati a server esterni. Esporta i risultati prima di chiudere o ricaricare la pagina.';
  assert.match(tr(details,'en'),/Trimming, alignment and mitochondrial variant analysis algorithms are implemented separately in SangerLab/);
});

test('workspace and coordinate-navigation messages are localized',()=>{
  assert.equal(tr('Lettura attiva','en'),'Active read');
  assert.equal(tr('Posizione non coperta dalla lettura allineata.','en'),'Position not covered by the aligned read.');
  assert.equal(tr('Posizione rCRS: 16069','en'),'rCRS position: 16069');
  assert.equal(tr('Confronto letture dello stesso campione','en'),'Compare reads from the same sample');
  assert.equal(tr('Non coperta','en'),'Not covered');
});

test('failed checks and comparative selection labels are translated',()=>{
  assert.equal(tr('Lunghezza dopo trimming','en'),'Length after trimming');
  assert.equal(tr('Allineamento non accettato: controlli falliti','en'),'Alignment not accepted: failed checks');
  assert.equal(tr('Fallito','en'),'Failed');
  assert.equal(tr('2 di 3 letture idonee selezionate · 4 caricate','en'),'2 of 3 eligible reads selected · 4 loaded');
  assert.equal(tr('Lettura visualizzata','en'),'Displayed read');
});

test('provisional alignment warnings are translated',()=>{
  assert.match(tr('Allineamento non accettato — visualizzazione provvisoria. Coordinate e differenze sono ipotesi da verificare sui picchi, non varianti confermate.','en'),/provisional display.*not confirmed variants/);
  assert.equal(tr('Coordinate e confronto con la reference provvisori.','en'),'Provisional coordinates and reference comparison.');
});
test('provisional comparison warning is bilingual',()=>{
 assert.equal(tr('Confronto provvisorio','en'),'Provisional comparison');
 assert.match(tr('Confronto provvisorio: una o più letture non hanno superato le soglie di controllo. Le coordinate e le differenze di queste letture possono essere errate; non sono varianti confermate.','en'),/failed the acceptance checks.*not confirmed variants/);
});

test('read removal confirmation and empty state are bilingual',()=>{
  assert.equal(tr('Rimuovi lettura','en'),'Remove read');
  assert.match(tr('Rimuovere questa lettura dalla sessione? Il suo trimming e allineamento andranno persi. Il file AB1 originale non verrà modificato.','en'),/original AB1 file will not be modified/);
  assert.equal(tr('Lettura rimossa. Nessun cromatogramma caricato. Puoi aprire altri file AB1.','en'),'Read removed. No chromatograms loaded. You can open more AB1 files.');
});

test('manual editing interface and counts are bilingual',()=>{
  assert.equal(tr('Scarica FASTA revisionato','en'),'Download reviewed FASTA');
  assert.equal(tr('1 modifica · 857 bp','en'),'1 edit · 857 bp');
  assert.equal(tr('2 modifiche · 857 bp · 1 fuori trimming','en'),'2 edits · 857 bp · 1 outside trim');
});

test('compressed FASTA export labels and browser fallback are bilingual',()=>{
  assert.equal(tr('FASTA originale (.fasta.gz)','en'),'Original FASTA (.fasta.gz)');
  assert.equal(tr('Scarica FASTA revisionato (.fasta.gz)','en'),'Download reviewed FASTA (.fasta.gz)');
  assert.equal(tr('FASTA revisionato (.fasta.gz)','en'),'Reviewed FASTA (.fasta.gz)');
  assert.match(tr('Compressione gzip non supportata da questo browser. Aggiorna il browser o esporta il FASTA non compresso.','en'),/not supported/);
});

test("iPad export guidance is bilingual",()=>{
  assert.equal(tr('Nota per gli utenti iPad e iPhone: a causa delle possibili limitazioni del selettore dei file di iOS/iPadOS, HaploGrep potrebbe non consentire il caricamento dei file .fasta. Utilizza il formato .fasta.gz e caricalo direttamente, senza decomprimerlo. Il contenuto della sequenza rimane invariato.',"it"),'Nota per gli utenti iPad e iPhone: a causa delle possibili limitazioni del selettore dei file di iOS/iPadOS, HaploGrep potrebbe non consentire il caricamento dei file .fasta. Utilizza il formato .fasta.gz e caricalo direttamente, senza decomprimerlo. Il contenuto della sequenza rimane invariato.');
  assert.equal(tr('Nota per gli utenti iPad e iPhone: a causa delle possibili limitazioni del selettore dei file di iOS/iPadOS, HaploGrep potrebbe non consentire il caricamento dei file .fasta. Utilizza il formato .fasta.gz e caricalo direttamente, senza decomprimerlo. Il contenuto della sequenza rimane invariato.',"en"),'Note for iPad and iPhone users: due to possible iOS/iPadOS file picker limitations, HaploGrep may not allow the selection of .fasta files. Use the .fasta.gz format and upload it directly without decompressing it. The sequence content remains unchanged.');
});
