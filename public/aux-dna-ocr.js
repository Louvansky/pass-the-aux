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

  async function imageData(file, rotation, inset, contrast) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth * image.naturalHeight > 28000000) throw new Error('Choose an image under 28 megapixels.');
      const crop = inset / 100;
      const padX = Math.round(image.naturalWidth * crop);
      const padY = Math.round(image.naturalHeight * crop);
      const width = image.naturalWidth - 2 * padX;
      const height = image.naturalHeight - 2 * padY;
      const scale = Math.min(2, 2600 / Math.max(width, height));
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
      context.filter = contrast ? 'grayscale(100%) contrast(1.35)' : 'grayscale(100%)';
      context.drawImage(image, padX, padY, width, height, -w / 2, -h / 2, w, h);
      return canvas;
    } finally { URL.revokeObjectURL(url); }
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
    contrastLabel.append(contrast, ' Enhance text contrast');
    const list = document.createElement('select');
    list.setAttribute('aria-label', 'Screenshot fallback list type');
    list.append(new Option('Detect from heading', ''), new Option('Artists', 'artist'), new Option('Songs', 'song'), new Option('Albums', 'album'));
    let selected = [];
    const processed = new Map();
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
      const prefs = [Number(rotation.value), Number(inset.value), contrast.checked];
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
            progress.value = Math.min(100, (current - 1 + event.progress) / selected.length * 100);
          },
        });
        await worker.setParameters({ tessedit_pageseg_mode: engine.PSM.SPARSE_TEXT });
        for (const file of selected) {
          if (!root.isConnected) break;
          current++;
          status.textContent = `Reading screenshot ${current} of ${selected.length}…`;
          try {
            const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
            const digest = Array.from(new Uint8Array(hash)).join(',');
            const key = [digest, ...prefs, fallback].join('/');
            if (processed.has(key)) { warnings.push(`Screenshot ${current} was already processed with these settings.`); continue; }
            const canvas = await imageData(file, ...prefs);
            const { data } = await worker.recognize(canvas);
            canvas.width = canvas.height = 0;
            const parsed = AuxDNAScreenshots.parse(data.text, fallback);
            const confidence = Math.round(data.confidence);
            if (root.isConnected) {
              receive({ ...parsed, confidence, duplicateImage: [...processed.values()].includes(digest),
                notices: [`Screenshot ${current} · OCR confidence ${confidence}%.`, ...parsed.notices] });
            }
            if (parsed.rows.length || parsed.minutes !== undefined || parsed.plays !== undefined) processed.set(key, digest);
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
      scan.disabled = true;
      files.textContent = 'Choose up to eight screenshots or paste a screenshot here.';
    });
    const options = document.createElement('div');
    options.className = 'dna-actions';
    options.append(list, rotation, inset, contrastLabel);
    root.append(picker, files, options, scan, clear, progress, status);
    return root;
  }
  return { panel };
})();
