import { spectrum } from './water-spectrum.js';

const volume=spectrum();
self.postMessage(volume,[volume.buffer]);
self.close();
