# Verifica della versione pilota 0.1.0

Data: 26 novembre 2026. Questi risultati descrivono i controlli eseguiti su questa
versione; non costituiscono una validazione generale per qualsiasi strumento ABI,
qualsiasi campione o qualsiasi tablet.

## Motore e parser

- 31 test JavaScript superati: 16 per il parser ABIF e 15 per il motore.
- Il parser è stato confrontato con Biopython su un cromatogramma reale: basi,
  Phred, posizioni dei picchi e ogni valore delle quattro tracce coincidono.
- 49 casi di allineamento confrontati con `Bio.Align.PairwiseAligner`:
  punteggi affini, traceback, orientamento, coordinate, qualità e alleli.
- 132 casi di trimming confrontati con un algoritmo indipendente che enumera
  tutti gli intervalli possibili delle sequenze sintetiche.
- Verificati entrambi i punti di giunzione: origine del FASTA ruotato e origine
  della numerazione canonica rCRS. Le due giunzioni sono concetti distinti.
- Verificati l'invarianza delle coordinate SNP dopo reverse complement e cambio
  della rotazione, gli indel nelle ripetizioni e l'assenza di Phred inventati per
  delezioni o tag PCON assenti.

Ambiente dei controlli: Node.js 24.22.3, Python 3.12, Biopython 1.88.
I test riproducibili e le istruzioni sono in `tests/` e `README.md`.
La versione standalone del programma non richiede queste dipendenze.

## Interfaccia: cosa è stato e cosa non è stato provato

Sono stati eseguiti 15 controlli di flusso in un DOM simulato (JSDOM), con
dimensioni di canvas di 1.100 e 330 pixel. I controlli comprendono caricamento
del file, trimming, chiamata del motore mediante un adattatore Worker per Node,
rimando da tabella a picco, numerazione all'origine, tab dell'allineamento,
cinque esportazioni, invalidazione dei risultati dopo modifiche e rifiuto di
reference incompatibili. Tutti sono stati superati. Il disegno della traccia è
stato anche ispezionato come raster prodotto dal medesimo codice Canvas.

**Questa simulazione non è un test in un browser reale.** Non verifica il layout
CSS, l'applicazione della Content Security Policy, l'avvio di un Worker nativo,
i selettori file o i download dei browser mobili, né il touch. L'accesso a un
browser per il collaudo grafico non era disponibile in questo ambiente.

## Collaudo da completare prima dell'aula

1. Aprire `index.html` in Chrome o Firefox desktop e caricare un file reale.
2. Pubblicare il programma su HTTPS e aprirlo sul tablet Android del corso.
3. Verificare importazione dal gestore file, lettura dei Phred, selezione delle
   basi con il dito, frecce di navigazione e slider.
4. Confrontare coordinate e differenze con il risultato indipendente atteso.
5. Scaricare FASTA, TSV e JSON e riaprirli dal gestore file del tablet.
6. Ripetere su almeno un secondo dispositivo e, se previsto, Safari su iPad.

Usare letture forward/reverse e almeno un campione con estremità scadenti,
un'indel in una ripetizione e una sequenza non omologa. Questa versione elabora
singole letture: l'assemblaggio bidirezionale è una funzionalità futura.

I dati individuali e i relativi report non fanno parte di questo repository.

## Aggiornamento cumulativo 0.1.1

La versione pubblica 0.1.1 integra tutte le revisioni locali dell'interfaccia
(Neo-Brutalism, confronto reference/campione e aiuto Mott/Phred). Il motore di
analisi e il parser non cambiano, salvo il numero di versione del report.

- 31/31 test Node.js superati nuovamente (Node.js 22.16.0).
- Chrome/Chromium headless: documento caricato direttamente nel browser tramite
  Playwright; entrambi i dialoghi si aprono e si chiudono, il file reale
  Example7.ab1 conserva 857 basi con p=0,01, orientamento forward, coordinate
  16055–341 e 11 differenze candidate.
- Secondo test browser con un AB1 sintetico costruito come reverse complement
  del file reale, incluse qualità, coordinate dei picchi e canali invertiti e
  complementati. Stessi risultati canonici; verificate etichette reference e
  campione, coordinate AB1 decrescenti, selezione via click del picco C16069T,
  navigazione e invalidazione dell'allineamento cambiando il cutoff a 0,05
  (903 basi conservate). Nessuna eccezione JavaScript nel test reverse.
- Ispezionato il raster del canvas reverse prodotto dal browser.

Limiti: il browser dell'ambiente blocca la navigazione diretta a URL file://;
le prove sono state effettuate inserendo il documento HTML in Chromium, non
visitando il sito GitHub Pages. La compatibilità su tablet Android/iPad fisici
resta da verificare. Il cromatogramma reale e la sua derivazione sintetica non
sono distribuiti nell'aggiornamento.

## v0.1.2: visibilita della reference nel cromatogramma

31/31 test Node superati. Chromium headless: HTML caricato come contenuto
(in questo ambiente la navigazione diretta file:// e bloccata), AB1 reale
Example7.ab1, trimming 857 basi, coordinate 16055-341, 11 differenze.
Controllate le istruzioni di disegno Canvas dopo allineamento e il pulsante
Vedi picco: la C della reference e la T della lettura condividono la stessa
ascissa nella variante C16069T. Screenshot verificato visivamente.
Non testato su dispositivo Android fisico o sul sito GitHub Pages aggiornato.

## v0.1.3 — Contrasto, tema scuro e loghi

- 31 test Node del parser e del core superati; del core cambia esclusivamente VERSION.
- Test Chromium headless con HTML caricato in una pagina di prova: Example7.ab1, 857 basi conservate, 11 differenze candidate; oggetto analysis identico prima e dopo il cambio di tema. Apertura popup di trimming e selezione del logo verificate.
- Viewport mobile 390 x 844 e input touch simulato: tema e selezione logo funzionanti, nessun overflow orizzontale del documento prima dell'analisi.
- Screenshot desktop Light/Dark e cromatogramma scuro ispezionati. La navigazione file:// e verso un dominio di prova e' bloccata dalle politiche del browser dell'ambiente; persistenza dopo ricaricamento, sito GitHub Pages e dispositivi Android/iPad fisici non verificati. La mancata disponibilita' di localStorage non impedisce l'uso dell'applicazione.

### v0.1.3 — grafica definitiva

Integrata esattamente l'anteprima approvata `SangerLab_design_logo_giallo.html`:
logo vettoriale fisso, giallo #FFD400 nei due temi, sfondo geometrico fisso
con quattro forme, pannelli bianchi o antracite. Nessun selettore del logo.
Verificata l'identità dei quattro blocchi script/reference con l'anteprima
precedente e l'identità byte per byte dell'HTML ricostruito con `build.py`
rispetto all'anteprima approvata. Controllo sintattico Node e 31/31 test
unitari superati. Il collaudo finale sul sito pubblicato e sul tablet
fisico resta da effettuare; nessun nuovo collaudo grafico in questa fase
che riguarda soltanto la preparazione del pacchetto.

## v0.1.4 — Marcatori delle differenze

- `node --test tests/*.test.cjs`: 31/31 superati; core e parser invariati.
- Chromium, HTML caricato in memoria: Example7.ab1 produce 11 differenze candidate; verificato un asterisco dopo «Vedi picco» sulla prima differenza, mantenimento del simbolo al cambio tema, assenza nella regione non allineata e cancellazione dopo reset del trimming.
- Controllo visivo dello screenshot in Dark mode: asterisco sotto la base campione corrispondente, senza sovrapposizione alla traccia.
- Non ripetuti in questa revisione i test grafici con letture reverse e delezioni reali, né il collaudo su tablet fisico. L'apertura diretta file:// è bloccata nell'ambiente di verifica; il test Chromium ha usato l'HTML in memoria.

## v0.1.5 — Navigazione diretta sul cromatogramma

- Derivata dalla v0.1.4; `src/core.js` e `src/abif.js` identici byte per byte. Versione applicativa aggiornata nel report JSON, versione del motore invariata.
- `node --check src/app.js` e `node --test tests/*.test.cjs`: 31/31 superati.
- Chromium con HTML caricato in memoria e Example7.ab1: allineamento accettato, 11 differenze candidate; verificati eventi wheel orizzontali in entrambi i versi, trascinamento mouse, clic di ispezione, wheel verticale senza spostamento della sequenza, swipe orizzontale touch simulato e tap di ispezione. Il risultato dell'allineamento e' identico prima e dopo le interazioni.
- Trackpad fisico, tablet fisico e navigazione diretta con una lettura reverse reale non ancora collaudati. Il calcolo dello spostamento usa il verso della traccia visualizzata. Il comportamento nativo della barra inferiore resta invariato rispetto alla v0.1.4.

## v1.0.6

Presentation-only update: compact English README, icon-only theme switch, removed visible version and local badge. Scientific core and ABIF parser unchanged. All 31 Node tests passed.

## v1.0.7 — Italian / English interface

- Presentation-only localization with an IT/EN selector, independent of the light/dark theme. Italian is the default; the language preference is stored when localStorage is available. Switching languages does not invalidate analysis, reload the page, or change trimming coordinates, selected base or alignment results.
- Core and ABIF parser are byte-identical to the previous distribution. Export schemas, scientific results and original engine diagnostic strings in JSON/TSV remain unchanged; displayed diagnostics are localized. Native browser file-picker UI is controlled by the operating system/browser.
- Node.js: 34/34 tests passed (31 existing tests and 3 localization tests). Run `node --test tests/*.test.cjs`.
- Chromium: HTML was loaded using Playwright's in-memory document API (direct navigation to local files and localhost was blocked by the test environment). Verified IT/EN switching before and after alignment of a local AB1, both help dialogs, translated results/warnings and invalid AB1 error, theme toggle, and header layout at viewport widths 360, 390, 768 and 1280 pixels. The real AB1 retained 857 bases and produced 11 candidate differences; analysis objects remained equal after language switches. No browser page errors were observed.
- Preference persistence across page reload and native touchscreen behavior were not verified in this environment. Verify them on the deployed HTTPS site and physical devices. No live GitHub deployment was performed.

## v1.0.8 - FASTA download compatibility

The FASTA serialization is unchanged: ASCII header with analysis metadata, 80-base sequence lines, LF line endings and a final LF. FASTA downloads now use an explicitly named File containing TextEncoder bytes with MIME type application/octet-stream, rather than a text/plain Blob. The object URL remains valid for 60 seconds to accommodate asynchronous mobile download managers. Other export types are unchanged.

Validation performed:
- All 34 Node tests (ABIF, core and i18n) passed; JavaScript syntax checked.
- Scientific core and ABIF parser are byte-identical to the previous sources.
- Chromium UI test with a local real AB1 (not distributed): 857 retained bases, 11 candidate differences. Intercepted FASTA download payloads and suggested names for the previous release desktop and v1.0.8 desktop, mobile-emulated Italian and mobile-emulated English. Both single-read and alignment FASTA payloads were byte-identical in all four contexts. Biopython parsed the payloads and the sequences matched the analysis results.
- The user-provided working FASTA was inspected for its header, line width and LF convention. No user sequence data are included in this update.

Limitations: browser policy prevents testing an actual saved download here; the UI test intercepted the generated Blob/File and anchor instead, with CSP bypass enabled only for the test harness. Native Android/iOS download handling and HaploGrep upload were not tested. The problematic mobile file was not provided, so a MIME/filename handling issue remains a hypothesis, not a confirmed root cause.

## v1.0.9 - License and attribution clarification

Updated the Italian and English attribution in the application and the English README. The report version is now 1.0.9. The ABIF parser, scientific core, FASTA download implementation, and original license notices are unchanged. GitHub identifies the upstream repository as MIT-licensed; the license at the specific historical commit could not be independently retrieved in this check. The upstream notice already embedded in the parser and recorded in THIRD_PARTY_NOTICES.txt is retained unchanged.

Validation: reconstructed the v1.0.8 HTML byte-for-byte before editing; checked the new JavaScript syntax; all 35 Node tests passed, including a new attribution localization test. Verified byte equality of the parser, scientific core and license files against the prior sources. No physical device or live deployment test performed for this documentation update.

## v1.1.0 - Coordinate navigation, local zoom and multi-read workspace

- AB1, rotated FASTA and canonical rCRS navigation; reference coordinates require an accepted alignment. Uncovered positions produce a message instead of moving to an unrelated base. Deletions have no read peak: navigation shows the closest observed flank and explicitly identifies the deletion. Zoom supports 5, 10, 15, 20, 30, 50, 80 and 120 bases. Touchscreen pinch is scoped to the canvas; vertical one-finger scroll remains native.
- Up to 20 files, 64 MiB total per session (a conservative file-size limit, not a memory guarantee). Trimming, alignment, orientation, selected base and viewport are independent per read. Changing reference invalidates all stored alignments. Explicit sample IDs enable comparisons at shared canonical rCRS coordinates; the application does not infer sample identity from names. Comparisons are of aligned bases and their original Phred scores, not an indel-normalized assembly. Insertions and consensus generation are not supported. Exports remain per active read and retain the prior FASTA serialization/download implementation.
- Verified exact byte equality of `src/core.js`, `src/abif.js` and the download/sequence-export functions against v1.0.9. Node tests: 36/36. JS syntax checked.
- Chromium/Playwright, HTML in memory (local navigation blocked by environment, CSP bypass enabled for harness): a real local AB1 and a synthetic reverse-complement AB1 derived from it. Both align in the expected orientation; forward retains 857 bases and 11 candidate differences. Verified coordinate 16069 (FASTA 80, AB1 58, T/Q36), canonical 1 (FASTA 581), uncovered 8000, five-base zoom, independent session restoration, same-sample comparison, navigation to the other read, language switching, and invalidation on reference reset. Synthetic reverse trace is not an independent experimental reverse read. No input data are distributed.
- Chromium mobile emulation (430 CSS px, touch input via CDP): pinch changed the viewport from 30 to 5 bases; horizontal swipe at 5 bases moved the window. No horizontal page overflow at tested width. No browser page errors in completed checks. Physical Android/iOS touchscreen, real paired reads, deletion navigation in the UI and live HTTPS deployment remain unverified. No consensus or haplogroup inference was implemented.

## v1.1.1 - Synchronized chromatogram comparison

- 39/39 Node tests passed (`node --test tests/*.test.cjs`), including circular reference windows, internal insertion slots, missing coverage, deletions and reversed signal bounds.
- `src/core.js` and `src/abif.js` are byte-identical to v1.1.0; the single-read FASTA export implementation was not changed. The JSON report application version is updated.
- Chromium/Playwright desktop smoke test: loaded local Example7.ab1 and a synthetic reverse-complement AB1 derived from the same file. Independently aligned both; assigned different sample IDs; confirmed both tracks at rCRS 16069 (T, Q36, AB1 positions 58 and 1033), coordinate 1, uncovered coordinate 8000, shared zoom to five reference positions, horizontal wheel panning, read toggles, English interface, dark mode and preserved analysis results when changing active reads. Invalidating one alignment removed the comparison until two accepted alignments are available. No uncaught page errors. Test harness used CSP bypass for Playwright's string-evaluation support.
- Display uses original fluorescence samples with piecewise horizontal rescaling around each observed peak and independent vertical scales. Deletions and missing coverage have no fabricated signal. Internal insertions use ordinal display slots between reference anchors, not inferred homologous sites. Terminal insertions without two reference anchors are excluded from the comparative display; original single-read results remain available. No consensus or new variant inference.
- Not tested on actual mobile hardware or real independent forward/reverse pairs. Comparison has shared zoom selection; pinch gesture remains available only in the single-read view. No new browser runtime dependencies.


## v1.1.2 — Workspace selectors and rejected-alignment diagnostics

- Scientific core (`src/core.js`), ABIF parser, comparison renderer helpers, bundled reference and license files are byte-for-byte unchanged relative to v1.1.1. Acceptance criteria and FASTA serialization are unchanged.
- `node --test tests/*.test.cjs`: 40/40 tests passed, including a new localization test. JavaScript syntax checked; HTML rebuilt from sources.
- Chromium/Playwright desktop UI regression: three separately named copies of local `Example7.ab1` (not distributed). Two accepted reads retained 857 bases and produced identical analysis objects (846 matches, 10 mismatches, one inserted base, 98.71645% identity). A manually shortened 10-base third read with 100% identity was rejected by the minimum 50-base criterion, displayed the exact failed check and remained disabled in the comparative selector.
- Confirmed synchronized active-read selectors, restored per-read analyses, select/deselect all, independent comparison selection while switching active reads, Italian/English diagnostics and comparison counts, and no browser JavaScript exceptions during this run.
- Reproduce the optional UI regression after building, with Playwright for Python and Chromium installed: `python3 tests/ui_workspace.py /path/to/Example7.ab1`.
- Low identity and zero-reference-span checks are computed from the existing result and acceptance parameters; the UI test used a real read with a deliberately short retained interval, not a naturally failing sample. Physical tablets/smartphones and the user's actual problematic samples were not tested. No automatic consensus, no batch alignment, and rejected reads are not added to the comparative display.

## v1.1.3 - Provisional inspection of rejected alignments

- A computed alignment with a nonzero reference span and mapped read bases can be inspected in the single chromatogram regardless of acceptance. Reference bases, provisional coordinates, difference markers and reverse-complement traces use the existing alignment data. A persistent bilingual warning identifies rejected results; without a usable reference region only the original trace is shown.
- Acceptance thresholds, parser, alignment core, trimming, comparative eligibility and export formats are unchanged. Rejected alignments remain excluded from synchronized multi-read comparison and retain `accepted=false` in reports/FASTA labels.
- `node --test tests/*.test.cjs`: 41/41 passed.
- `python tests/ui_workspace.py /path/to/Example7.ab1`: passed in headless Chromium, including session switching, rejected short alignment, provisional coordinate navigation, forced reverse orientation and comparison exclusion.
- `python tests/ui_provisional.py /path/to/Example7.ab1`: passed in headless Chromium. Manually retained bases 1-43 (identity 72.09%, 12 candidate differences); the rejected alignment remains rejected, the actual canvas draws a difference marker, View peak jumps to the correct AB1 base, the rCRS coordinate jump works, and the English warning is shown. No page errors.
- The user-reported problematic AB1 file was not supplied; this test is not a reproduction of that exact sample. Physical mobile devices were not retested.

## v1.1.4 - Provisional comparison of rejected alignments

- The synchronized chromatogram selector now accepts computed alignments with a positive reference span and at least one valid paired read/reference coordinate, irrespective of acceptance status. Rejected reads are initially unselected; explicit selection (including Select all) enables them for diagnostic comparison. Persistent bilingual warnings identify provisional results in the comparison panel, track title and position inspector. Unaligned reads and alignments without usable coordinate pairs remain disabled.
- Acceptance thresholds, scientific core, ABIF parser and export serialization remain unchanged (core and parser verified byte-for-byte against v1.1.3). The JSON report application version is updated. The separate same-sample base-review table remains accepted-only; the synchronized multi-read chromatograms support both accepted and rejected results.
- `node --test tests/*.test.cjs`: 43/43 passed; new eligibility and bilingual warning tests. `node --check src/app.js` passed.
- `python tests/ui_workspace.py /path/to/Example7.ab1`: passed in headless Chromium using three copies of the local example, including a rejected 10-base read, forced reverse orientation, and a 43-base low-quality prefix with 72.093% identity. Verified explicit selection of rejected reads, synchronized comparison with accepted reads, identical track horizontal geometry, five-base zoom, rCRS navigation, warning removal after deselection, English warning, and unchanged analysis objects. No page errors.
- `python tests/ui_provisional.py /path/to/Example7.ab1`: passed. Physical mobile devices and the user's actual problematic read remain untested. No sample data distributed.

## v1.1.5 — Remove a read from the workspace

The active read can be removed after a confirmation (IT/EN). Only the in-memory read and its analysis are removed; the original AB1 is not changed. Selection and comparison membership are updated by entry identity, including duplicate filenames. The adjacent remaining read becomes active; when the last read is removed, read-specific results and the comparative view are cleared while the reference and user preferences remain unchanged. Removal is disabled during loading or alignment.

Validation: `node --test tests/*.test.cjs` (44 passed); `python tests/ui_workspace.py /path/to/Example7.ab1` and `python tests/ui_remove_read.py /path/to/Example7.ab1` passed in Chromium. The removal test exercises cancellation, a rejected alignment included in comparison, duplicate filenames, preserving other analyses, clearing the last read, English localization, and reimporting the original AB1. No physical mobile-device test. Parser, alignment core and comparison engine unchanged.

## v1.2.0 — Non-destructive manual sequence review

- Separate `src/review.js` edit layer, anchored to original AB1 coordinates. Manual insertions use internal boundaries between retained AB1 calls; the display-oriented input is converted to the original AB1 orientation, then the whole reviewed trim is oriented for export. The original AB1 sequence, trace, Phred scores, alignment, acceptance and comparison remain unchanged. No revised alignment or inferred qualities are computed.
- 49 Node tests passed (`node --test tests/*.test.cjs`), including manual substitution, erroneous call removal, gap insertion, reverse-complement conversion, undo/restore, invalid input, trim-boundary exclusion, empty result and bilingual labels.
- Browser tests with the private `Example7.ab1` fixture: `python tests/ui_review.py /path/to/Example7.ab1` passed, including clicking a real peak, separate original/edited FASTA download and exact sequence verification, edit-log JSON, removal of a candidate insertion, independent drafts across reads, undo, trimming, forced reverse alignment and reset. Deliberate edits of the test fixture are software tests, not evidence that the original variants are errors. No fixture or individual sequence is distributed.
- Existing workspace, read removal and provisional-alignment browser checks passed. The standalone provisional test initially timed out with path-based upload in this environment; it passed after using an in-memory upload and Chromium's `--disable-dev-shm-usage` flag. Browser screenshots checked desktop and a 430px responsive layout; no page horizontal overflow at 430px. Physical mobile devices and independent real forward/reverse pairs were not tested.
- Original `core.js`, `abif.js`, `compare.js`, reference and license files are byte-identical to v1.1.5. All edits are temporary session data, excluded from the public repo by `.gitignore` export patterns. No consensus or automated correction.

## v1.2.1 — Gzip FASTA export

- Both original trimmed and manually reviewed FASTA downloads use the same content construction for plain and gzip output. Native browser `CompressionStream('gzip')` generates RFC 1952 gzip bytes locally; the download uses a named `File` with MIME type `application/gzip` and `.fasta.gz` extension. No network request or external compression library. Unsupported browsers receive a bilingual message and ordinary FASTA export remains available.
- `node --test tests/*.test.cjs`: 50 passed. `python tests/ui_gzip.py /path/to/Example7.ab1`: passed in Chromium at a 430px touch-enabled viewport. Verified actual downloaded filenames, gzip magic bytes, decompression with Python's gzip module and byte-for-byte equality with plain FASTA (original and edited, including reverse orientation); both reviewed export locations, disabled/hidden states, English labels, no page overflow and unsupported-browser fallback. `python tests/ui_review.py /path/to/Example7.ab1`: passed. No individual sequence or AB1 fixture included in the repository.
- The user independently confirmed that a gzip-compressed FASTA was selectable and classifiable by HaploGrep on iPad Chrome. The new SangerLab download itself has not yet been tested on physical iPad/iPhone hardware. Parser, alignment, trimming, review and comparison algorithms unchanged.

## v1.2.2 — iPad/iPhone export guidance

- Added a bilingual compatibility note next to both original and reviewed FASTA export controls. It recommends uploading `.fasta.gz` to HaploGrep without decompression and describes the file-picker limitation as possible, not a confirmed OS defect.
- `node --test tests/*.test.cjs`: 51 passed. `python tests/ui_gzip.py /path/to/Example7.ab1`: passed in touch-enabled Chromium at 430px, including both notes, Italian/English round-trip, theme toggle, gzip byte equality, reviewed and original downloads, reverse orientation and unsupported-browser fallback.
- Parser, trimming, alignment, comparison, manual review and gzip implementation unchanged from v1.2.1 (only export report version metadata changed in app.js). Physical iPad/iPhone download of this release remains untested.
