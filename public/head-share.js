'use strict';

function drawChampionshipPoster(canvas, square, game, result, name, artwork) {
  canvas.width = 1080;
  canvas.height = square ? 1080 : 1920;
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const gold = '#ffda90';
  const background = pen.createLinearGradient(0, 0, 1080, canvas.height);
  background.addColorStop(0, '#351751');
  background.addColorStop(.56, '#511724');
  background.addColorStop(1, '#120b1b');
  pen.fillStyle = background;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  function line(text, x, y, size, color = '#fff2f8', width = 964) {
    pen.font = `850 ${size}px system-ui, sans-serif`;
    pen.fillStyle = color;
    pen.fillText(text, x, y, width);
  }

  const picture = square ? 218 : 420;
  const x = 1022 - picture;
  const y = square ? 102 : 155;
  pen.save();
  pen.beginPath();
  pen.roundRect(x, y, picture, picture, 18);
  pen.clip();
  if (artwork) {
    const crop = Math.min(artwork.naturalWidth, artwork.naturalHeight);
    pen.drawImage(artwork, (artwork.naturalWidth - crop) / 2, (artwork.naturalHeight - crop) / 2,
      crop, crop, x, y, picture, picture);
  } else {
    pen.fillStyle = '#281438';
    pen.fillRect(x, y, picture, picture);
    pen.strokeStyle = '#d89bff';
    for (let radius = picture * .20; radius <= picture * .46; radius += picture * .055) {
      pen.beginPath();
      pen.arc(x + picture / 2, y + picture / 2, radius, 0, Math.PI * 2);
      pen.stroke();
    }
    line('♛', x + picture * .36, y + picture * .59, picture * .31, gold);
  }
  pen.restore();
  line('♛  PASS THE AUX', 58, 80, 34, gold);
  line(game.headVariant.toUpperCase(), 58, 130, 25, '#dfb5ff');
  line(result.title ?? result.headline, 58, square ? 199 : 230, square ? 35 : 43, gold, x - 76);
  line(headItemLabel(result.champion), 58, square ? 262 : 352, square ? 50 : 67, '#fff4f8', x - 76);
  line(`${name} · ${result.wins}–${result.losses} record · Best streak ${result.longest}`, 58, square ? 307 : 415, 27, '#f4cbf0', x - 76);
  const offset = square ? 365 : 620;
  line(game.challenge, 58, offset, square ? 28 : 40);
  line('ROAD TO THE CROWN', 58, offset + 65, 27, gold);
  const rowHeight = square ? 38 : 65;
  const twoColumns = result.path.length > (square ? 10 : 16);
  const columns = twoColumns ? Math.ceil(result.path.length / 2) : result.path.length;
  result.path.forEach((item, i) => {
    const column = Math.floor(i / columns);
    const row = i % columns;
    line(`${String(i + 1).padStart(2, '0')}   ${headItemLabel(item)}`, 58 + column * 491,
      offset + 105 + row * rowHeight, square ? 24 : 31, '#fff2f8', twoColumns ? 467 : 964);
  });
  line('Think you can take the crown?', 58, canvas.height - 70, 31, gold);
  line('pass-the-aux-delta.vercel.app', 58, canvas.height - 30, 22, '#e5b9f2');
}

function championshipShare(game, result, name, status) {
  const panel = document.createElement('details');
  panel.className = 'result-share-menu';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', `Championship poster for ${name}`);
  canvas.setAttribute('role', 'img');
  const label = textElement('label', 'Image format ');
  const format = document.createElement('select');
  format.append(new Option('Story · 9:16', 'story'), new Option('Square · 1:1', 'square'));
  label.append(format);
  const controls = document.createElement('div');
  controls.className = 'result-share-preview';
  let artwork;
  const paint = () => drawChampionshipPoster(canvas, format.value === 'square', game, result, name, artwork);
  const download = gameButton('Download Championship Image', () => {
    const filename = `pass-the-aux-champion-${format.value}.png`;
    const save = blob => {
      if (!blob) {
        status.textContent = 'Could not create the championship image.';
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = 'Championship image downloaded.';
    };
    try {
      canvas.toBlob(save, 'image/png');
    } catch {
      artwork = undefined;
      paint();
      canvas.toBlob(save, 'image/png');
    }
  });
  controls.append(label, canvas, download);
  panel.append(textElement('summary', 'Share Championship'), controls);
  format.addEventListener('change', paint);
  panel.addEventListener('toggle', () => {
    if (!panel.open || panel.dataset.initialized) return;
    panel.dataset.initialized = 'true';
    paint();
    const source = rankingArtworkSource(result.champion);
    if (!source) return;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (!panel.isConnected) return;
      artwork = image;
      paint();
    };
    image.src = source;
  });
  return panel;
}
