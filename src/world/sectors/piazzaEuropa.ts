import type { CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';
import { CATANIA_Z } from '../duomoEtneaLayout';
import { CORSO_METRICS, CORSO_PLAZAS, corsoPoint } from '../corsoItaliaLayout';

/**
 * Eastern Catania street network & urban blocks south of the ~1:2 calibrated
 * Viale XX Settembre -> Piazza Trento -> Corso Italia -> Piazza Giovanni Verga ->
 * Piazza Europa corridor (extending to Lungomare / Viale Ruggero di Lauria at x = 944).
 *
 * The oblique Viale XX Settembre + Corso Italia boulevard, its tree-lined sidewalks,
 * aligned generic palazzi, Piazza Trento, Piazza Giovanni Verga, and Piazza Europa
 * are authored in `corsoItaliaLayout.ts` / `corsoItalia.ts`.
 */
export const PIAZZA_EUROPA_NS_STREETS: StreetNS[] = [
  { x: 170, w: 6.0, name: 'Via Monsignor Ventimiglia', spans: [[-674, 0]] },
  { x: 242.6, w: 6.5, name: 'Via Francesco Crispi', spans: [[-674, 0]] },
  { x: 290, w: 7.5, name: 'Viale della Libertà Ovest', spans: [[-581, -285]] },
  { x: 290, w: 7.5, name: 'Via VI Aprile Ovest', spans: [[-285, -63]] },
  { x: 360, w: 8.0, name: 'Viale Africa Sud (Stazione Centrale)', spans: [[-581, -285]] },
  { x: 360, w: 8.0, name: 'Via VI Aprile / Porto', spans: [[-285, 0]] },
  // Calibrated cross-streets along Corso Italia Est (Piazza Giovanni Verga -> Piazza Europa)
  { x: 404.0, w: 8.0, name: 'Viale Vittorio Veneto', spans: [[-1245, -345]] },
  { x: 524.8, w: 8.0, name: 'Viale della Libertà / Via Leopardi Est', spans: [[-1245, -345]] },
  { x: 648.6, w: 7.5, name: 'Via Messina / Metro Italia', spans: [[-1245, -345]] },
  { x: 767.5, w: 8.0, name: 'Viale Alcide De Gasperi / Viale Africa', spans: [[-1245, -345]] },
  { x: CORSO_METRICS.lungomareX, w: CORSO_METRICS.lungomareW, name: 'Viale Ruggero di Lauria (Lungomare)', spans: [[-1245, -285]] },
];

export const PIAZZA_EUROPA_EW_STREETS: StreetEW[] = [
  { z: CATANIA_Z.vialeReginaMargherita, w: 6.5, name: "Corso delle Province / Via Gabriele D'Annunzio", xs: [[100, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.viaPaciniUmberto, w: 6.0, name: 'Via Umberto I / Viale Ionio', xs: [[100, 434]] },
  { z: -509.0, w: 6.0, name: 'Via Pietro Mascagni / Viale Ionio Est', xs: [[100, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.piazzaStesicoro, w: 11.0, name: 'Corso Sicilia Est / Via Conte di Torino', xs: [[167, 364]] },
  { z: -345.0, w: 7.0, name: 'Corso Martiri della Libertà / Viale Africa', xs: [[100, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.quattroCanti, w: 7.0, name: 'Via Sangiuliano Est / Via Luigi Sturzo', xs: [[160, 434]] },
  { z: -180.0, w: 6.0, name: 'Via Michele Rapisardi / Porto Nord', xs: [[167, 434]] },
  { z: CATANIA_Z.viaVittorioEmanuele, w: 7.0, name: 'Via Archimede / Porto Est', xs: [[160, 434]] },
];

export const PIAZZA_EUROPA_BLOCKS: CityBlock[] = [
  // Fascia Via Umberto I (-578.0) / Via Mascagni (-512.0) -> cz = -545.0, d = 66.0
  { x: 135, z: -545.0, w: 64, d: 66.0, type: 'buildings', name: 'Via Umberto I Sud / Via Carmelitani' },
  { x: 206.3, z: -545.0, w: 64, d: 66.0, type: 'buildings', name: 'Via Crispi Nord / Piazza Jolanda Ovest' },
  { x: 266.3, z: -545.0, w: 40, d: 66.0, type: 'plaza', name: 'Piazza Jolanda' },
  { x: 325, z: -545.0, w: 62, d: 66.0, type: 'buildings', name: 'Viale Ionio / Via Finocchiaro Aprile' },

  // Fascia Via Mascagni (-506.0) / Corso Sicilia (-430.5) -> cz = -468.25, d = 75.5
  { x: 135, z: -468.25, w: 64, d: 75.5, type: 'buildings', name: 'Via Ventimiglia / Carlo Alberto Est' },
  { x: 206.3, z: -468.25, w: 64, d: 75.5, type: 'buildings', name: 'San Berillo Nord' },
  { x: 266.3, z: -468.25, w: 40, d: 75.5, type: 'buildings', name: 'Viale della Libertà Centro / Via Raffineria' },
  { x: 325, z: -468.25, w: 62, d: 75.5, type: 'buildings', name: 'Le Ciminiere / Museo dello Sbarco' },

  // Eastern residential infill south of Corso Italia Est (between Via Mascagni z=-506 and Corso Martiri z=-348.5)
  { x: 464.4, z: -427.25, w: 112, d: 157.5, type: 'buildings', name: 'Viale Ionio / Piazza Galatea (Metro)' },
  { x: 586.7, z: -427.25, w: 116, d: 157.5, type: 'buildings', name: 'Via Cervignano / Via Messina Sud' },
  { x: 708.0, z: -427.25, w: 110, d: 157.5, type: 'buildings', name: 'Viale Africa Nord / Quartiere Europa Sud' },
  { x: 853.0, z: -427.25, w: 162, d: 157.5, type: 'buildings', name: 'Lungomare Sud / Zona Europa' },

  // Fascia Corso Sicilia (-419.5) / Corso Martiri (-348.5) -> cz = -384.0, d = 71.0
  { x: 135, z: -384.0, w: 64, d: 71.0, type: 'buildings', name: 'Corso Sicilia Est / San Berillo' },
  { x: 206.3, z: -384.0, w: 64, d: 71.0, type: 'buildings', name: 'San Berillo' },
  { x: 266.3, z: -384.0, w: 40, d: 71.0, type: 'buildings', name: 'Corso Martiri della Libertà' },
  { x: 325, z: -384.0, w: 62, d: 71.0, type: 'plaza', name: 'Piazza Giovanni XXIII (Stazione Centrale)' },
  { x: 382, z: -384.0, w: 36, d: 71.0, type: 'buildings', name: 'Stazione Centrale di Catania' },

  // Fascia Corso Martiri (-341.5) / Via Sangiuliano Est (-288.5) -> cz = -315.0, d = 53.0
  { x: 135, z: -315.0, w: 64, d: 53.0, type: 'buildings', name: 'Corso Martiri Ovest' },
  { x: 206.3, z: -315.0, w: 64, d: 53.0, type: 'buildings', name: 'San Berillo Centro' },
  { x: 266.3, z: -315.0, w: 40, d: 53.0, type: 'buildings', name: 'Via Luigi Sturzo Nord' },
  { x: 325, z: -315.0, w: 62, d: 53.0, type: 'buildings', name: 'Via VI Aprile / Stazione Sud' },
  { x: 395, z: -315.0, w: 62, d: 53.0, type: 'buildings', name: 'Scalo Ferroviario / Porto Nord' },

  // Fascia Via Sangiuliano Est (-281.5) / Via Rapisardi (-183.0) -> cz = -232.25, d = 98.5
  { x: 206.3, z: -232.25, w: 64, d: 98.5, type: 'buildings', name: 'San Berillo Sud-Est' },
  { x: 266.3, z: -232.25, w: 40, d: 98.5, type: 'buildings', name: 'Via Michele Rapisardi' },
  { x: 325, z: -232.25, w: 62, d: 98.5, type: 'buildings', name: 'Via VI Aprile Nord' },
  { x: 395, z: -232.25, w: 62, d: 98.5, type: 'buildings', name: 'Porto Nord' },

  // Fascia Via Rapisardi (-177.0) / Via Archimede (-66.5) -> cz = -121.75, d = 110.5
  { x: 206.3, z: -121.75, w: 64, d: 110.5, type: 'buildings', name: 'Via Ventimiglia Sud' },
  { x: 266.3, z: -121.75, w: 40, d: 110.5, type: 'buildings', name: "Via D'Amico" },
  { x: 325, z: -121.75, w: 62, d: 110.5, type: 'buildings', name: 'Via VI Aprile' },
  { x: 395, z: -121.75, w: 62, d: 110.5, type: 'buildings', name: 'Porto di Catania (Vecchia Dogana)' },
];

export const PIAZZA_EUROPA_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Europa', ...corsoPoint(CORSO_PLAZAS.europa.sCenter, 0) },
  { name: 'Borghetto Europa / Lungomare', ...corsoPoint(CORSO_PLAZAS.europa.sCenter, -30) },
  { name: 'Piazza Giovanni Verga (Palazzo di Giustizia)', ...corsoPoint(CORSO_PLAZAS.verga.sCenter, -24) },
  { name: 'Piazza Trento', ...corsoPoint(CORSO_PLAZAS.trento.sCenter, 0) },
  { name: 'Piazza Jolanda', x: 266.3, z: -545.0 },
  { name: 'Piazza Galatea (Metro)', x: 464.4, z: -468.25 },
  { name: 'Le Ciminiere / Museo dello Sbarco', x: 325, z: -468.25 },
  { name: 'Piazza Giovanni XXIII (Stazione Centrale)', x: 325, z: -384.0 },
];