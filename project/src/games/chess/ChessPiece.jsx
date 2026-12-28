// 16x16 sprites. Symmetric pieces store only their left half. o = outline, f = fill.
const HALF = {
  p: ['........', '........', '......oo', '.....off', '....offf', '....offf', '.....off', '....oooo', '....offf', '.....off', '.....off', '....offf', '...offff', '..offfff', '..oooooo', '........'],
  r: ['........', '..ooo.oo', '..ofo.of', '..offoff', '..offfff', '...ooooo', '....offf', '....offf', '....offf', '....offf', '....offf', '...ooooo', '..offfff', '.offffff', '.ooooooo', '........'],
  b: ['.......o', '......of', '.......o', '......of', '.....off', '....offf', '....ofoo', '....offf', '.....off', '....oooo', '.....off', '....offf', '...ooooo', '..offfff', '..oooooo', '........'],
  q: ['.......o', '.oo..oof', '.ofo.ofo', '.oo.o.of', '.ofoofof', '.offofff', '..offfff', '..offfff', '...ooooo', '...offff', '...offff', '..oooooo', '..offfff', '.offffff', '.ooooooo', '........'],
  k: ['......oo', '....ooof', '....offf', '....ooof', '......of', '..ooooof', '.offffof', '.offffff', '.offffff', '..offfff', '...ooooo', '...offff', '..oooooo', '.offffff', '.ooooooo', '........'],
};
const KNIGHT = ['................', '......o.o.......', '.....ofofoo.....', '....offffffo....', '...ofoffffffo...', '..offffffffffo..', '.offffffofffo...', '.offfooofffffo..', '..ooo..offffo...', '......offfffo...', '.....offffffo...', '....offfffffo...', '...oooooooooo...', '..offfffffffffo.', '..ooooooooooooo.', '................'];

const INK = '#1b1a33';
const TONES = {
  w: { f: '#fdf3dc', light: '#ffffff', dark: '#d3bb9b' },
  b: { f: '#4b4a78', light: '#7f80b8', dark: '#33315a' },
};

const SPRITES = {};
for (const type of ['p', 'r', 'n', 'b', 'q', 'k']) {
  const rows = type === 'n' ? KNIGHT : HALF[type].map((h) => h + [...h].reverse().join(''));
  const at = (x, y) => rows[y]?.[x] ?? '.';
  const paths = { o: '', f: '', light: '', dark: '' };
  rows.forEach((row, y) => {
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      if (ch !== 'o' && ch !== 'f') continue;
      const px = `M${x} ${y}h1v1h-1z`;
      if (ch === 'o') paths.o += px;
      else if (at(x + 1, y) === 'o' || (x > 8 && at(x + 2, y) === 'o')) paths.dark += px;
      else if (at(x - 1, y) === 'o') paths.light += px;
      else paths.f += px;
    }
  });
  SPRITES[type] = paths;
}

export default function ChessPiece({ type, color, isMoving }) {
  const s = SPRITES[type];
  const tone = TONES[color];
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`chess-piece-svg ${isMoving ? 'piece-land' : ''}`}
      aria-hidden="true"
    >
      <path d={s.o} fill={INK} />
      <path d={s.f} fill={tone.f} />
      <path d={s.light} fill={tone.light} />
      <path d={s.dark} fill={tone.dark} />
    </svg>
  );
}
