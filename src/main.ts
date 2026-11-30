import './style.css';
import { Game } from './game/Game';

const container = document.getElementById('app');
if (!container) throw new Error('missing #app container');

const vignette = document.createElement('div');
vignette.className = 'hud-vignette';
container.appendChild(vignette);

// fade-in veil
const veil = document.createElement('div');
veil.id = 'veil';
container.appendChild(veil);

const game = new Game(container);

requestAnimationFrame(() => veil.classList.add('hidden'));

// expose debug handles (harmless)
import * as THREE from 'three';
(window as unknown as { __game: Game }).__game = game;
(window as unknown as { THREE: typeof THREE }).THREE = THREE;
