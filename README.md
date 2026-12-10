# SangerLab v1.1.5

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
- Detailed failed-alignment diagnostics, provisional single-trace inspection and synchronized read selectors.
- Interactive navigation using mouse, trackpad or touchscreen.
- FASTA, TSV and JSON export, with explicit FASTA file downloads for mobile browsers.
- Light and dark modes.

## Usage

Open the web application or run `index.html` locally in a modern browser. No installation, registration or external dependencies are required.

All analyses are performed locally in the browser. Sequence data are never uploaded to external servers.

Load up to 20 AB1 files (64 MiB total) per session. Use Remove read to remove the active read and its analysis from the session without changing the original AB1 file. Select each read, optionally assign the same sample ID to forward/reverse reads, and align each independently. Select the active read from the setup, chromatogram or results panel. Choose reads with usable rCRS coordinate pairs independently in the comparative view; scroll and zoom them together by rCRS coordinate. Traces are horizontally rescaled for display, with independent intensity scales. Rejected alignments can be inspected in the single trace, with provisional coordinates and difference markers; they can also be explicitly selected for synchronized provisional comparison, with warnings on the selected tracks. Reads without usable coordinate pairs cannot be compared. Exports refer to the active read. No consensus or paired-read assembly. Local insertion display slots do not establish homology.

## License

SangerLab is released under the [MIT License](LICENSE). The AB1 parser is adapted from [Sanger Viewer (Animesh)](https://github.com/animeshkundu/sanger-viewer), also MIT-licensed. Trimming, alignment and mitochondrial variant analysis are implemented separately in SangerLab. See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) for attribution and original license notices.
