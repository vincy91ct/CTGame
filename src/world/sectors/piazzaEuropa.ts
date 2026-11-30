import type { CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';

export const PIAZZA_EUROPA_NS_STREETS: StreetNS[] = [
  { x: 170, w: 6, name: 'Via Monsignor Ventimiglia', spans: [[-373, 0]] },
  { x: 220, w: 6, name: 'Via Francesco Crispi', spans: [[-373, 0]] },
  { x: 290, w: 8, name: 'Viale Vittorio Veneto', spans: [[-373, -325]] },
  { x: 290, w: 8, name: 'Viale della Libertà', spans: [[-325, -129]] },
  { x: 290, w: 8, name: 'Via VI Aprile Ovest', spans: [[-129, -54]] },
  { x: 360, w: 8, name: 'Viale Alcide De Gasperi', spans: [[-373, -325]] },
  { x: 360, w: 8, name: 'Viale Africa (Piazza Europa → Stazione)', spans: [[-325, -129]] },
  { x: 360, w: 8, name: 'Via VI Aprile / Porto', spans: [[-129, 0]] },
  { x: 430, w: 8, name: 'Viale Ruggero di Lauria (Lungomare)', spans: [[-373, -277]] },
];

export const PIAZZA_EUROPA_EW_STREETS: StreetEW[] = [
  { z: -370, w: 6, name: "Corso delle Province / Via Gabriele D'Annunzio", xs: [[100, 434]] },
  { z: -325, w: 8, name: 'Viale XX Settembre / Corso Italia', xs: [[100, 434]] },
  { z: -280, w: 6, name: 'Via Umberto I / Viale Ionio', xs: [[100, 434]] },
  { z: -230, w: 5.5, name: 'Via Pietro Mascagni / Via Finocchiaro Aprile', xs: [[160, 364]] },
  { z: -180, w: 5.5, name: 'Via Conte di Torino / Via Raffineria', xs: [[160, 364]] },
  { z: -129, w: 7, name: 'Corso Martiri della Libertà', xs: [[160, 364]] },
  { z: -54, w: 5.5, name: 'Via Archimede', xs: [[160, 364]] },
];

export const PIAZZA_EUROPA_BLOCKS: CityBlock[] = [
  // Fascia Corso delle Province / Corso Italia (z: -367 .. -329)
  { x: 135, z: -348, w: 64, d: 38, type: 'buildings', name: 'Corso delle Province / Viale XX Settembre' },
  { x: 195, z: -348, w: 44, d: 38, type: 'plaza', name: 'Piazza Giovanni Verga (Palazzo di Giustizia / Fontana dei Malavoglia)' },
  { x: 254.5, z: -348, w: 63, d: 38, type: 'buildings', name: 'Palazzo delle Scienze / Corso delle Province' },
  { x: 325, z: -348, w: 62, d: 38, type: 'buildings', name: 'Corso Italia Nord (Metro Italia)' },
  { x: 395, z: -348, w: 62, d: 38, type: 'plaza', name: 'Borghetto Europa / Belvedere Lungomare' },

  // Fascia Corso Italia / Via Umberto I - Viale Ionio (z: -321 .. -283)
  { x: 135, z: -302, w: 64, d: 38, type: 'buildings', name: 'Via Umberto I / Borgo Est' },
  { x: 195, z: -302, w: 44, d: 38, type: 'buildings', name: 'Via Monfalcone / Via Ventimiglia Nord' },
  { x: 254.5, z: -302, w: 63, d: 38, type: 'plaza', name: 'Piazza Jolanda' },
  { x: 325, z: -302, w: 62, d: 38, type: 'buildings', name: 'Via Cervignano / Piazza Galatea (Metro)' },
  { x: 395, z: -302, w: 62, d: 38, type: 'plaza', name: 'Piazza Europa (Giardini & Parcheggio)' },

  // Fascia Via Umberto I - Viale Ionio / Via Mascagni (z: -277 .. -232.75)
  { x: 135, z: -254.875, w: 64, d: 44.25, type: 'buildings', name: 'Via Umberto I Sud / Via Carmelitani' },
  { x: 195, z: -254.875, w: 44, d: 44.25, type: 'buildings', name: 'Via Crispi Nord' },
  { x: 254.5, z: -254.875, w: 63, d: 44.25, type: 'buildings', name: 'Viale della Libertà Nord' },
  { x: 325, z: -254.875, w: 62, d: 44.25, type: 'buildings', name: 'Viale Ionio / Via Finocchiaro Aprile' },

  // Fascia Via Mascagni / Via Conte di Torino - Via Raffineria (z: -227.25 .. -182.75)
  { x: 195, z: -205, w: 44, d: 44.5, type: 'buildings', name: 'San Berillo Nord' },
  { x: 254.5, z: -205, w: 63, d: 44.5, type: 'buildings', name: 'Viale della Libertà Centro / Via Raffineria' },
  { x: 325, z: -205, w: 62, d: 44.5, type: 'buildings', name: 'Le Ciminiere / Museo dello Sbarco' },

  // Fascia Via Conte di Torino / Corso Martiri della Libertà (z: -177.25 .. -132.5)
  { x: 195, z: -154.875, w: 44, d: 44.75, type: 'buildings', name: 'San Berillo' },
  { x: 254.5, z: -154.875, w: 63, d: 44.75, type: 'buildings', name: 'Corso Martiri della Libertà' },
  { x: 325, z: -154.875, w: 62, d: 44.75, type: 'plaza', name: 'Piazza Giovanni XXIII (Stazione Centrale)' },
  { x: 395, z: -154.875, w: 62, d: 44.75, type: 'buildings', name: 'Stazione Centrale di Catania' },

  // Fascia Corso Martiri / Via Archimede (z: -125.5 .. -56.75)
  { x: 195, z: -91.125, w: 44, d: 68.75, type: 'buildings', name: 'Via Ventimiglia Sud' },
  { x: 254.5, z: -91.125, w: 63, d: 68.75, type: 'buildings', name: "Via D'Amico" },
  { x: 325, z: -91.125, w: 62, d: 68.75, type: 'buildings', name: 'Via VI Aprile' },
  { x: 395, z: -91.125, w: 62, d: 68.75, type: 'buildings', name: 'Porto di Catania (Vecchia Dogana)' },
];

export const PIAZZA_EUROPA_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Europa', x: 395, z: -302 },
  { name: 'Borghetto Europa / Lungomare', x: 395, z: -348 },
  { name: 'Piazza Giovanni Verga (Palazzo di Giustizia)', x: 195, z: -348 },
  { name: 'Piazza Jolanda', x: 254.5, z: -302 },
  { name: 'Piazza Galatea (Metro)', x: 325, z: -302 },
  { name: 'Le Ciminiere / Museo dello Sbarco', x: 325, z: -205 },
  { name: 'Piazza Giovanni XXIII (Stazione Centrale)', x: 325, z: -154.875 },
];