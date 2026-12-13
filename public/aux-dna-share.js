'use strict';

const AuxDNAShare = (() => {
  const site = 'https://pass-the-aux-delta.vercel.app';
  const palettes = {
    violet: ['#27133d', '#804fca', '#ecb6ff'], rose: ['#37182c', '#a63c72', '#ffbbda'],
    gold: ['#38200e', '#9b5826', '#ffe0a2'], teal: ['#0c302e', '#23736d', '#abffe7'],
  };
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
    function draw() {
      updateText();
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
    }
    const fallback = message => {
      status.textContent = message;
      textVersion.hidden = false;
    };
    const render = gameButton('Preview graphic', () => {
      try { draw(); status.textContent = 'Preview ready.'; }
      catch { fallback('Use the text version to share.'); }
    });
    const filename = () => 'pass-the-aux-dna-' + size.value + '.png';
    const download = gameButton('Download PNG', () => {
      try {
        draw();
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
        draw();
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
