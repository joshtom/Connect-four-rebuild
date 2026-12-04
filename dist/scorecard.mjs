export function formatScore({ player, computer, draws }) {
  const rounds = player + computer + draws;
  return `Drop Four · 3D Connect Four\nMe ${player} · Computer ${computer} · Draws ${draws}\n${rounds} completed ${rounds === 1 ? 'round' : 'rounds'}`;
}

export function makeScorecard(scores) {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  const font = 'system-ui, sans-serif';

  function text(value, x, y, size, weight, color, maxWidth) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${font}`;
    if (maxWidth !== undefined) ctx.fillText(value, x, y, maxWidth);
    else ctx.fillText(value, x, y);
  }

  function box(x, y, width, height, radius, color) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = color;
    ctx.fill();
  }

  const background = ctx.createLinearGradient(0, 0, 1000, 540);
  background.addColorStop(0, '#212039');
  background.addColorStop(1, '#363073');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1000, 540);

  ctx.fillStyle = '#b9b0ff15';
  for (let x = 760; x < 1000; x += 36) {
    for (let y = 24; y < 240; y += 36) {
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  box(58, 45, 46, 46, 12, '#5149ef');
  for (const x of [73, 89]) {
    for (const y of [61, 76]) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
  }
  text('DROP FOUR', 119, 77, 25, 820, '#e7e2ff');
  text('Connect Four score', 55, 182, 67, 820, '#fff');

  const tiles = [
    ['You', scores.player, '#fff0ec', '#ff796e'],
    ['Computer', scores.computer, '#fff4d9', '#ffd063'],
    ['Draws', scores.draws, '#ede8ff', '#a99afa'],
  ];

  for (const [index, [label, score, fill, disc]] of tiles.entries()) {
    const x = 58 + index * 300;
    box(x, 224, 284, 200, 19, fill);
    ctx.beginPath();
    ctx.arc(x + 38, 266, 9, 0, 2 * Math.PI);
    ctx.fillStyle = disc;
    ctx.fill();
    text(label, x + 58, 275, 24, 720, '#252238');
    text(String(score), x + 27, 388, 90, 800, '#252238', 229);
  }

  const rounds = scores.player + scores.computer + scores.draws;
  text(`${rounds} completed ${rounds === 1 ? 'round' : 'rounds'} against the computer`, 58, 481, 24, 620, '#d2ccef', 880);
  return canvas;
}
