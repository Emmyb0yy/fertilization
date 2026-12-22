// Works the soundtrack out away from the page's main thread.
import { synth } from './audio.js';
onmessage = (e) => { const { L, R, sr } = synth(e.data.sr); postMessage({ L, R, sr }, [L.buffer, R.buffer]); };
