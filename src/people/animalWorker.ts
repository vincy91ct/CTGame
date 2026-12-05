import 'procedural-animals/worker';
import { addLoader } from 'procedural-animals';

// Register Catania's adapted urban pigeon species inside the Web Worker realm
addLoader('pigeon', () => import('./pigeonSpecies'));
