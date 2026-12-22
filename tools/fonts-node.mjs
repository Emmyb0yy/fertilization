// The page's own fonts, registered for the video's overlay.
import { GlobalFonts } from '@napi-rs/canvas';
import path from 'path';
import { fileURLToPath } from 'url';
import { font } from '../js/overlay.js';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fonts');
export function registerFonts() {
  const ok = [['InstrumentSerif-Regular.ttf', 'NodeSerif'], ['InterTight-400.ttf', 'NodeInter400'], ['InterTight-600.ttf', 'NodeInter600']].map(([f, n]) => GlobalFonts.registerFromPath(path.join(dir, f), n));
  font.use = (px, family = 'Inter Tight', weight = 400) => `${px}px ${family === 'Instrument Serif' ? 'NodeSerif' : weight >= 550 ? 'NodeInter600' : 'NodeInter400'}`;
  return ok.every(Boolean);
}
