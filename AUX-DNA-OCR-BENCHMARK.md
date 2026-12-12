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
