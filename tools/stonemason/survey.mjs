// Every face of the Observatory's walls with the name of its material, for observatory.py: node survey.mjs > out/observatory.json
import { arcade } from '../observatory-shell.mjs';
import { DECK } from '../../src/observatory-deck.js';
const faces=[];
arcade(0,faces);
const round=v=>+v.toFixed(5);
process.stdout.write(JSON.stringify({deck:DECK,faces:faces.map(f=>({...f,points:f.points.map(p=>p.map(round)),tex:f.tex.map(p=>p.map(round))}))}));
