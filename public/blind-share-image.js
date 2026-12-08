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

function downloadBlindResults(challenge, player, status) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const pen = canvas.getContext('2d');
  if (!pen) {
    status.textContent = 'Image export is unavailable in this browser.';
    return;
  }
  const regret = player.regret;
  const palette = {
    emerald: ['#124837', '#8ef3c9'],
    green: ['#2e1855', '#a3efbf'],
    violet: ['#3b1266', '#d6a5ff'],
    orange: ['#651b36', '#ffaf6c'],
    crimson: ['#551254', '#ff8ab1'],
  };
  const [shade, accent] = palette[regret ? regretTheme(regret.score) : 'violet'];
  const background = pen.createLinearGradient(0, 0, 1080, 1600);
  background.addColorStop(0, '#0e071b');
  background.addColorStop(.38, shade);
  background.addColorStop(1, '#100819');
  pen.fillStyle = background;
  pen.fillRect(0, 0, 1080, 1920);

  // Draw a record graphic using canvas only. Remote images never enter the export.
  pen.save();
  pen.globalAlpha = .32;
  for (let radius = 82; radius <= 418; radius += 18) {
    pen.beginPath();
    pen.strokeStyle = '#bf79fa';
    pen.lineWidth = 3;
    pen.arc(927, 104, radius, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.restore();

  function line(value, x, y, size, color = '#f8edff', width = 952) {
    pen.font = `800 ${size}px system-ui, sans-serif`;
    pen.fillStyle = color;
    pen.fillText(fitResultsLine(pen, value, width), x, y);
  }

  line('PASS THE AUX', 64, 116, 38, '#e5bcff');
  line(player.name, 64, 205, 64);
  pen.font = '600 36px system-ui, sans-serif';
  const challengeLines = resultsImageLines(pen, challenge, 930, 3);
  challengeLines.forEach((text, index) => line(text, 64, 258 + index * 42, 32, '#e4d1f6'));

  if (regret) {
    line('RANKING REGRET', 64, 385, 26, accent);
    line(`${regret.score}%`, 64, 515, 142, '#fff0be');
    line(regretTitle(regret.score), 64, 570, 43);
  } else {
    line('THE AUX IS YOURS', 64, 515, 76, '#fff0be');
  }

  const hasIdeal = Boolean(regret);
  const rankings = hasIdeal ? [player.ranking, regret.idealRanking] : [player.ranking];
  const rowHeight = Math.min(146, Math.floor(890 / player.ranking.length));
  rankings.forEach((ranking, column) => {
    const x = 64 + column * 486;
    const width = hasIdeal ? 466 : 952;
    line(column ? 'IDEAL RANKING' : 'ORIGINAL RANKING', x, 650, 30, '#dcaaff', width);
    ranking.forEach((item, index) => {
      const y = 697 + index * rowHeight;
      pen.fillStyle = index === 0 ? '#ffcb7724' : '#130d2140';
      pen.fillRect(x - 8, y - 30, width, rowHeight - 4);
      line(String(index + 1).padStart(2, '0'), x, y, 24, index === 0 ? '#ffce72' : '#cb9deb', 45);
      pen.font = '700 25px system-ui, sans-serif';
      const wrapped = resultsImageLines(pen, item, width - 55, 2);
      wrapped.forEach((text, row) => line(text, x + 50, y + row * 24, 24, index === 0 ? '#ffebbc' : '#f8edff', width - 55));
    });
  });
  if (player.awards.length) {
    const heading = Math.min(1644, 724 + player.ranking.length * rowHeight);
    line('ACHIEVEMENTS', 64, heading, 29, '#ffce72');
    for (const [index, award] of player.awards.entries()) {
      const x = 64 + (index % 2) * 486;
      const y = heading + 44 + Math.floor(index / 2) * 39;
      line(`◆  ${award}`, x, y, 26, '#f5d99f', 466);
    }
  }

  canvas.toBlob(blob => {
    if (!blob) {
      status.textContent = 'Could not create the results image. Try copying the ranking.';
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pass-the-aux-ranking.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Results image downloaded.';
  }, 'image/png');
}
