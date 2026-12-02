import './style.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const container = document.getElementById('app');
if (!container) throw new Error('missing #app container');

const vignette = document.createElement('div');
vignette.className = 'hud-vignette';
container.appendChild(vignette);

// fade-in veil
const veil = document.createElement('div');
veil.id = 'veil';
container.appendChild(veil);

const reactHost = document.createElement('div');
reactHost.id = 'r3fRoot';
container.appendChild(reactHost);

const root = createRoot(reactHost);
root.render(<App hostContainer={container} />);

requestAnimationFrame(() => veil.classList.add('hidden'));
