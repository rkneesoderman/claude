// Builds the sounds off the main thread, so opening a toy never stutters.
import { sound } from './audio.js';
const { take, bed } = sound.names;
onmessage = e => { const [k, n, i] = e.data, d = (k ? bed(n) : take(n, i)).d; postMessage([k, n, i, d], [d.buffer]); };
