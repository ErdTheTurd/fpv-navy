import { App } from './App';

const appEl = document.getElementById('app');
if (!appEl) {
  throw new Error('Missing #app mount point');
}

new App(appEl);