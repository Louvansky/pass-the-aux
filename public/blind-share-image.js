'use strict';

function fitResultsLine(context, text, maxWidth) {
  if (context.measureText(text).width <= maxWidth) return text;
  const letters = Array.from(text);
  while (letters.length && context.measureText(`${letters.join('')}…`).width > maxWidth) letters.pop();
  return `${letters.join('')}…`;
}

function resultsImageLines(context, text, maxWidth, count) {
  const words = text.trim().split(/\s+/);
  const lines = [];
  let line = '';
  while (words.length && lines.length < count) {
    const next = words[0];
    const candidate = line ? `${line} ${next}` : next;
    if (lines.length === count - 1) {
      lines.push(fitResultsLine(context, [line, ...words].filter(Boolean).join(' '), maxWidth));
      return lines;
    }
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(fitResultsLine(context, line, maxWidth));
      line = '';
    } else {
      line = candidate;
      words.shift();
    }
  }
  if (line) lines.push(fitResultsLine(context, line, maxWidth));
  return lines;
}

function blindImagePreview(game, player, index, status) {
  const panel = document.createElement('div');
  panel.className = 'result-share-preview';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Ranking poster preview for ${player.name}`);
  const label = textElement('label', 'Image format ');
  const format = document.createElement('select');
  format.append(new Option('Story · 9:16', 'story'), new Option('Square · 1:1', 'square'));
  label.append(format);
  const winner = (game.blindTurns[index].regret?.ideal ?? game.rankings[index])[0];
  const source = rankingArtworkSource(winner);
  let artwork;
  const paint = () => drawBlindPoster(canvas, format.value, game, player, artwork);
  const download = gameButton('Download Results Image', () => {
    const filename = `pass-the-aux-${format.value}.png`;
    const save = blob => {
      if (!blob) {
        status.textContent = 'Could not create the results image. Try copying the ranking.';
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = 'Results image downloaded.';
    };
    try {
      canvas.toBlob(save, 'image/png');
    } catch {
      artwork = undefined;
      paint();
      canvas.toBlob(save, 'image/png');
    }
  });
  panel.append(label, canvas, download);
  format.addEventListener('change', paint);
  paint();
  if (source) {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (!panel.isConnected) return;
      artwork = image;
      paint();
    };
    image.src = source;
  }
  return panel;
}

function drawBlindPoster(canvas, format, game, player, artwork) {
  const square = format === 'square';
  canvas.width = 1080;
  canvas.height = square ? 1080 : 1920;
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const { height } = canvas;
  const regret = player.regret;
  const gold = '#ffd683';
  const gradient = pen.createLinearGradient(0, 0, 1080, height);
  gradient.addColorStop(0, '#351263');
  gradient.addColorStop(.52, '#190c2b');
  gradient.addColorStop(1, '#090512');
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, 1080, height);
  pen.fillStyle = gold;
  pen.fillRect(48, 47, 984, 3);
  pen.fillRect(48, height - 110, 984, 3);

  function line(value, x, y, size, color = '#f8edff', width = 970) {
    pen.font = `800 ${size}px system-ui, sans-serif`;
    pen.fillStyle = color;
    pen.fillText(value, x, y, width);
  }

  const artSize = square ? 252 : 480;
  const ax = 1030 - artSize;
  const ay = square ? 84 : 120;
  pen.save();
  pen.beginPath();
  pen.roundRect(ax, ay, artSize, artSize, 20);
  pen.clip();
  if (artwork) {
    const size = Math.min(artwork.naturalWidth, artwork.naturalHeight);
    pen.drawImage(artwork, (artwork.naturalWidth - size) / 2, (artwork.naturalHeight - size) / 2,
      size, size, ax, ay, artSize, artSize);
  } else {
    pen.fillStyle = '#68359c';
    pen.fillRect(ax, ay, artSize, artSize);
    for (let i = 1; i <= 11; i++) {
      pen.beginPath();
      pen.arc(ax + artSize / 2, ay + artSize / 2, artSize * i / 25, 0, Math.PI * 2);
      pen.strokeStyle = i % 2 ? '#b579db' : '#2a1343';
      pen.lineWidth = 5;
      pen.stroke();
    }
    pen.beginPath();
    pen.arc(ax + artSize / 2, ay + artSize / 2, artSize / 10, 0, Math.PI * 2);
    pen.fillStyle = gold;
    pen.fill();
  }
  pen.restore();

  const copyWidth = ax - 78;
  line('PASS THE AUX', 52, 105, 37, gold, copyWidth);
  line(player.name, 52, 163, 52, '#fff1ff', copyWidth);
  line(`Blind Rankings · ${game.variant}`, 52, 203, 26, '#d8adff', copyWidth);
  pen.font = '800 28px system-ui, sans-serif';
  resultsImageLines(pen, game.challenge, copyWidth, square ? 2 : 3)
    .forEach((value, i) => line(value, 52, 242 + i * 32, 28, '#f6e8ff', copyWidth));
  if (regret) {
    line(`${regret.score}%`, 52, square ? 339 : 413, square ? 57 : 90, gold, copyWidth);
    line('RANKING REGRET', square ? 258 : 52, square ? 333 : 451, square ? 20 : 27, '#e5c0ff', copyWidth);
  }
  const winner = (regret?.idealRanking ?? player.ranking)[0];
  line(`#1  ${winner}`, 52, square ? 397 : 665, square ? 47 : 62, gold);

  const rankings = regret ? [player.ranking, regret.idealRanking] : [player.ranking];
  const top = square ? 449 : 735;
  const rowHeight = Math.min(square ? 56 : 116, Math.floor((square ? 365 : 842) / player.ranking.length));
  const columns = rankings.length;
  const width = columns === 2 ? 476 : 976;
  rankings.forEach((ranking, column) => {
    const x = 52 + column * 500;
    line(column ? 'IDEAL RANKING' : 'ORIGINAL RANKING', x, top, 25, '#d8adff', width);
    ranking.forEach((item, i) => {
      const rowTop = top + 12 + i * rowHeight;
      const y = rowTop + rowHeight / 2 + 7;
      pen.fillStyle = i === 0 ? '#ffd68326' : '#ffffff08';
      pen.fillRect(x, rowTop, width, rowHeight - 3);
      line(String(i + 1).padStart(2, '0'), x + 6, y, 21, gold, 45);
      line(item, x + 45, y, square ? 22 : 27, '#f8edff', width - 52);
    });
  });
  const awardTop = Math.min(height - 185, top + 52 + player.ranking.length * rowHeight);
  if (player.awards.length) line('TROPHIES EARNED', 52, awardTop - 23, 19, '#d8adff');
  for (const [index, award] of player.awards.entries()) {
    const columns = 3;
    line(`◆ ${award}`, 52 + index % columns * 328, awardTop + Math.floor(index / columns) * 21,
      20, gold, 316);
  }
  line('Think you have better taste?', 52, height - 57, 31);
  line('pass-the-aux-delta.vercel.app', 52, height - 22, 22, '#d8adff');
}
