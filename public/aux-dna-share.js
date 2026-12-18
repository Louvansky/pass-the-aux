'use strict';

const AuxDNAShare = (() => {
  const site = 'https://pass-the-aux-delta.vercel.app';
  const palettes = {
    violet: ['#27133d', '#804fca', '#ecb6ff'], rose: ['#37182c', '#a63c72', '#ffbbda'],
    gold: ['#38200e', '#9b5826', '#ffe0a2'], teal: ['#0c302e', '#23736d', '#abffe7'],
    street: ['#1a1516', '#86412e', '#ffc69e'], midnight: ['#141730', '#565995', '#dad0ff'],
    summer: ['#103735', '#c35d1d', '#ffe28c'], mixtape: ['#242919', '#66703a', '#e6efac'],
    soul: ['#30201c', '#934d61', '#ffcfbc'], luxury: ['#201c13', '#97703a', '#f9e0a6'],
  };
  function loadArtwork(url) {
    if (!url) return Promise.resolve(null);
    let source;
    try { source = new URL(url, location.href); } catch { return Promise.resolve(null); }
    if (source.protocol !== 'https:' && source.origin !== location.origin) return Promise.resolve(null);
    return new Promise(resolve => {
      const image = new Image();
      const finish = value => {
        clearTimeout(timer);
        image.onload = image.onerror = null;
        resolve(value);
      };
      const timer = setTimeout(() => finish(null), 1800);
      image.crossOrigin = 'anonymous';
      image.onload = () => finish(image.naturalWidth ? image : null);
      image.onerror = () => finish(null);
      image.src = source.href;
    });
  }

  function identityPoster(canvas, card, includeName, includeDetails, images) {
    const ctx = canvas.getContext('2d');
    const [dark, glow, accent] = palettes[card.theme] ?? palettes.violet;
    const portrait = canvas.height === 1920;
    const vertical = portrait ? 1.65 : 1;
    const footer = canvas.height - 52;
    const wash = ctx.createLinearGradient(0, 0, 1080, canvas.height);
    wash.addColorStop(0, glow);
    wash.addColorStop(.38, dark);
    wash.addColorStop(1, '#101017');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1080, canvas.height);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, 1020, canvas.height - 60);
    ctx.save();
    ctx.globalAlpha = .19;
    for (let offset = 0; offset < 11; offset++) {
      ctx.beginPath();
      ctx.arc(925, 230 * vertical, 86 + offset * 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    function line(value, x, y, size, width, color = '#fff9f1', family = 'system-ui') {
      ctx.font = `800 ${size}px ${family}`;
      ctx.fillStyle = color;
      ctx.fillText(value, x, y, width);
    }

    function block(value, x, y, size, width, maxLines, color, family) {
      ctx.font = `800 ${size}px ${family ?? 'system-ui'}`;
      const lines = [];
      let current = '';
      for (const word of value.split(/\s+/)) {
        const combined = current ? current + ' ' + word : word;
        if (current && ctx.measureText(combined).width > width) { lines.push(current); current = word; }
        else current = combined;
      }
      if (current) lines.push(current);
      lines.slice(0, maxLines).forEach((piece, index) => {
        line(index === maxLines - 1 && lines.length > maxLines ? piece + '…' : piece,
          x, y + index * (size + 7), size, width, color, family);
      });
    }

    line('PASS THE AUX / AUX DNA', 64, 87, 30, 620, accent);
    line(card.sample ? 'DEMO EDITION' : 'LISTENER EDITION', 760, 87, 24, 254, accent);
    if (includeName) line(card.nickname, 65, 135 * vertical, 34, 670, accent);
    block(card.title, 60, 215 * vertical, portrait ? 111 : 91, 760, 2, '#fff9f1', 'Georgia');
    if (includeDetails && card.score != null) {
      line(String(card.score), 827, 231 * vertical, 125, 183, accent);
      line('OUT OF 100', 834, 270 * vertical, 24, 171, accent);
    }
    line(card.subtitle.toUpperCase(), 65, 341 * vertical, 28, 860, accent);

    const featured = includeDetails ? card.artists : [];
    const artY = 374 * vertical;
    const artSize = portrait ? 420 : 218;
    if (featured.length) {
      featured.forEach((artist, i) => {
        const x = 65 + i * 321;
        const image = images[i];
        ctx.fillStyle = i % 2 ? glow : dark;
        ctx.fillRect(x, artY, 308, artSize);
        if (image) {
          const ratio = 308 / artSize;
          const w = Math.min(image.width, image.height * ratio);
          const h = w / ratio;
          ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, x, artY, 308, artSize);
        } else {
          line(artist.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase(),
            x + 20, artY + artSize * .68, 118, 270, accent, 'Georgia');
        }
        ctx.fillStyle = '#100e18';
        ctx.fillRect(x, artY + artSize - 64, 308, 64);
        block(artist.name, x + 12, artY + artSize - 38, 25, 284, 2, '#fff9f1');
      });
    } else {
      ctx.fillStyle = glow;
      ctx.fillRect(65, artY, 950, artSize);
      line('AUX DNA', 91, artY + artSize * .67, 138, 870, accent, 'Georgia');
    }

    const info = includeDetails ? card.features : card.publicFeatures;
    const infoY = artY + artSize + (portrait ? 77 : 45);
    info.forEach(({ label, value }, i) => {
      const x = 65 + (i % 2) * 481;
      const y = infoY + Math.floor(i / 2) * (portrait ? 258 : 138);
      ctx.fillStyle = accent;
      ctx.fillRect(x, y - 12, 40, 3);
      line(label.toUpperCase(), x, y + 20, 21, 450, accent);
      block(value, x, y + 56, portrait ? 41 : 29, 447, portrait ? 4 : 3, '#fff9f1');
    });
    ctx.save();
    ctx.globalAlpha = .33;
    for (let bar = 0; bar < 42; bar++) {
      const height = 7 + Math.abs(Math.sin(bar * .86) * Math.cos(bar * .18)) * (portrait ? 35 : 17);
      ctx.fillStyle = bar % 2 ? accent : glow;
      ctx.fillRect(64 + bar * 23, footer - 46 - height, 12, height);
    }
    ctx.restore();
    line(site.replace('https://', ''), 64, footer, 24, 780, accent);
  }

  function control(card) {
    const details = document.createElement('details');
    details.className = 'dna-panel dna-fold';
    const summary = textElement('summary', card.label ?? 'Share card');
    const preview = document.createElement('canvas');
    preview.setAttribute('role', 'img');
    preview.setAttribute('aria-label', 'Share graphic preview');
    preview.hidden = true;
    const status = textElement('p', '');
    status.setAttribute('role', 'status');
    const textVersion = document.createElement('textarea');
    textVersion.readOnly = true;
    textVersion.hidden = true;
    textVersion.setAttribute('aria-label', 'Shareable text');
    const size = document.createElement('select');
    size.setAttribute('aria-label', 'Share graphic format');
    size.append(new Option('Square', 'square'), new Option('Portrait', 'vertical'));

    function toggle(label) {
      const field = document.createElement('label');
      field.className = 'dna-field';
      const checked = document.createElement('input');
      checked.type = 'checkbox';
      field.append(checked, textElement('span', label));
      return { field, checked };
    }
    const name = toggle('Include my nickname');
    const stats = toggle('Include selected listening details');
    const rowContent = () => [
      ...(card.sample ? ['Fictional demo'] : []),
      ...(stats.checked.checked ? card.privateRows ?? [] : []),
      ...(stats.checked.checked && card.replacePublicRows ? [] : card.rows),
    ];
    const score = () => card.score != null && (!card.privateScore || stats.checked.checked) ? card.score + '/100' : '';
    function updateText() {
      textVersion.value = ['PASS THE AUX / AUX DNA', name.checked.checked ? card.nickname : '', card.title, card.subtitle,
        score(), ...rowContent(), site].filter(Boolean).join('\n');
    }
    let currentDraw = 0;
    let posterSettings;
    let artworkImages;
    async function draw() {
      updateText();
      const version = ++currentDraw;
      if (card.artists) {
        const includeDetails = stats.checked.checked;
        const includeName = name.checked.checked;
        const portrait = size.value === 'vertical';
        const settings = [portrait, includeName, includeDetails].join('/');
        if (settings === posterSettings) return true;
        if (includeDetails) artworkImages ??= Promise.all(card.artists.map(item => loadArtwork(item.artwork)));
        const images = includeDetails ? await artworkImages : [];
        if (version !== currentDraw) return false;
        preview.width = 1080;
        preview.height = portrait ? 1920 : 1080;
        identityPoster(preview, card, includeName, includeDetails, images);
        posterSettings = settings;
        preview.hidden = false;
        return true;
      }
      const context = preview.getContext('2d');
      if (!context) throw new Error('Image export is unavailable.');
      preview.width = 1080;
      preview.height = size.value === 'square' ? 1080 : 1920;
      const [dark, glow, accent] = palettes[card.theme] ?? palettes.violet;
      const gradient = context.createLinearGradient(0, 0, 1080, preview.height);
      gradient.addColorStop(0, '#120d1b');
      gradient.addColorStop(.5, dark);
      gradient.addColorStop(1, '#120d1b');
      context.fillStyle = gradient;
      context.fillRect(0, 0, preview.width, preview.height);
      context.strokeStyle = glow;
      context.lineWidth = 4;
      context.strokeRect(36, 36, 1008, preview.height - 72);
      for (let i = 0; i < 14; i++) {
        context.fillStyle = i % 2 ? glow : accent;
        context.globalAlpha = .3;
        const y = Math.sin(i * .7) * 40;
        context.fillRect(630 + i * 23, 114 + y, 12, 100 - y * 2);
      }
      context.globalAlpha = 1;
      const line = (label, y, font, color = '#fff4ff') => {
        if (!label) return;
        context.fillStyle = color;
        context.font = `800 ${font}px system-ui, sans-serif`;
        context.fillText(label, 72, y, 935);
      };
      line('PASS THE AUX   /   AUX DNA', 102, 32, accent);
      line(name.checked.checked ? card.nickname : '', 172, 42, accent);
      line(card.title, 276, 88);
      line(card.subtitle, 355, 47, accent);
      line(score(), 492, 106);
      let y = 573;
      const portrait = size.value === 'vertical';
      for (const value of rowContent().slice(0, 9)) {
        const pieces = [];
        let words = '';
        context.font = '800 33px system-ui, sans-serif';
        for (const word of value.split(/\s+/)) {
          const candidate = words ? words + ' ' + word : word;
          if (words && context.measureText(candidate).width > 935) { pieces.push(words); words = word; }
          else words = candidate;
        }
        if (words) pieces.push(words);
        for (const piece of pieces) {
          if (y > preview.height - 120) break;
          line(piece, y, 33);
          y += 40;
        }
        y += portrait ? 39 : 5;
      }
      line(site.replace('https://', ''), preview.height - 65, 30, accent);
      preview.hidden = false;
      return true;
    }
    const fallback = message => {
      status.textContent = message;
      textVersion.hidden = false;
    };
    const render = gameButton('Preview graphic', async () => {
      try { if (await draw()) status.textContent = 'Preview ready.'; }
      catch { fallback('Use the text version to share.'); }
    });
    const filename = () => 'pass-the-aux-dna-' + size.value + '.png';
    const download = gameButton('Download PNG', async () => {
      try {
        if (!await draw()) return;
        const link = document.createElement('a');
        link.href = preview.toDataURL('image/png');
        link.download = filename();
        link.click();
      } catch { fallback('PNG export failed. Use the text version to share.'); }
    });
    const copy = gameButton('Copy share text', async () => {
      updateText();
      try { await navigator.clipboard.writeText(textVersion.value); status.textContent = 'Copied share text.'; }
      catch { fallback('Select and copy the share text.'); textVersion.focus(); textVersion.select(); }
    });
    const share = gameButton('Share…', async () => {
      try {
        if (!await draw()) return;
        const blob = await new Promise(resolve => preview.toBlob(resolve, 'image/png'));
        const file = blob && new File([blob], filename(), { type: 'image/png' });
        const payload = file && navigator.canShare?.({ files: [file] }) ?
          { files: [file], title: card.title } : { title: card.title, text: textVersion.value };
        await navigator.share(payload);
        status.textContent = 'Shared.';
      } catch (error) {
        if (error.name !== 'AbortError') fallback('Use Download PNG or Copy share text.');
      }
    });
    share.hidden = typeof navigator.share !== 'function';
    for (const element of [size, name.checked, stats.checked]) element.addEventListener('change', () => {
      updateText();
      if (!preview.hidden) render.click();
    });
    updateText();
    const buttons = document.createElement('div');
    buttons.className = 'dna-actions';
    buttons.append(size, render, share, download, copy);
    details.append(summary, ...(card.nickname ? [name.field] : []), ...(card.privateRows?.length || card.privateScore ? [stats.field] : []),
      buttons, preview, status, textVersion);
    return details;
  }
  return { control };
})();
