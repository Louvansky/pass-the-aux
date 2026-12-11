'use strict';

async function drawDraftShare(canvas, format, result, isCurrent) {
  const image = await draftSharePortrait(rankingArtworkSource(result.lead));
  if (!isCurrent()) return;
  canvas.width = 1080;
  canvas.height = format === 'vertical' ? 1920 : 1080;
  const context = canvas.getContext('2d');
  const bg = context.createLinearGradient(0, 0, 1080, canvas.height);
  bg.addColorStop(0, '#100819');
  bg.addColorStop(.55, '#361863');
  bg.addColorStop(1, '#0a0711');
  context.fillStyle = bg;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#f1c982';
  context.lineWidth = 4;
  context.strokeRect(34, 34, 1012, canvas.height - 68);
  function line(value, x, y, size, width = 955, color = '#fff7ef') {
    context.font = `800 ${size}px system-ui, sans-serif`;
    context.fillStyle = color;
    context.fillText(value, x, y, width);
  }
  line('PASS THE AUX  /  MUSIC DRAFT', 66, 104, 29, 950, '#e9bf77');
  line(result.title.toUpperCase(), 66, 206, 100);
  line(result.champion, 66, 282, 61);
  line(result.challenge, 66, 341, 34, 950, '#e3c8fa');
  line(`${result.winner.wins}–${result.challenger.wins} category points`, 66, 397, 31);
  if (image) {
    const side = Math.min(image.width, image.height);
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 66, 445, 170, 170);
  } else {
    context.fillStyle = '#6f45b2';
    context.fillRect(66, 445, 170, 170);
    const initials = result.lead.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('');
    line(initials, 85, 550, 59, 130);
  }
  line('FRANCHISE ARTIST', 263, 507, 22, 740, '#e9bf77');
  line(result.lead.name, 263, 558, 43, 740);
  line(`MVP · ${result.mvps.join(' / ')}`, 263, 602, 26, 740);
  line('CHAMPIONSHIP ROSTER', 66, 690, 28, 950, '#e9bf77');
  const columns = result.roster.length > 30 ? 3 : 2;
  const rowCount = Math.ceil(result.roster.length / columns);
  const step = Math.min(51, (canvas.height - 788) / Math.max(rowCount - 1, 1));
  result.roster.forEach((artist, i) => {
    const column = Math.floor(i / rowCount);
    line(artist.name, 66 + column * (950 / columns), 744 + (i % rowCount) * step,
      Math.min(34, step - 2), 920 / columns);
  });
}

function draftSharePortrait(source) {
  if (!source) return Promise.resolve(null);
  return new Promise(resolve => {
    const portrait = new Image();
    const finish = value => {
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 1800);
    portrait.crossOrigin = 'anonymous';
    portrait.onload = () => finish(portrait);
    portrait.onerror = () => finish(null);
    portrait.src = source;
  });
}
