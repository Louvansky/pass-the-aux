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

  function ruledChart(image) {
    const sample = document.createElement('canvas');
    const factor = Math.min(1, Math.sqrt(8000000 / (image.naturalWidth * image.naturalHeight)));
    const w = sample.width = Math.round(image.naturalWidth * factor);
    const h = sample.height = Math.round(image.naturalHeight * factor);
    if (w < 300 || h < 250) return null;
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    sample.width = sample.height = 0;
    const light = (x, y) => {
      const i = (y * w + x) * 4;
      return (data[i] + data[i + 1] * 2 + data[i + 2]) / 4;
    };
    const rules = [];
    for (let y = 2; y < h - 2; y++) {
      let start = -1;
      let end = -1;
      for (let x = 0; x < w; x += Math.max(2, Math.round(w / 450))) {
        const value = light(x, y);
        const before = light(x, y - 2) - value;
        const after = light(x, y + 2) - value;
        if (Math.abs(before) >= 5 && Math.abs(after) >= 5 && before * after > 0) {
          if (start < 0) start = x;
          end = x;
        } else if (end - start < w * .42) {
          start = end = -1;
        }
      }
      if (start >= 0 && end - start >= w * .42 && (!rules.length || y - rules.at(-1).y > 3)) {
        rules.push({ start, end, y });
      }
    }
    let best = [];
    for (let i = 1; i < rules.length; i++) {
      const first = rules[i - 1];
      const gap = rules[i].y - first.y;
      if (gap < 12 || gap > h / 4) continue;
      const group = [first, rules[i]];
      for (const rule of rules.slice(i + 1)) {
        const delta = rule.y - group.at(-1).y;
        if (delta > gap * 2.14) break;
        const steps = Math.round(delta / gap);
        if (steps >= 1 && Math.abs(delta - gap * steps) < gap * .14 &&
            Math.abs(rule.start - first.start) < gap * .45) group.push(rule);
      }
      if (group.length > best.length) best = group;
    }
    if (best.length < 5) return null;
    const gaps = best.slice(1).map((rule, i) => rule.y - best[i].y).sort((a, b) => a - b);
    const gap = gaps[Math.floor(gaps.length / 2)];
    const left = Math.max(0, best[0].start - gap * .45);
    const top = Math.max(0, best[0].y - gap * 1.05);
    const bottom = Math.min(h, best.at(-1).y + gap * 1.85);
    const occupied = new Uint8Array(w);
    for (const { y, end } of best) {
      const background = light(Math.floor(end - gap), Math.min(h - 1, Math.round(y + gap * .34)));
      for (let x = Math.floor(left); x < end; x += 2) {
        for (let offset = .12; offset < .72; offset += .045) {
          if (Math.abs(light(x, Math.floor(y + gap * offset)) - background) > 49) {
            occupied[x] = 1;
            break;
          }
        }
      }
    }
    let right = Math.floor(left);
    for (let x = right; x < w; x++) {
      if (occupied[x]) right = x;
      if (right > left + gap * 2 && x - right > gap * 1.05) break;
    }
    if (right < left + gap * 2) return null;
    // The first repeated gap after the dense artwork strip preserves the rank column.
    let artworkEnd = best[0].start;
    for (let x = artworkEnd; x < best[0].start + gap; x += 2) {
      if (occupied[x] || occupied[x - 1]) artworkEnd = x;
      else if (x - artworkEnd > gap * .11) break;
    }
    const textLeft = artworkEnd > best[0].start + gap * .3 ? artworkEnd + gap * .06 : left;
    const textRight = Math.min(w, right + gap * .57);
    const badges = [];
    // Filled badges occupy a nearly square patch, unlike the thin strokes in chart text.
    for (let rowY = best[0].y; rowY + gap * .55 < bottom; rowY += gap) {
      for (let y = Math.round(rowY + gap * .15); y < rowY + gap * .43; y++) {
        for (let x = Math.ceil(textLeft); x < textRight; x++) {
          const color = light(x, y);
          if (color < 65 || color > 190) continue;
          let end = x + 1;
          while (end < textRight && Math.abs(light(end, y) - color) < 4) end++;
          const side = end - x;
          if (side >= gap * .105 && side <= gap * .22) {
            const middle = Math.floor(y + side * .55);
            const base = Math.floor(y + side * .78);
            if ([x + 1, end - 2].every(edge => Math.abs(light(edge, middle) - color) < 6 &&
                Math.abs(light(edge, base) - color) < 6) && !badges.some(box => Math.abs(box[0] - x) < side && Math.abs(box[1] - y) < side)) {
              badges.push([x, y, side]);
            }
          }
          x = end - 1;
        }
      }
    }
    return {
      bounds: [textLeft / w, top / h, textRight / w, bottom / h],
      header: [left / w, best[0].y / h],
      badges: badges.map(([x, y, side]) => [x / w, y / h, side / w]),
      rowFloor: best.length - 1,
    };
  }

  async function imageData(file, rotation, inset, region, automatic = false) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth * image.naturalHeight > 28000000) throw new Error('Choose an image under 28 megapixels.');
      const crop = inset / 100;
      const chart = automatic && !rotation && !inset && !region ? ruledChart(image) : null;
      const [x, y, right, bottom] = region ?? chart?.bounds ?? [crop, crop, 1 - crop, 1 - crop];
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
      if (chart) {
        const [headerLeft, headerBottom] = chart.header;
        const headerHeight = Math.round(headerBottom * image.naturalHeight) - padY;
        context.drawImage(image, Math.round(headerLeft * image.naturalWidth), padY, width, headerHeight,
          -w / 2, -h / 2, w, Math.round(headerHeight * scale));
        for (const [badgeX, badgeY, size] of chart.badges) {
          const dx = (badgeX * image.naturalWidth - padX) * scale;
          const dy = (badgeY * image.naturalHeight - padY) * scale;
          const side = size * image.naturalWidth * scale;
          const pixel = context.getImageData(w - 2, Math.floor(dy), 1, 1).data;
          context.fillStyle = `rgb(${pixel[0]} ${pixel[1]} ${pixel[2]})`;
          context.fillRect(dx - w / 2 - side * .42, dy - h / 2 - side * .35, side * 2.1, side * 1.9);
        }
        canvas.chartRowFloor = chart.rowFloor;
      }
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
    async function pass(image, mode, prefix = '', ruled = false) {
      await worker.setParameters({ tessedit_pageseg_mode: mode, user_defined_dpi: '220' });
      const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
      const content = ruled ? data.text.replace(/^[\p{P}\p{S}\p{L}]\s+(?=(?:your )?top (?:artists|songs|tracks|albums)\b)/gimu, '') : data.text;
      const text = prefix + content;
      const detected = AuxDNAScreenshots.getLayout(text, options.layout);
      const layout = detected === 'generic' && fallback && options.layout === 'auto' ? options.layoutHint : detected;
      return { parsed: AuxDNAScreenshots.parse(text, fallback, { ...options, layout, ocr: true, structuredChart: ruled }),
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
      if (canvas.chartRowFloor) {
        const chart = await pass(scratch, '6', '', true);
        const hasStats = row => row.minutes !== undefined || row.plays !== undefined;
        const verified = result => result.parsed.rows.filter(row => hasStats(row) &&
          (row.kind === 'artist' || row.artist));
        const selected = verified(chart).length >= canvas.chartRowFloor * .8 ? chart :
          await pass(scratch, '11', '', true);
        if (verified(selected).length >= canvas.chartRowFloor * .6 &&
            (fallback || selected.text.split('\n').some(line => AuxDNAScreenshots.section.test(line.trim())))) {
          const rows = selected.parsed.rows.filter(row => row.rank || hasStats(row));
          const incomplete = rows.length < canvas.chartRowFloor || rows.some((row, i) =>
            !row.rank || !hasStats(row) || i && row.rank !== rows[i - 1].rank + 1);
          return { ...selected, parsed: { ...selected.parsed, rows }, automatic: true, incomplete };
        }
        return selected.parsed.rows.length && verified(selected).length >= 3 ?
          { ...selected, parsed: { ...selected.parsed, rows: verified(selected) }, incomplete: true } : null;
      }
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

  async function readImage(worker, file, rotation, inset, region, fallback, options) {
    const canvas = await imageData(file, rotation, inset, region, true);
    try {
      const result = await recognize(worker, canvas, fallback, options);
      if (result) {
        if (!region && !inset && !result.automatic && result.confidence < 60 && result.parsed.rows.length) {
          return {
            ...result,
            incomplete: true,
            parsed: { ...result.parsed, rows: [], notices: ['The layout was too unclear to separate music from artwork.'] },
          };
        }
        return result;
      }
    } finally { canvas.width = canvas.height = 0; }
    // A detected list that fails validation may include adjacent UI text in an
    // unrestricted read. Ask for the chart area before adding anything to review.
    return { parsed: { rows: [], notices: ['The detected chart could not be read reliably.'] }, confidence: 0, incomplete: true };
  }

  function panel(receive, profileContext) {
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
    const files = textElement('p', 'Choose up to 30 screenshots or paste a screenshot here.');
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
    const limit = 30;
    let jobs = [];
    const regions = new Map();
    const crop = cropSelector(index => jobs[index]?.file, regions);
    const importedAreas = new Set();
    const summary = document.createElement('section');
    summary.className = 'dna-ocr-summary dna-stack';
    summary.hidden = true;
    summary.setAttribute('aria-label', 'Screenshot import summary');
    let busy = false;
    let notQueued = 0;
    let continuation;

    function summarize() {
      root.dataset.pending = String(busy || jobs.some(job => job.state === 'waiting'));
      root.setAttribute('aria-busy', String(busy));
      summary.hidden = !jobs.length;
      if (!jobs.length) return;
      const list = document.createElement('dl');
      const count = (label, value) => list.append(textElement('dt', label), textElement('dd', String(value)));
      const sum = key => jobs.reduce((n, job) => n + (job[key] ?? 0), 0);
      const rows = profileContext().rows.filter(row => row.kind === 'song');
      const recaps = new Map();
      for (const row of rows) {
        if (!row.rank) continue;
        const key = row.recap ?? '';
        if (!recaps.has(key)) recaps.set(key, new Set());
        recaps.get(key).add(row.rank);
      }
      const gaps = [...recaps].flatMap(([recap, ranks]) => {
        const missing = Array.from({ length: Math.max(...ranks) }, (_, i) => i + 1).filter(rank => !ranks.has(rank));
        return missing.length ? [`${recaps.size > 1 && recap ? recap + ' · ' : ''}${missing.join(', ')}`] : [];
      });
      count('Screenshots selected', jobs.length + notQueued);
      count('Successfully processed', jobs.filter(job => job.state === 'done').length);
      count('Screenshots failed', jobs.filter(job => job.state === 'failed').length);
      count('Duplicate screenshots skipped', jobs.filter(job => job.state === 'duplicate').length);
      if (notQueued) count('Not queued (30-file limit)', notQueued);
      count('Songs detected', sum('songs'));
      count('Duplicate entries merged', sum('merged'));
      count('Entries rejected', sum('rejected'));
      count('Entries flagged for review during import', sum('review'));
      count('Unique song entries retained', rows.length);
      count('Missing song ranks through highest observed', gaps.join(' / ') || (recaps.size ? 'None' : 'No ranks detected'));
      const detail = document.createElement('details');
      detail.append(textElement('summary', 'Results by screenshot'));
      for (const [index, job] of jobs.entries()) {
        const line = document.createElement('div');
        line.className = 'dna-stack';
        line.append(textElement('p', `${index + 1}. ${job.file.name || 'Pasted screenshot'} · ${job.label ?? 'Waiting'}`));
        if (job.state === 'failed' && !busy && job.retryable !== false) {
          const retry = gameButton('Retry screenshot ' + (index + 1), () => read([job]));
          line.append(retry);
        }
        detail.append(line);
      }
      detail.open = summary.querySelector('details')?.open ?? false;
      summary.replaceChildren(textElement('h3', 'Screenshot import summary'), list, detail);
    }

    function queue(entries) {
      if (busy || !entries.length) return;
      const available = entries.slice(0, limit - jobs.length);
      notQueued += entries.length - available.length;
      jobs.push(...available.map(file => ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) &&
        file.size > 0 && file.size <= 12 * 1024 * 1024 ? { file, state: 'waiting' } :
        { file, state: 'failed', retryable: false, label: 'Unsupported, empty or above 12 MB' }));
      files.textContent = `${jobs.length} of ${limit} screenshot slots used.`;
      if (available.length < entries.length) status.textContent = 'Some screenshots were not queued. Clear the read queue to add another batch.';
      else status.textContent = '';
      scan.disabled = !jobs.some(job => job.state === 'waiting');
      crop.update(jobs.map(job => job.file));
      summarize();
    }
    picker.addEventListener('change', () => { queue([...picker.files]); picker.value = ''; });
    root.addEventListener('paste', event => {
      const images = [...(event.clipboardData?.files ?? [])].filter(file => file.type.startsWith('image/'));
      if (images.length) { event.preventDefault(); queue(images); }
    });

    async function read(batch) {
      if (busy || !batch.length) return;
      busy = true;
      summarize();
      picker.disabled = scan.disabled = clear.disabled = true;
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
      const deferred = [];
      const layoutFor = source => ({ 'Apple Music Replay': 'apple', 'Spotify Wrapped': 'spotify', 'YouTube Music Recap': 'youtube' })[source];

      async function readOne(job, secondPass = false) {
        const index = jobs.indexOf(job) + 1;
        status.textContent = `Reading screenshot ${index} of ${jobs.length}…`;
        try {
          const { file } = job;
          const hash = job.hash ??= Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))).join(',');
          const region = crops.get(file);
          const area = [hash, region?.join(',') ?? edgeInset].join('/');
          if (importedAreas.has(area)) {
            Object.assign(job, { state: 'duplicate', label: 'Duplicate screenshot area skipped' });
            return;
          }
          const context = profileContext();
          const hint = continuation ?? context;
          const result = await readImage(worker, file, rotationAngle, edgeInset, region, fallback ?? hint.kind,
            { ...options, layoutHint: layoutFor(hint.source) });
          const { parsed, confidence } = result;
          if (!parsed.rows.length && parsed.minutes === undefined && parsed.plays === undefined) {
            if (!secondPass && !fallback && !hint.kind) deferred.push(job);
            Object.assign(job, { state: 'failed', label: 'No readable entries. Choose a list type or crop the screenshot, then retry.' });
            return;
          }
          if (!root.isConnected) return;
          const needsReview = result.incomplete || confidence < 75 || parsed.rows.some(row =>
            (parsed.ranked && !row.rank) || (row.kind !== 'artist' && !row.artist));
          const kinds = new Set(parsed.rows.map(row => row.kind));
          const seenSource = parsed.source ?? hint.source;
          const seenPeriod = parsed.period ?? (seenSource === hint.source ? hint.period : undefined);
          if (kinds.size === 1) continuation = { kind: parsed.rows[0].kind, source: seenSource, period: seenPeriod };
          else if (kinds.size > 1) continuation = undefined;
          // A shared platform and period permits merging across overlapping pages.
          // Unknown periods remain separate unless the screenshot bytes are identical.
          const recap = seenSource && seenPeriod ? `${seenSource} / ${seenPeriod}`.slice(0, 100) : job.scope ??= crypto.randomUUID();
          const tally = receive({ ...parsed, confidence, recap,
            notices: [...parsed.notices, ...(needsReview ? ['Some details may be missing. Verify this screenshot’s entries.'] : [])] });
          Object.assign(job, {
            state: 'done', songs: parsed.rows.filter(row => row.kind === 'song').length,
            review: tally?.review ?? 0, merged: tally?.merged ?? 0, rejected: tally?.rejected ?? 0,
            label: `${parsed.rows.length} detected · ${tally?.added ?? 0} added · ${tally?.merged ?? 0} merged · ${tally?.rejected ?? 0} rejected${needsReview ? ' · check recognition' : ''}`,
          });
          if (!job.rejected) importedAreas.add(area);
        } catch (error) {
          Object.assign(job, { state: 'failed', label: error.message });
        } finally { summarize(); }
      }

      try {
        const engine = await load();
        worker = await engine.createWorker('eng', 1, {
          workerPath: assets + '/worker.min.js', corePath: assets + '/tesseract-core-lstm.wasm.js',
          langPath: assets, workerBlobURL: false, cacheMethod: 'none',
          logger: event => {
            if (event.status === 'recognizing text' && current) {
              progress.value = Math.max(progress.value, (current - 1 + event.progress) / batch.length * 100);
            }
          },
        });
        for (const job of batch) {
          if (!root.isConnected) break;
          current++;
          await readOne(job);
          progress.value = current / batch.length * 100;
        }
        if (continuation) for (const job of deferred) {
          if (!root.isConnected) break;
          await readOne(job, true);
        }
        status.textContent = 'Screenshot reading finished. Review the summary and imported entries.';
      } catch (error) {
        status.textContent = error.message || 'OCR could not finish.';
        for (const job of batch) {
          if (job.state === 'waiting') Object.assign(job, { state: 'failed', label: 'OCR could not start. Retry this screenshot.' });
        }
      } finally {
        if (worker) await worker.terminate();
        busy = false;
        picker.disabled = clear.disabled = false;
        scan.disabled = !jobs.some(job => job.state === 'waiting');
        progress.hidden = true;
        summarize();
      }
    }
    const scan = gameButton('Read screenshots', () => read(jobs.filter(job => job.state === 'waiting')));
    scan.disabled = true;
    const clear = gameButton('Clear selected screenshots', () => {
      jobs = [];
      notQueued = 0;
      regions.clear();
      crop.update([]);
      scan.disabled = true;
      status.textContent = 'Screenshot queue cleared. Imported music is still in the profile.';
      files.textContent = 'Choose up to 30 screenshots or paste a screenshot here.';
      summarize();
    });
    const options = document.createElement('div');
    options.className = 'dna-actions';
    options.append(layout, list, rotation, inset, contrastLabel);
    root.append(picker, files, textElement('p', 'Chart areas are detected automatically. Use Select a text area if a preview misses details.'),
      options, crop.root, scan, clear, progress, status, summary);
    return root;
  }
  return { panel };
})();
