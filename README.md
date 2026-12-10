# SangerLab v1.2.2

SangerLab is a lightweight, browser-based tool for Sanger sequencing analysis, developed for the Conservation Genetics course at the University of Pavia.

The interface is available in Italian (default, for Italian-taught practical classes) and English. Switch languages at any time using the IT/EN selector.

## Try it online

https://raveancic.github.io/SangerLab/

## Features

- AB1 file import and interactive chromatogram visualization.
- Phred quality scores and automatic/manual trimming.
- Automatic forward/reverse complement detection.
- Circular mitochondrial DNA alignment against the rCRS (NC_012920.1).
- Navigation by original AB1, rotated FASTA or canonical rCRS coordinates.
- Chromatogram zoom down to five bases, with touchscreen pinch gestures.
- Multi-read workspace with independent analyses and stacked, synchronized chromatograms at shared rCRS positions.
- Identification and visualization of candidate substitutions and indels.
- Non-destructive manual base review from the chromatogram, with undo, reviewed FASTA and JSON edit log.
- Detailed failed-alignment diagnostics, provisional single-trace inspection and synchronized read selectors.
- Interactive navigation using mouse, trackpad or touchscreen.
- FASTA, gzip-compressed FASTA, TSV and JSON export, with explicit file downloads for mobile browsers.
- Light and dark modes.

## Usage

Open the web application or run `index.html` locally in a modern browser. No installation, registration or external dependencies are required.

All analyses are performed locally in the browser. Sequence data are never uploaded to external servers.

Load up to 20 AB1 files (64 MiB total) per session. Use Remove read to remove the active read and its analysis from the session without changing the original AB1 file. Select each read, optionally assign the same sample ID to forward/reverse reads, and align each independently. Select the active read from the setup, chromatogram or results panel. Choose reads with usable rCRS coordinate pairs independently in the comparative view; scroll and zoom them together by rCRS coordinate. Traces are horizontally rescaled for display, with independent intensity scales. Rejected alignments can be inspected in the single trace, with provisional coordinates and difference markers; they can also be explicitly selected for synchronized provisional comparison, with warnings on the selected tracks. Reads without usable coordinate pairs cannot be compared. Exports refer to the active read. No consensus or paired-read assembly. Local insertion display slots do not establish homology.

## Manual sequence review

After alignment, click a retained peak (or use View peak / Review gap) and choose a replacement base, remove an erroneous call, or enter an insertion before/after the selected peak in the displayed orientation. Insertions are limited to internal boundaries between retained AB1 bases, with at most 100 IUPAC bases per boundary; an empty insertion clears that boundary. Orange Edit annotations mark manual changes, distinct from the original candidate differences. Undo or restore the original calls. Edits are kept per read in original AB1 coordinates, survive read switches and re-alignment, and are included only when their original bases or both insertion flanks fall inside the current trim. The reviewed FASTA follows the orientation selected by the original alignment. Export it separately from the original FASTA and save the JSON edit log for provenance. No corrected alignment, updated variant calls or recalculated Phred scores are generated; the original comparison and analysis remain unchanged. Edits disappear when the read is removed or the page is reloaded. Do not replace genuine variants merely to match the reference.

## FASTA export on iPad / iPhone

Both the original trimmed read and the manually reviewed read can be exported as `.fasta` or `.fasta.gz`. The interface includes a bilingual compatibility note next to both export areas: the iOS/iPadOS file picker may not allow selecting plain FASTA. For HaploGrep on iPad, use the gzip option and upload the file without decompressing or renaming it. The gzip payload decompresses to the exact same FASTA bytes (header, sequence, wrapping and line endings). Compression is local using the browser's native `CompressionStream` API; older browsers without this API can still export ordinary FASTA. The original AB1, analysis, editing and alignment logic are unaffected.

## License

SangerLab is released under the [MIT License](LICENSE). The AB1 parser is adapted from [Sanger Viewer (Animesh)](https://github.com/animeshkundu/sanger-viewer), also MIT-licensed. Trimming, alignment and mitochondrial variant analysis are implemented separately in SangerLab. See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) for attribution and original license notices.
