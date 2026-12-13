// Music tracks (ElevenLabs), loaded one at a time when first needed. Key prefix = mood.
export const MUSIC = {
  'battle-sands-of-war': () => import('./music/battle-sands-of-war.js').then((m) => m.default),
  'battle-siege-drums': () => import('./music/battle-siege-drums.js').then((m) => m.default),
  'peace-desert-dawn': () => import('./music/peace-desert-dawn.js').then((m) => m.default),
  'peace-starlit-oasis': () => import('./music/peace-starlit-oasis.js').then((m) => m.default),
};
