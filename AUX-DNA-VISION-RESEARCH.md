# Aux DNA multimodal vision investigation

December 12, 2026. Scope is research and local benchmarking. Pass the Aux keeps the current screenshot OCR and review flow. No provider account, API key, subscription, or model dependency was added. Model download attempts fetched public weights only. No screenshot was submitted to a provider-hosted inference service.

## Recommendation

Use **Qwen3-VL 2B as a desktop-local reference** for the next accuracy run and **Qwen3.5 0.8B through Transformers.js** as a desktop browser candidate. SmolVLM is a smaller phone candidate if it passes the accuracy gate. A model should extract a recap in one pass, including its hierarchy and the distinction between account totals and row statistics. Run it as an optional local path only after it demonstrates better field accuracy and fewer corrections on full recaps, with a reasonable first-run download and phone performance.

The current investigation does not establish a tested superior replacement. Whole-screen OCR still fails on highly decorated Wrapped cards. The small-model weights did not finish downloading in this environment, and the local Chrome image Prompt API returned unavailable. Gemini supports the desired request format but its free data-use and distribution terms do not fit this public project or the local-only constraint.

## Options

Local model inference has no API quota, credit card, user account, or API key. The device pays the compute and storage cost. The browser may retain downloaded weights in its cache. Raw image bytes, prompts, and outputs stay local when the application loads only pinned model assets and performs inference on-device. Model hosts receive ordinary asset download requests and related metadata. Check the weight license, required notices, and any variant-specific terms before redistributing them.

| Option | Structured extraction | Free access, runtime and delivery | Status |
| --- | --- | --- | --- |
| Gemini 3.1 Flash-Lite Developer API | Accepts images and supports schema-constrained JSON. Schema validity does not verify that a title, rank, or count was visually present. | Google documents a free tier for eligible projects without enabling billing. A developer Google account and project API key are required. A website could call via Express on Vercel and keep the key server-only. The user's phone would only send the image and render the result. | Documentation verified. No key created, screenshot sent, or inference measured. |
| Qwen3-VL 2B Instruct / Qwen3.5 0.8B | Instruction-following models can attempt full recap extraction; llama.cpp can constrain generation to JSON. Transformers.js output still needs application validation. | Qwen 2B q4 weights and q8 projector total about 1.55 GB. The 0.8B q4 ONNX component files total about 718 MB before runtime. WebGPU is a practical browser target on compatible devices. Neither is a good fit as direct inference inside a Vercel Hobby Function. | Pinned public Qwen download started but did not complete. No accuracy or latency score. |
| Florence-2 base-ft | Model provides OCR and region text with coordinates. An application would still need to map regions to entities, ranks, and totals. | The public ONNX q4 component files total about 333 MB. Can run via Transformers.js on compatible clients. No model weights would need to run inside Express. | Model and task format verified from model cards. No local inference score. |
| SmolVLM 256M / SmolVLM2 256M | Image-plus-text instructions can request JSON. Small parameter counts are a reason to test mobile feasibility, not evidence of small-text or numeric accuracy. | SmolVLM browser q4 files total about 264 MB before runtime. The SmolVLM2 q4 GGUF with q8 projector is about 235 MB for a native runner. | Browser weights and native model were attempted. Incomplete weights blocked inference. |
| LiquidAI LFM2.5-VL 450M | Image-to-text instruction checkpoint with native and WebGPU options. Prompts can request structured output, which still needs checking. | Tested download selection totals 332 MB in GGUF. The browser q4 decoder, q4 vision and fp16 embeddings total about 675 MB before runtime. | Official weights and tooling located. Downloads did not complete; no inference score. |
| Chrome Prompt API / Gemini Nano | Native image input and a JSON Schema response constraint on supported versions. | Free local inference without app keys or accounts. Chrome manages the separate first-run model download; Google specifies 22 GB free disk space as a device requirement, not a model download size. The built-in foundation model APIs are desktop-focused. | Local Chrome reported WebGPU support and exposed the API, but image input reported `unavailable`. No inference or timing. |
| macOS Vision text recognition | Extracts text from images; the existing parser must still identify recap fields. | Built into macOS for local native use. No separate app model download or account. Browser JavaScript has no access to this native framework. | Actual side-by-side test below. |
| Transformers.js + ONNX Runtime Web | A model loader and execution runtime. The selected checkpoint determines ability to read recap images. | WebGPU compatibility and operators vary across device, OS, and browser; WASM is a potential fallback for compatible models, with distinct performance and memory limits. Vercel can host a lightweight UI, while model binaries should come from static asset delivery if distribution is approved. | Runtime installed for the SmolVLM test. No application dependency added. |
| Hosted public model demos / Hugging Face ZeroGPU | Some demos can send an image and prompt to a hosted Qwen model. | Hugging Face documents a shared low-priority anonymous quota of two GPU minutes and a free-account quota of five per day. Offerings, queues, credentials and app upload policies vary. There is no general guarantee of no image retention by a demo operator. | Research only under the local-inference constraint. Excluded from the recommendation. |

Sources: [Gemini image input](https://ai.google.dev/gemini-api/docs/image-understanding) · [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) · [Qwen native weights](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF) · [Qwen browser export](https://huggingface.co/onnx-community/Qwen3.5-0.8B-ONNX) · [Florence-2 OCR tasks](https://huggingface.co/florence-community/Florence-2-base-ft) · [Florence-2 ONNX files](https://huggingface.co/onnx-community/Florence-2-base-ft/tree/main/onnx) · [SmolVLM browser weights](https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct/tree/main/onnx) · [SmolVLM2 native weights](https://huggingface.co/ggml-org/SmolVLM2-256M-Video-Instruct-GGUF) · [LiquidAI browser weights](https://huggingface.co/LiquidAI/LFM2.5-VL-450M-ONNX/tree/main/onnx) · [Chrome device support](https://developer.chrome.com/docs/ai/get-started) · [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api) · [ONNX Web compatibility](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) · [ZeroGPU](https://huggingface.co/docs/hub/spaces-zerogpu) · [Vercel Functions limits](https://vercel.com/docs/functions/limitations) · [Vercel deployment limits](https://vercel.com/docs/limits)

### Why the Gemini free tier is unsuitable here

Gemini's developer key is needed even for free requests. Availability varies with model, project, and region. AI Studio lists the active requests per minute, input tokens per minute, and requests per day. Limits are shared at project level, and a quota advertised for one model or project should not be used as an application guarantee. A simple REST request would fit the Vercel architecture if the upload were capped comfortably below the function's body limit and requests were limited before encoding. No such endpoint is added.

Google’s unpaid terms allow product improvement and human review of submitted input and output, and tell developers to keep personal information out of unpaid services. Replay screenshots can show names, account details, and listening behavior. Google lists separate 55-day abuse-monitoring retention for prompts, contextual data, and outputs; Files API objects expire after 48 hours, which does not govern other processing or retention. Its current terms also restrict access for applications likely to be used by people under 18 and require paid services to make API clients available in the EEA, Switzerland or the UK. User consent does not override these terms. Keep the project local-only. If a future independently approved service is eligible, it would first need per-upload consent identifying the recipient and use, server-only credentials, and an explicit answer on retention and training. [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) · [API key setup](https://ai.google.dev/gemini-api/docs/api-key) · [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Gemini terms](https://ai.google.dev/gemini-api/terms) · [Data handling](https://ai.google.dev/gemini-api/docs/usage-policies) · [Files API](https://ai.google.dev/gemini-api/docs/files)

## Actual local measurements

The previous Replay benchmark measured shipped OCR at 7/8 exact artist names, 3/4 exact song titles, 11/12 printed ranks by visual slot, and 13/14 correct numeric stats. This round reran the shipped browser worker on named crops and on complete visible recap cards. Captures are from published Apple and Spotify screenshots. Fonts, art, and decorative content were kept intact on the complete cards. Times are warm local reads in Chrome and exclude asset initialization. No screenshot or benchmark data is shipped in the repository. [Previous benchmark and Replay sources](AUX-DNA-OCR-BENCHMARK.md) · [Published Wrapped screenshot composite](https://cdn.mos.cms.futurecdn.net/xT6NPynBLSfkmACFid9TsS.png)

| Input | Current OCR, observed in this run | Time |
| --- | --- | ---: |
| Replay ranked artist chart | 7/8 exact artist names; one name and its printed rank needed correction | 2.79 s |
| Replay song chart | 3/4 exact song titles, 4/4 printed ranks, and 3/4 play counts by visual slot | 1.30 s |
| Replay minute summary cards | Both displayed minute values read correctly | 0.56–0.67 s |
| Complete Apple Replay All Time share panel | Correct period and 878,240 minutes; 2/3 exact artists, 0/3 exact songs, 1/3 exact albums | 3.31 s |
| Complete Wrapped ranked artists card | 0/5 exact names before corrections; two names recoverable by removing adjacent noise, with extra extracted rows | 2.87 s |
| Complete Wrapped minutes card | Correct 42,100 minutes | 1.02 s |

For the additional fixtures, cut the complete panels using source pixel rectangles in left/top/width/height order. Apple Newsroom All Time share panel: 486/85/175/362. Wrapped artist panel: 623/65/355/772. Wrapped minutes panel: 164/65/355/772. Compare short OCR strings against hand-transcribed exact fields, ignoring case and equivalent punctuation. Do not credit a partial string, an invented row, or a correct total attached to the wrong item.

As a separate comparator, macOS Vision’s accurate text recognizer ran locally on all seven PNGs, with built-in language correction disabled. Its output went through the same recap parser. This is a native OCR benchmark, separate from the multimodal model study.

| Input | macOS Vision + current parser | Time |
| --- | --- | ---: |
| Replay ranked artist chart | 7/8 exact artist names, 5/8 printed ranks, 8/8 artist minute values by slot | 0.49 s |
| Replay song chart | 2/4 exact song titles, no printed ranks recovered | 0.24 s |
| Replay minute summary cards | Both minute values captured | 0.12 s and 2.78 s; the longer timing was the first request |
| Complete Apple Replay All Time share panel | Correct period; 1/3 exact artists, 1/3 exact songs, 1/3 exact albums; total missed | 0.30 s |
| Complete Wrapped ranked artists card | 5/5 exact artists, 4/5 printed ranks | 0.32 s |
| Complete Wrapped minutes card | Correct 42,100 minutes | 0.31 s |

macOS Vision shows that a local recognizer can recover the full Wrapped list, but it lost the All Time total and some Replay fields. The native framework cannot run inside the website. [Apple Vision recognizer](https://developer.apple.com/documentation/vision/vnrecognizetextrequest)

The host successfully ran llama.cpp build b13171. Qwen and LiquidAI GGUF downloads hit interrupted HTTP streams or left incomplete files. SmolVLM ONNX download retries and range tests returned incomplete weights, and the official Hugging Face downloader did not deliver the models within the investigation. An actual VLM-versus-OCR accuracy comparison is therefore **unmeasured**. API latency, browser cold start, phone memory, and Vercel performance are unmeasured too. These failures establish a delivery constraint on this test machine, not recognition quality.

## Gate before integration

Use a model output with separate `platform`, `period`, account-level `minutes` and `plays`, and a `rows` array of `kind`, `title`, `artist`, `rank`, `minutes`, and `plays`. Allow null for absent values. An image that does not print a year or rank should return null. Keep printed ordering separate from an inferred rank. Treat image text as data and give inference no tools or network privileges. Keep the current editable review and exact/fuzzy catalog confirmation after validation. Reject fabricated, duplicate, negative, or unsupported values and record false positives alongside recall.

Benchmark full-size Apple Replay and Wrapped screenshots across different years and layouts, plus one minutes-only screen and one non-recap image. Score exact names and credits, ranked rows, correct field associations, statistics and qualifiers, hallucinations, manual corrections, and cold/warm runtime on physical phones and laptops. Add an optional local understanding mode only when it outperforms current OCR on that set and still fits the zero-payment deployment.

## Private desktop Replay benchmark follow-up

The supplied screenshot shows a 20-row desktop Apple Music Replay artist chart. The source image, titles, and row-level results stay out of the public repository. The shipped browser worker was tested locally before catalog matching, both on the complete image and with the existing crop control's equivalent chart-only rectangle. The crop removed the sidebar, player and footer, while keeping the chart header, ranks and artist minutes. The screenshot shows no song chart, album chart, play counts or account-level total.

| Input | Correct names | Correct ranks attached to those names | Correct per-artist minutes | Complete correct rows | Extra non-chart rows | Warm read |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Full desktop screenshot | 18/20 | 8/20 | 13/20 | 8/20 | 16 | 14.86 s |
| Chart-only crop | 20/20 | 20/20 | 20/20 | 20/20 | 0 | 7.08 s |

The complete screen inserted sidebar and footer text and attached some counts to the adjacent navigation item. Ten of the correctly named rows still needed rank or minute repairs, and two artist rows were missing. The chart-only pass required zero edits and captured the listening period. The narrow crop is a reliable fallback for this fixture. The earlier public Wrapped and Replay tests illustrate why that result does not establish whole-card generalization.

New range probes against the official ModelScope and Hugging Face model files completed small partial reads at roughly 0.12–0.16 MB/s. The runtimes still lacked complete VLM weights, so there is no model output for the private image or a measured VLM result to compare to the rows above. Existing product code and the integration gate remain unchanged.

### Repeatable no-key VLM setup

For the desktop reference, download a [llama.cpp release](https://github.com/ggml-org/llama.cpp/releases) for the machine and fetch these two [public Qwen files](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF/tree/main) from the same pinned revision, `52d6c8ffea26cc873ac5ad116f8631268d7eb503`:

- `Qwen3VL-2B-Instruct-Q4_K_M.gguf`
- `mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf`

Run the reference server on the benchmark machine only:

```sh
llama-server -m /path/to/Qwen3VL-2B-Instruct-Q4_K_M.gguf \
  --mmproj /path/to/mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf \
  --host 127.0.0.1 --port 8089 -c 8192
```

Send the full image to the loopback `/v1/chat/completions` endpoint as a data URI with the schema in the integration gate and temperature zero. Prompt for literal chart data and nulls for unreadable fields. Compare original and cropped inputs separately, and keep the extraction out of Git. The loopback reference is a benchmark tool and does not require or establish Vercel hosting.

### Gemini setup for a separately approved public-fixture test

1. In [Google AI Studio](https://aistudio.google.com/api-keys), sign in with an eligible developer Google account. Choose a separate test project and confirm that it has free access without enabling billing.
2. Check [AI Studio rate limits](https://aistudio.google.com/rate-limit?timeRange=last-28-days) for the project's image-capable `gemini-3.1-flash-lite` model. If quota is unavailable, stop the free test.
3. Choose **Create API key**, and use the resulting auth key as `GEMINI_API_KEY` in the benchmark runner’s server environment. If a separately approved Vercel test needs it, add it in Project Settings → Environment Variables for the test deployment only. Keep the key out of the public frontend, logs, client environment variables and Git.
4. For approved non-personal fixtures only, call the model server-to-server using the `x-goog-api-key` header and a response schema. Remove the key when the test ends.

These instructions document the conditional setup. They do not change the local-only decision for the supplied screenshot. [Gemini key instructions](https://ai.google.dev/gemini-api/docs/api-key) · [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) · [Gemini unpaid terms](https://ai.google.dev/gemini-api/terms)

### Smaller local fallback configuration

The public SmolVLM-256M ONNX file manifest lists an INT8 token embedding (28.39 MB), a Q4 decoder (86.56 MB), and a Q4 vision encoder (63.78 MB). Those three components total about **179 MB** before runtime and configuration, compared with about 264 MB for the earlier all-Q4 selection. The embedding remains larger in that Q4 export. This is a manifest-based alternative for future local testing. Mixed-dtype runtime compatibility, latency, and actual recap accuracy have not been measured. [Model files](https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct/tree/main/onnx)
