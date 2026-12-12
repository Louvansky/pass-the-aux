'use strict';

const AuxDNAOcr = (() => {
  const assets = '/assets/aux-ocr/v7';
  let runtime;
  function load() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    runtime ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = assets + '/tesseract.min.js';
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => { runtime = undefined; script.remove(); reject(new Error('The local OCR runtime could not load.')); };
      document.head.append(script);
    });
    return runtime;
  }

  async function imageData(file, rotation, inset, region) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth * image.naturalHeight > 28000000) throw new Error('Choose an image under 28 megapixels.');
      const crop = inset / 100;
      const [x, y, right, bottom] = region ?? [crop, crop, 1 - crop, 1 - crop];
      const padX = Math.floor(image.naturalWidth * x);
      const padY = Math.floor(image.naturalHeight * y);
      const width = Math.max(1, Math.ceil(image.naturalWidth * right) - padX);
      const height = Math.max(1, Math.ceil(image.naturalHeight * bottom) - padY);
      const scale = Math.min(3, 2700 / Math.max(width, height), Math.sqrt(3800000 / (width * height)));
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      const flipped = Math.abs(rotation) === 90;
      const canvas = document.createElement('canvas');
      canvas.width = flipped ? h : w;
      canvas.height = flipped ? w : h;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.translate(canvas.width / 2, canvas.height / 2);
      context.rotate(rotation * Math.PI / 180);
      context.drawImage(image, padX, padY, width, height, -w / 2, -h / 2, w, h);
      return canvas;
    } finally { URL.revokeObjectURL(url); }
  }

  function cropSelector(getFile, regions) {
    const root = document.createElement('details');
    root.hidden = true;
    root.append(textElement('summary', 'Select a text area'));
    const picker = document.createElement('select');
    picker.setAttribute('aria-label', 'Screenshot to crop');
    const frame = document.createElement('div');
    frame.className = 'dna-crop-frame';
    const preview = document.createElement('img');
    preview.alt = 'Screenshot crop preview in original orientation';
    const box = document.createElement('div');
    box.hidden = true;
    frame.append(preview, box);
    const labels = ['Left edge', 'Top edge', 'Right edge', 'Bottom edge'];
    const edges = labels.map(label => {
      const field = document.createElement('label');
      const entry = Object.assign(document.createElement('input'), { type: 'number', min: 0, max: 100, step: 1 });
      field.append(label + ' (%) ', entry);
      return { field, entry };
    });
    const controls = document.createElement('div');
    controls.className = 'dna-crop-edges';
    controls.append(...edges.map(edge => edge.field));
    const status = textElement('p', '');
    status.setAttribute('role', 'status');
    const reset = gameButton('Use full screenshot', () => {
      regions.delete(getFile(Number(picker.value)));
      setBox();
    });
    root.append(textElement('p', 'Drag around one chart or stat. Leave out artwork where possible, but keep the heading, ranks and credits. You can also set the edges in percent.'), picker, frame, controls, reset, status);
    let url;
    let start;
    function setBox(temporary) {
      const region = temporary ?? regions.get(getFile(Number(picker.value)));
      box.hidden = !region;
      const [left, top, right, bottom] = region ?? [0, 0, 1, 1];
      Object.assign(box.style, { left: left * 100 + '%', top: top * 100 + '%',
        width: (right - left) * 100 + '%', height: (bottom - top) * 100 + '%' });
      edges.forEach(({ entry }, index) => { entry.value = Math.round([left, top, right, bottom][index] * 100); });
    }
    function refresh() {
      if (url) URL.revokeObjectURL(url);
      const file = getFile(Number(picker.value));
      url = root.open && file ? URL.createObjectURL(file) : undefined;
      if (!url) preview.removeAttribute('src');
      else {
        const active = url;
        function release() {
          if (url === active) URL.revokeObjectURL(active);
        }
        preview.onload = release;
        preview.onerror = release;
        preview.src = url;
      }
      status.textContent = '';
      setBox();
    }
    function store(region) {
      if (region.some(value => !Number.isFinite(value) || value < 0 || value > 1) ||
          region[2] - region[0] < .025 || region[3] - region[1] < .025) {
        status.textContent = 'Choose an area at least three percent wide and tall.';
        setBox();
        return;
      }
      regions.set(getFile(Number(picker.value)), region);
      status.textContent = 'Text area selected.';
      setBox();
    }
    for (const { entry } of edges) entry.addEventListener('change', () => {
      store(edges.map(({ entry: input }) => input.value === '' ? NaN : Number(input.value) / 100));
    });
    function point(event) {
      const { x, y, width, height } = frame.getBoundingClientRect();
      return [Math.max(0, Math.min(1, (event.clientX - x) / width)), Math.max(0, Math.min(1, (event.clientY - y) / height))];
    }
    function bounds(event) {
      const [x, y] = point(event);
      return [Math.min(x, start[0]), Math.min(y, start[1]), Math.max(x, start[0]), Math.max(y, start[1])];
    }
    frame.addEventListener('pointerdown', event => {
      if (!preview.naturalWidth || !event.isPrimary || event.button !== 0) return;
      start = point(event);
      frame.setPointerCapture(event.pointerId);
    });
    frame.addEventListener('pointermove', event => { if (start && event.isPrimary) setBox(bounds(event)); });
    frame.addEventListener('pointerup', event => {
      if (!start || !event.isPrimary) return;
      store(bounds(event));
      start = undefined;
    });
    frame.addEventListener('pointercancel', () => { start = undefined; setBox(); });
    picker.addEventListener('change', refresh);
    root.addEventListener('toggle', refresh);
    return { root, update(files) {
      const current = Number(picker.value);
      picker.replaceChildren(...files.map((file, index) => new Option(`${index + 1}. ${file.name || 'Pasted screenshot'}`, index)));
      picker.value = Math.min(current, Math.max(0, files.length - 1));
      root.hidden = !files.length;
      refresh();
    }};
  }

  function score({ parsed, confidence }) {
    const distinct = new Set(parsed.rows.map(row => `${row.kind}/${row.title.toLowerCase()}`)).size;
    const ranks = parsed.rows.filter(row => row.rank).length;
    const credits = parsed.rows.filter(row => row.artist).length;
    const rowStats = parsed.rows.filter(row => row.plays !== undefined || row.minutes !== undefined).length;
    const totals = Number(parsed.minutes !== undefined) + Number(parsed.plays !== undefined);
    const categories = new Set(parsed.rows.map(row => row.kind)).size;
    return Math.min(distinct, 20) + categories * 3 + ranks * 2 + credits + rowStats * 2 + totals * 5 + confidence / 60 -
      Math.max(0, distinct - 20) / 4;
  }

  async function recognize(worker, canvas, fallback, options) {
    async function pass(image, mode, prefix = '') {
      await worker.setParameters({ tessedit_pageseg_mode: mode, user_defined_dpi: '220' });
      const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
      const text = prefix + data.text;
      return { parsed: AuxDNAScreenshots.parse(text, fallback, { ...options, ocr: true }),
        confidence: Math.round(data.confidence), text, blocks: data.blocks };
    }
    const scratch = document.createElement('canvas');
    function draw(x, y, w, h, filter = 'none') {
      scratch.width = w;
      scratch.height = h;
      const ctx = scratch.getContext('2d');
      ctx.filter = filter;
      ctx.drawImage(canvas, x, y, w, h, 0, 0, w, h);
    }
    try {
      draw(0, 0, canvas.width, canvas.height, 'grayscale(100%)');
      const sparse = await pass(scratch, '11');
      const layout = AuxDNAScreenshots.getLayout(sparse.text, options.layout);
      const hasChart = sparse.text.split('\n').some(line => AuxDNAScreenshots.section.test(line.trim()));
      const rows = sparse.parsed.rows;
      if ((!rows.length && (sparse.parsed.minutes !== undefined || sparse.parsed.plays !== undefined)) ||
          (rows.length && rows.every(row => row.rank && (row.kind === 'artist' || row.artist)) &&
          sparse.confidence >= 85 && layout !== 'apple')) return sparse;
      const lines = sparse.blocks?.flatMap(block => block.paragraphs.flatMap(paragraph => paragraph.lines)) ?? [];
      const heading = lines.find(line => /^(?:your )?top (?:artists|songs|albums) of (?:all time|20\d{2})/i.test(line.text.trim()));
      const chartHeadings = lines.filter(line => AuxDNAScreenshots.section.test(line.text.trim()));
      const [left, right] = chartHeadings.slice().sort((a, b) => a.bbox.x0 - b.bbox.x0);
      const splitAt = left && right && right.bbox.x0 - left.bbox.x1 > canvas.width * .05 &&
        Math.abs(left.bbox.y0 - right.bbox.y0) < canvas.height * .035 ?
        Math.round((left.bbox.x1 + right.bbox.x0) / 2) : 0;
      let candidate;
      if (splitAt && (layout === 'spotify' || layout === 'youtube')) {
        draw(0, 0, splitAt, canvas.height, 'grayscale(100%)');
        const first = await pass(scratch, '6', left.text.trim() + '\n');
        draw(splitAt, 0, canvas.width - splitAt, canvas.height, 'grayscale(100%)');
        const second = await pass(scratch, '6', right.text.trim() + '\n');
        const parsed = AuxDNAScreenshots.parse(`${first.text}\n${second.text}`, fallback, { ...options, layout, ocr: true });
        candidate = { parsed, confidence: (first.confidence + second.confidence) / 2,
          text: `${first.text}\n${second.text}` };
      } else if (layout === 'apple' && heading && canvas.width / canvas.height < 1.55 &&
          heading.bbox.x0 < canvas.width * .14 && heading.bbox.y1 < canvas.height * .35) {
        const x = Math.round(canvas.width * .2);
        const y = Math.min(canvas.height - 1, heading.bbox.y1 + 2);
        draw(x, y, Math.round(canvas.width * .74), canvas.height - y, 'grayscale(100%)');
        candidate = await pass(scratch, '6', heading.text.trim() + '\n');
      } else if (options.contrast && !hasChart && sparse.confidence < 70) {
        draw(0, 0, canvas.width, canvas.height, 'grayscale(100%) contrast(1.22)');
        candidate = await pass(scratch, '11');
      } else {
        candidate = await pass(scratch, '6');
      }
      const sparseKinds = new Set(sparse.parsed.rows.map(row => row.kind));
      const candidateKinds = new Set(candidate.parsed.rows.map(row => row.kind));
      // Keep the first read when a retry misses a chart heading and reclassifies its rows.
      if ([...sparseKinds].some(kind => !candidateKinds.has(kind))) return sparse;
      candidate.confidence = Math.round(candidate.confidence);
      return score(candidate) > score(sparse) ? candidate : sparse;
    } finally { scratch.width = scratch.height = 0; }
  }

  function panel(receive) {
    const root = document.createElement('section');
    root.className = 'dna-ocr dna-stack';
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'image/png,image/jpeg,image/webp';
    picker.multiple = true;
    picker.setAttribute('aria-label', 'Select screenshots');
    const status = textElement('p', '');
    status.setAttribute('role', 'status');
    const progress = document.createElement('progress');
    progress.max = 100;
    progress.hidden = true;
    progress.setAttribute('aria-label', 'Screenshot recognition progress');
    const files = textElement('p', 'Choose up to eight screenshots or paste a screenshot here.');
    files.tabIndex = 0;
    files.setAttribute('aria-label', 'Paste screenshots here');
    const rotation = document.createElement('select');
    rotation.setAttribute('aria-label', 'Screenshot rotation');
    rotation.append(new Option('Original orientation', '0'), new Option('Rotate right', '90'),
      new Option('Rotate left', '-90'), new Option('Turn upside down', '180'));
    const inset = document.createElement('select');
    inset.setAttribute('aria-label', 'Crop screenshot edges');
    inset.append(new Option('Full screenshot', '0'), new Option('Crop outer 5%', '5'), new Option('Crop outer 12%', '12'));
    const contrast = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
    const contrastLabel = document.createElement('label');
    contrastLabel.append(contrast, ' Try contrast if text is hard to read');
    const layout = document.createElement('select');
    layout.setAttribute('aria-label', 'Screenshot layout');
    layout.append(new Option('Detect platform', 'auto'), new Option('Apple Music Replay', 'apple'),
      new Option('Spotify Wrapped', 'spotify'), new Option('YouTube Music Recap', 'youtube'), new Option('General list', 'generic'));
    const list = document.createElement('select');
    list.setAttribute('aria-label', 'Screenshot fallback list type');
    list.append(new Option('Detect from heading', ''), new Option('Artists', 'artist'), new Option('Songs', 'song'), new Option('Albums', 'album'));
    let selected = [];
    const regions = new Map();
    const crop = cropSelector(index => selected[index], regions);
    const processed = new Set();
    const importedAreas = new Set();
    let busy = false;
    function queue(entries) {
      if (busy || !entries.length) return;
      selected = [...selected, ...entries.filter(file => ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) &&
        file.size > 0 && file.size <= 12 * 1024 * 1024)].slice(0, 8);
      files.textContent = selected.length ? `${selected.length} screenshot${selected.length === 1 ? '' : 's'} ready. You can paste or pick more.` :
        'Choose PNG, JPEG, or WebP screenshots under 12 MB each.';
      status.textContent = entries.some(file => !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) ?
        'Unsupported or oversized files were skipped.' : '';
      scan.disabled = !selected.length;
      crop.update(selected);
    }
    picker.addEventListener('change', () => { queue([...picker.files]); picker.value = ''; });
    root.addEventListener('paste', event => {
      const images = [...(event.clipboardData?.files ?? [])].filter(file => file.type.startsWith('image/'));
      if (images.length) { event.preventDefault(); queue(images); }
    });
    const scan = gameButton('Read screenshots', async () => {
      if (busy || !selected.length) return;
      busy = true;
      scan.disabled = true;
      clear.disabled = true;
      progress.hidden = false;
      progress.value = 0;
      status.textContent = 'Loading the OCR model on this device…';
      const rotationAngle = Number(rotation.value);
      const edgeInset = Number(inset.value);
      const options = { layout: layout.value, contrast: contrast.checked };
      const crops = new Map(regions);
      const fallback = list.value || undefined;
      let worker;
      let current = 0;
      const warnings = [];
      try {
        const engine = await load();
        worker = await engine.createWorker('eng', 1, {
          workerPath: assets + '/worker.min.js', corePath: assets + '/tesseract-core-lstm.wasm.js',
          langPath: assets, workerBlobURL: false, cacheMethod: 'none',
          logger: event => {
            if (event.status !== 'recognizing text') return;
            progress.value = Math.max(progress.value, Math.min(100, (current - 1 + event.progress) / selected.length * 100));
          },
        });
        for (const file of selected) {
          if (!root.isConnected) break;
          current++;
          status.textContent = `Reading screenshot ${current} of ${selected.length}…`;
          try {
            const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
            const digest = Array.from(new Uint8Array(hash)).join(',');
            const region = crops.get(file);
            const area = [digest, region?.join(',') ?? edgeInset].join('/');
            const key = [area, rotationAngle, options.layout, options.contrast, fallback].join('/');
            if (processed.has(key)) { warnings.push(`Screenshot ${current} was already processed with these settings.`); continue; }
            if (importedAreas.has(area)) { warnings.push(`Screenshot ${current} already contributed this area. Edit the review or select a different area.`); continue; }
            const canvas = await imageData(file, rotationAngle, edgeInset, region);
            let result;
            try { result = await recognize(worker, canvas, fallback, options); }
            finally { canvas.width = canvas.height = 0; }
            const { parsed, confidence } = result;
            if (root.isConnected) {
              receive({ ...parsed, confidence,
                notices: [`Screenshot ${current} · OCR confidence ${confidence}%.`, ...parsed.notices] });
            }
            if (parsed.rows.length || parsed.minutes !== undefined || parsed.plays !== undefined) {
              processed.add(key);
              importedAreas.add(area);
            }
          } catch (error) { warnings.push(`Screenshot ${current}: ${error.message}`); }
          progress.value = current / selected.length * 100;
        }
        status.textContent = warnings.length ? warnings.join(' ') : 'OCR complete. Review the extracted music and listening statistics below.';
      } catch (error) {
        status.textContent = `${error.message || 'OCR could not finish.'} You can paste text or enter music manually.`;
      } finally {
        if (worker) await worker.terminate();
        busy = false;
        clear.disabled = false;
        scan.disabled = !selected.length;
        progress.hidden = true;
      }
    });
    scan.disabled = true;
    const clear = gameButton('Clear selected screenshots', () => {
      selected = [];
      regions.clear();
      crop.update(selected);
      scan.disabled = true;
      files.textContent = 'Choose up to eight screenshots or paste a screenshot here.';
    });
    const options = document.createElement('div');
    options.className = 'dna-actions';
    options.append(layout, list, rotation, inset, contrastLabel);
    root.append(picker, files, options, crop.root, scan, clear, progress, status);
    return root;
  }
  return { panel };
})();
