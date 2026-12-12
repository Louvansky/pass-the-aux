'use strict';

const AuxDNAShare = (() => {
  function control(card) {
    const details = document.createElement('details');
    details.className = 'dna-panel dna-fold';
    const summary = textElement('summary', 'Share card');
    const descriptor = textElement('p', [card.title, card.subtitle, card.score === null ? 'Score unavailable' : card.score + '/100'].join(' · '));
    const preview = document.createElement('canvas');
    preview.setAttribute('role', 'img');
    preview.setAttribute('aria-label', 'Share graphic preview for ' + card.title);
    preview.hidden = true;
    const status = textElement('p', '');
    status.setAttribute('role', 'status');
    const textVersion = document.createElement('textarea');
    textVersion.readOnly = true;
    textVersion.hidden = true;
    textVersion.setAttribute('aria-label', 'Shareable text');
    textVersion.value = ['PASS THE AUX / AUX DNA', card.title, card.subtitle,
      card.score === null ? 'Score unavailable' : card.score + '/100', ...card.rows].join('\n');
    const size = document.createElement('select');
    size.setAttribute('aria-label', 'Share graphic format');
    size.append(new Option('Square', 'square'), new Option('Vertical', 'vertical'));
    function draw() {
      const context = preview.getContext('2d');
      if (!context) throw new Error('Image export is unavailable.');
      preview.width = 1080;
      preview.height = size.value === 'square' ? 1080 : 1920;
      const gradient = context.createLinearGradient(0, 0, 1080, preview.height);
      gradient.addColorStop(0, '#160f25');
      gradient.addColorStop(.6, '#402063');
      gradient.addColorStop(1, '#1b0e2c');
      context.fillStyle = gradient;
      context.fillRect(0, 0, preview.width, preview.height);
      for (let i = 0; i < 13; i++) {
        context.fillStyle = i % 2 ? '#b879ef40' : '#f0a9df40';
        context.fillRect(580 + i * 29, 145 - (i * 13 % 80), 18, 110 + (i * 17 % 170));
      }
      const line = (label, y, font, color = '#fff4ff') => {
        context.fillStyle = color;
        context.font = `800 ${font}px system-ui, sans-serif`;
        context.fillText(label, 65, y, 950);
      };
      line('PASS THE AUX   /   AUX DNA', 102, 31, '#f4b7e5');
      line(card.title, 228, 81);
      line(card.subtitle, 306, 46, '#e6c1ff');
      line(card.score === null ? 'Score unavailable' : card.score + '/100', 435, card.score === null ? 50 : 100);
      card.rows.slice(0, 10).forEach((value, i) => line(value, 517 + i * (size.value === 'square' ? 49 : 84), 31));
      preview.hidden = false;
    }
    const fallback = error => {
      status.textContent = error;
      textVersion.hidden = false;
    };
    const render = gameButton('Preview graphic', () => {
      try { draw(); status.textContent = 'Preview ready.'; }
      catch { fallback('Use the text version to share.'); }
    });
    const download = gameButton('Download PNG', () => {
      try {
        draw();
        const link = document.createElement('a');
        link.href = preview.toDataURL('image/png');
        link.download = 'pass-the-aux-dna-' + size.value + '.png';
        link.click();
      } catch { fallback('PNG export failed. Use the text version to share.'); }
    });
    const copy = gameButton('Copy share text', async () => {
      try { await navigator.clipboard.writeText(textVersion.value); status.textContent = 'Copied share text.'; }
      catch { fallback('Select and copy the share text.'); textVersion.focus(); textVersion.select(); }
    });
    size.addEventListener('change', () => { if (!preview.hidden) render.click(); });
    const buttons = document.createElement('div');
    buttons.className = 'dna-actions';
    buttons.append(size, render, download, copy);
    details.append(summary, descriptor, buttons, preview, status, textVersion);
    return details;
  }
  return { control };
})();
