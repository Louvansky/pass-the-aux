# Aux DNA screenshot OCR benchmark

December 12, 2026 · Local headless Chrome on a Mac. All OCR ran against local model files. The original images were downloaded for the experiment and were kept outside the repository.

## Same-image results

The primary set used four Apple Replay crops from two publications: an actual 2025 artist chart and listening-minutes screen published by Tom’s Guide, and two Replay app screens from Apple's 2026 Newsroom composite. The crops preserve artwork in the two ranked charts. Both Tesseract pipelines and PaddleOCR received the same image regions. The unchanged baseline used the previous sparse-text setting, up to 2× scaling, and default contrast enhancement. The improved engine uses a clean first pass and selectively reruns a text region or uses block segmentation. PaddleOCR used the official browser SDK 0.4.2 with PP-OCRv6 tiny detection and recognition, single-threaded ONNX WASM, and the same updated parser. [Tom’s Guide article](https://www.tomsguide.com/entertainment/streaming/ive-been-trying-to-quit-spotify-for-months-but-i-dont-know-if-it-works) · [Actual screenshot composite](https://cdn.mos.cms.futurecdn.net/f7jptpCSJHAv8Bvndu9a5T.png) · [Apple Newsroom](https://images.apple.com/newsroom/2026/11/apple-music-replay-launches-redesigned-highlight-reel-and-all-time-view/) · [Apple composite](https://www.apple.com/newsroom/images/2026/11/apple-music-replay-launches-redesigned-highlight-reel-and-all-time-view/article/Apple-Music-Replay-26-top-songs-of-all-time_big.jpg.large.jpg)

| Measure | Previous Tesseract | Improved Tesseract | PaddleOCR v6 tiny |
| --- | ---: | ---: | ---: |
| Exact artist names | 6 / 8 | 7 / 8 | 8 / 8 |
| Exact song titles | 0 / 4 | 3 / 4 | 3 / 4 |
| Printed ranks captured on their chart rows | 0 / 12 | 11 / 12 | 9 / 12 |
| Correct numeric stats by chart slot or total field | 0 / 14 | 13 / 14 | 12 / 14 |
| Minimum manual fixes | 16 | 4 | 6 |
| Median warm OCR time per primary crop | 0.54 s | 1.00 s | 1.67 s |
| Slowest primary crop in this run | 0.72 s | 2.73 s | 2.07 s |

Names and credits were compared case-insensitively, with typographic punctuation normalized. A rank or numeric stat was credited by visual chart slot, separate from exact spelling. The 14 numeric stats were eight artist minutes, four song play counts, and two recap totals. Manual fixes count an edit or insertion for each incomplete ground-truth row, a deletion for each extra row, and one edit per missing total. An edit can correct several fields in one row. Times exclude model initialization and file selection. Paddle's locally served model initialized in about 1.41 s in its run. Repeated runs and crop sizes varied; the benchmark is a small diagnostic sample, not a representative performance guarantee.

Reproduction rectangles in source pixels, in left/top/width/height order:

| Input | Rectangle | Hand-checked target |
| --- | --- | --- |
| Apple Newsroom songs | 294, 162, 180, 143 | Four songs with ranks, credits, and play counts |
| Tom’s Guide artists | 633, 166, 330, 594 | Eight artists with ranks and minutes |
| Tom’s Guide minutes | 175, 226, 324, 138 | 5,600 minutes |
| Apple Newsroom minutes | 112, 158, 174, 65 | Displayed lower bound of 771,456 minutes |

A smaller multi-chart Replay share card from the Apple composite was tested separately (487, 130, 110, 298). Both engines still made title, rank, and credit errors at this resolution, including misreading the unit on the 878,240 stat. The updated Tesseract flow keeps the pass with distinct headings when its retry loses a category. For this layout, selecting an individual chart or pasting device-recognized text is more practical. The improved browser flow was tested at 1440, 390, and 320 px in Chrome, including dragging the crop over the published Replay artist screenshot. Real iOS and Android performance and deployed Vercel behavior remain unmeasured.

## Where the errors come from

- **Recognition:** In the older song chart output, album artwork yielded junk tokens next to the ranks and grey credits disappeared. A targeted Apple list strip and block segmentation recovered all four printed ranks and substantially more song and credit text. The tiny font still caused substitutions such as a vertical bar for the letter I and 401 in place of 491. On the artist chart, one name and its rank still required correction. Unconditional contrast enhanced some artwork and removed small light-grey letters; the app now tries contrast only on a weak retry and compares the results.
- **Parsing:** Both old minutes crops contained the right digits in raw OCR. The previous parser dropped them because the caption wrapped and because of punctuation or the “over” qualifier. The updated parser handles those formats, and keeps item-level plays/minutes separate from recap totals. It also discards an apparent rank that conflicts with adjacent visible ranks instead of silently renumbering it.
- **Catalog matching:** A correct title with a one-character OCR mistake in the artist credit previously lost all suggestions. The server now offers a near-credit candidate when the title matches exactly and the credit is close. The user still confirms it. The OCR benchmark measures pre-matching accuracy so catalog coverage cannot inflate the result.

## Free engine decision

| Option | Size, behavior, and deployment | Status |
| --- | --- | --- |
| **Tesseract.js 7 LSTM, English** | 7.0 MB measured for browser JS, worker, WASM loader and compressed English model together. One local worker and capped canvas size. The current same-origin Vercel asset paths remain usable. | Ship the improved preprocessing, parser, and review. Lower browser cost with better rank extraction on this set. |
| **Official PaddleOCR.js + ONNX Runtime Web** | v6 tiny model archives were 6.32 MB combined. The tested default combined calculation with the ONNX WASM binary was 35.84 MB before SDK, OpenCV, and JavaScript loader. The 29.52 MB WASM needs static asset delivery or a smaller custom build, not the current Vercel function route with its 4.5 MB response limit. WASM avoids requiring WebGPU, but this trial did not measure phone memory or battery. | Actual local test. Best raw artist-name score on this sample, with weaker rank extraction and greater delivery cost. Keep as a future candidate. |
| **Custom ONNX Runtime Web OCR** | ONNX is an inference runtime. A usable OCR pipeline still needs a detector, recognition models, model-specific pre/postprocessing and a reading-order layer. WASM offers broader support than WebGPU. Quantization or a model-specific build may reduce size but needs a new accuracy and device benchmark. | ONNX ran the Paddle test. A separate custom model pipeline was researched and has no measured accuracy here. |
| **Transformers.js / browser OCR-capable models** | Maintained browser tooling with WASM/WebGPU support. Download size and behavior depend on the chosen model; models that consume whole images still need rank/row validation for this task. | Researched, no same-image measurements. |
| **Apple Live Text / Google Lens** | Device or provider text tools give users a separate copy/paste workflow without adding model payload to Aux DNA. Google Lens processing is governed by Google’s policies. | Instructions added; this test did not measure either provider's OCR accuracy. |

Continue using the improved Tesseract worker with explicit crop and editable review. PaddleOCR is worth a larger mobile trial if small-text recognition remains the bottleneck. Validate a production-sized static asset build and compare against more original Apple Replay and Spotify screenshots before changing engines. [PaddleOCR browser docs](https://www.paddleocr.ai/latest/en/version3.x/inference_deployment/cross_platform/browser.html) · [ONNX browser compatibility](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) · [Transformers.js](https://huggingface.co/docs/transformers.js/en/index) · [Vercel response limits](https://vercel.com/docs/functions/limitations) · [Apple Live Text](https://support.apple.com/guide/iphone/interact-with-content-in-a-photo-or-video-iph37fdd714b/ios)

## Automatic region benchmark

Aux DNA now detects chart dividers and repeating row spacing on the image itself. It uses the row contents to find the chart width, keeps the chart heading, and leaves the artwork column outside the recognition region when a separate strip is detected. A block pass reads the resulting rank and stat lines together. Rules with too little reliable rank and stat evidence are sent to the crop fallback. Low-confidence free-form reads ask for a crop before adding rows. The detector uses image features rather than stored coordinates, titles, or artist names.

| Input | Result with automatic import | Local warm time |
| --- | --- | ---: |
| Private full desktop Replay artist chart | 20/20 names, ranks, and minute values. No extra rows. | 4.05 s |
| Same private chart at half resolution | 20/20 complete rows | 3.66 s |
| Same private chart with colors inverted as a dark-layout stress test | 20/20 complete rows | 7.24 s |
| Private full desktop Replay song chart | 21/21 ranks, credits and play counts; 19/21 exact titles | 5.97 s |
| Published Replay ranked artist chart | 7/8 exact names and 7/8 printed ranks | 2.79 s |
| Complete published Replay All Time panel | Correct period and total, 2/3 artists, 0/3 exact songs, 1/3 albums | 3.42 s |
| Published Replay minutes panel | Correct minute total | 0.61 s |
| Complete published Wrapped artist card | Decorative layout fell below the confidence threshold; the importer requests a crop | 2.87 s |
| Complete published Wrapped minutes card | Correct minute total | 1.10 s |

The original unrestricted desktop Replay artist benchmark recovered 8/20 complete rows in 14.86 seconds. The previous user-selected chart crop recovered 20/20 in 7.08 seconds. This follow-up used the whole image with no manual crop. Two full desktop captures also passed together in Chrome at 1440 and 390 CSS pixels with external requests blocked. Dark mode was an inverted image stress test, not a native-themed capture. Phone hardware and Vercel remain unverified. Private images, artist lists, song titles and per-row results were kept outside Git.

For decorative cards, a local SmolVLM browser pass remains a candidate. The official model has browser ONNX builds and WebGPU demos, but the earlier investigation could not complete a local weights download or demonstrate accuracy on recaps. There is no VLM fallback enabled. [Vision investigation](AUX-DNA-VISION-RESEARCH.md) · [SmolVLM browser model overview](https://huggingface.co/blog/smolervlm)

### Song punctuation and international metadata follow-up

The earlier song benchmark counted badge artifacts on two titles but missed an accent transcription error. An accent-sensitive reread puts the prior result at 18/21 exact titles. The updated browser rerun recovered 20/21 exact titles and all 21 ranks, credits, and play counts in 5.47 seconds. The two badge-related errors were corrected using the sampled background color and a margin around the detected badge. The remaining mismatch is a grave-versus-acute accent error from the English recognizer. The parser preserves the Unicode it receives and keeps the original extracted row visible during review, with no forced catalog correction. Private titles and screenshots stay outside Git.

Public Replay test inputs included a phone artist chart, a standalone album chart crop, songs with credits and plays, and a multi-chart share card. A mixed import with a renamed duplicate passed through catalog review and analysis. Dense low-resolution album cards still produced incomplete or extra rows that required review. Same-title/credit rows merge without adding their recap counts, and different OCR readings of the same item can still need correction or confirmation. The Wrapped minutes test retained its total and the decorative Wrapped artist card still triggered the crop fallback.

MusicBrainz returned several matching editions of an unrelated public reference track, including variants with different credited performers. The iTunes Search API returned other songs by the reference artist and failed to include the requested title in the first five results. MusicBrainz is a suitable candidate for an optional user-initiated metadata check against consistent title and credit, subject to one request per second and an identifying User-Agent. Apple's archived Search API identifies an approximate 20-calls-per-minute limit and imposes terms on promotional artwork and previews. Neither service is queried by Aux DNA. The tests used public reference searches and sent no screenshot data. [MusicBrainz recording search](https://musicbrainz.org/doc/MusicBrainz_API/Search/RecordingSearch) · [MusicBrainz limits](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) · [iTunes Search API](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/)

The local vision candidates remain under research. No model has measured accuracy and mobile performance sufficient to replace the current fallback. [Vision research](AUX-DNA-VISION-RESEARCH.md)
