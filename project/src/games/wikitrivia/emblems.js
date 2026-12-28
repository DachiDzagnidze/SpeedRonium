// Drawn emblems for events that have no free photograph, or whose photograph has not arrived yet.
import { dither, makeCanvas, rect } from '../../utils/draw';

const PAINT = {
  k: '#14203c', w: '#fdf3dc', y: '#ffcf3f', t: '#c77a1e', r: '#ff6259', b: '#58c7f3', B: '#2a6fae',
  g: '#4fd17a', n: '#b5703a', N: '#6b3f28', s: '#c3cfe2', S: '#7d8cb0', p: '#a878e0', f: '#f2c294', o: '#ff9d3c',
};

const EMBLEMS = {
  sword: ['.............kkk', '............kwsk', '...........kwsSk', '..........kwsSk.', '.........kwsSk..', '........kwsSk...', '.......kwsSk....', '..kk..kwsSk.....', '..kykkwsSk......', '...kyysSk.......', '....kyyk........', '...knkyyk.......', '..knk..kyk......', '.knk....kk......', 'kyk.............', '.k..............'],
  crown: ['.......kk.......', '.k....kyyk....k.', 'kyk...kyyk...kyk', 'kyyk.kyyyyk.kyyk', 'kyyykyyyyyykyyyk', 'kyyyyyyyyyyyyyyk', 'kytyyyyyyyyyytyk', 'kyyrryybbyyrryyk', 'kyyrryybbyyrryyk', 'kttttttttttttttk', '.kkkkkkkkkkkkkk.'],
  rocket: ['.......kk.......', '......kwwk......', '.....kwwssk.....', '.....kwwssk.....', '....kwwwsssk....', '....kwkbbksk....', '....kwkbbksk....', '....kwwwsssk....', '....kwwwsssk....', '...krwwwsssrk...', '..krrwwwsssrrk..', '..krrkwwsskrrk..', '..krk.kkkk.krk..', '..kk..kooyk.kk..', '......kyok......', '.......kk.......'],
  ship: ['.......k........', '......kwk.......', '.....kwwkk......', '....kwwwkwk.....', '...kwwwwkwwk....', '..kwwwwwkwwwk...', '.kwwwwwwkwwwwk..', '.kkkkkkkkkkkkk..', '.......kn.......', 'kkkkkkkknkkkkkk.', 'knnnnnnnnnnnnnk.', '.kNyNNyNNyNNNk..', '..kNNNNNNNNNk...', 'bbbbbbbbbbbbbbbb', '.bb.bbb.bb.bbb..'],
  book: ['.kkkkkk..kkkkkk.', 'kwwwwwwkkwwwwwwk', 'kwSSSSwkkwSSSSwk', 'kwwwwwwkkwwwwwwk', 'kwSSSSwkkwSSSSwk', 'kwwwwwwkkwwwwwwk', 'kwSSSSwkkwSSSSwk', 'kwwwwwwkkwwwwwwk', 'kwSSSwwkkwSSSwwk', 'kwwwwwwkkwwwwwwk', 'krkkkkkwwkkkkkrk', 'krrrrrrkkrrrrrrk', '.kkkkkkkkkkkkkk.'],
  music: ['......kkkkkkkkk.', '.....kppppppppk.', '.....kppppppppk.', '.....kpkkkkkkpk.', '.....kpk....kpk.', '.....kpk....kpk.', '.....kpk....kpk.', '.....kpk....kpk.', '..kkkkpk.kkkkpk.', '.kpppppkkpppppk.', 'kpwppppkkwppppk.', 'kpppppk.kppppk..', '.kkkkk...kkkk...'],
  film: ['..kk............', '.kwwkkk.........', '.kwkkwwkkk......', '..kkkwwkkwwkkk..', '.kkkkkkkwwkkwwk.', 'kwwkkwwkkwwkkwwk', 'kwkkwwkkwwkkwwkk', 'kkkkkkkkkkkkkkkk', 'kBBBBBBBBBBBBBBk', 'kBwwwwBBBBwwwBBk', 'kBBBBBBBBBBBBBBk', 'kBwwwBBBwwwwBBBk', 'kBBBBBBBBBBBBBBk', 'kkkkkkkkkkkkkkkk'],
  game: ['..kkkk....kkkk..', '.kssssk..kssssk.', 'ksssssskkssssssk', 'kssskksssssrrssk', 'kssskksssssrrssk', 'kskkkkkkssbbssgk', 'kskkkkkkssbbssgk', 'kssskksssssyyssk', 'kssskksssssyyssk', 'ksssssssssssssSk', 'ksSSSkkkkkkSSSSk', 'kSSSk......kSSSk', '.kkk........kkk.'],
  building: ['.......kk.......', '.....kkwwkk.....', '...kkwwwwwwkk...', '.kkwwwwyywwwwkk.', 'kwwwwwwwwwwwwwwk', 'kSSSSSSSSSSSSSSk', '.kkkkkkkkkkkkkk.', '.kwsk.kwsk.kwsk.', '.kwsk.kwsk.kwsk.', '.kwsk.kwsk.kwsk.', '.kwsk.kwsk.kwsk.', '.kwsk.kwsk.kwsk.', '.kkkkkkkkkkkkkk.', 'kwwwwwwwwwwwwwwk', 'kSSSSSSSSSSSSSSk', 'kkkkkkkkkkkkkkkk'],
  science: ['.....kkkkkk.....', '.....kwwwwk.....', '......kwwk......', '......kwwk......', '......kwwk......', '.....kwwwwk.....', '....kwwwwwwk....', '....kwbbbbbk....', '...kwbbbwbbbk...', '..kwbbbbbbbbbk..', '..kwbbwbbbbbbk..', '.kwbbbbbbbwbbbk.', '.kbbbbbbbbbbbbk.', '.kBBBBBBBBBBBBk.', '..kkkkkkkkkkkk..'],
  sport: ['.....kkkkkk.....', '...kkwwwwwwkk...', '..kwwwwwwwwwwk..', '.kwwwkkkkkkwwsk.', '.kwwkkkkkkkkwsk.', 'kkwwwkkkkkkwwskk', 'kkkwwwkkkkwwskkk', 'kkkwwwwwwwwwskkk', 'kkwwwwwwwwwwsskk', 'kwwwkwwwwwwkwssk', '.kwkkkwwwwkkksk.', '.kwwkkwwwwkkssk.', '..kwwwwwwwwssk..', '...kkwwwkkskk...', '.....kkkkkk.....'],
  invention: ['.....kkkkkk.....', '...kkyyyyyykk...', '..kyywyyyyyytk..', '..kywyyyyyyytk..', '.kyywyyyyyyyytk.', '.kyyyyyyyyyyytk.', '.kyyyykyykyyytk.', '..kyyyykkyyytk..', '..kyyyykkyyytk..', '...kyyykkyytk...', '....kyykkytk....', '....ksssssSk....', '....kSSSSSSk....', '....ksssssSk....', '.....kSSSSk.....', '......kkkk......'],
  map: ['.kkk......kkkk..', 'kgggkkkkkkwwwwkk', 'kggwwwwwwwwggwwk', 'kgwwwbbwwwgggwwk', 'kwwwbbbbwwwggwwk', 'kwwwwbbwwwwwwwwk', 'kwrwwwwkwwkwwwwk', 'kwwrwwwwkkwwwwwk', 'kwwwrrwwkkwwwwwk', 'kwwwwwrkwwkwwwwk', 'kwwwwwwwwwwwggwk', 'kggwwwwwwwwggggk', 'kkkkkwwwwwwkkkkk', '....kkkkkkkk....'],
  person: ['.....kkkkkk.....', '....kNNNNNNk....', '...kNNNNNNNNk...', '...kNffffffNk...', '...kffffffffk...', '...kfkffffkfk...', '...kffffffffk...', '...kfffnnfffk...', '....kffffffk....', '.....kffffk.....', '...kkkBffBkkk...', '..kBBBBwwBBBBk..', '.kBBBBBwwBBBBBk.', '.kBBBBBwwBBBBBk.', 'kBBBBBBwwBBBBBBk', 'kkkkkkkkkkkkkkkk'],
  art: ['.............kk.', '............kyk.', '...kkkkkkk.kyk..', '..knnnnnnnkyk...', '.knnrrnnnkykk...', '.knnrrnnkwknnk..', 'knnnnnnnkknbbnk.', 'knbbnnnnnnnbbnnk', 'knbbnnnnnnnnnnnk', 'knnnnnnkkknnyynk', 'knnggnnk..knyynk', 'knnggnnk..knnnnk', '.knnnnnnkknnnnk.', '..knnnnnnnnnnk..', '...kkkkkkkkkk...'],
  disaster: ['......oo..oo....', '....oooyyooo....', '.....ooyyyo.....', '......oyyo......', '.....kkyykk.....', '....kNryyrNk....', '...kNNrryrNNk...', '...kNNNrrrNNk...', '..kNNNNNrrNNNk..', '..kNNnNNNrNNNk..', '.kNNnnNNNNNNNNk.', '.kNnnnNNNNNNNNk.', 'kNnnnNNNNNNNNNNk', 'kkkkkkkkkkkkkkkk'],
};

/** An emblem on a field of rays, in a w by h canvas. */
export function emblem(name, w, h, dark, light) {
  const rows = EMBLEMS[name] ?? EMBLEMS.book;
  const [c, g] = makeCanvas(w, h);
  rect(g, dark, 0, 0, w, h);
  g.fillStyle = dither(g, light, 0.25);
  const far = w + h;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    g.beginPath();
    g.moveTo(w / 2, h / 2);
    g.lineTo(w / 2 + Math.cos(a) * far, h / 2 + Math.sin(a) * far);
    g.lineTo(w / 2 + Math.cos(a + 0.26) * far, h / 2 + Math.sin(a + 0.26) * far);
    g.fill();
  }
  const size = Math.max(1, Math.floor(Math.min(w / 19, h / (rows.length + 2))));
  const x0 = Math.round((w - 16 * size) / 2);
  const y0 = Math.round((h - rows.length * size) / 2);
  for (const [dx, dy, flat] of [[size, size, 'rgba(20, 32, 60, 0.35)'], [0, 0, null]]) {
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '.') rect(g, flat ?? PAINT[ch], x0 + x * size + dx, y0 + y * size + dy, size, size);
    }));
  }
  return c;
}
