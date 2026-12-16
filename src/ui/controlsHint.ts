import { hex } from '../palette';

export function createControlsHint(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'controls-hint fpv-hud-plate';
  el.innerHTML = `
    <p><kbd>W</kbd>/<kbd>S</kbd> throttle · <kbd>A</kbd>/<kbd>D</kbd> rudder</p>
    <p>Mouse look · <kbd>LMB</kbd> or <kbd>Space</kbd> fire</p>
    <p><kbd>Esc</kbd> release cursor</p>
  `;
  el.style.cssText = `
    position:absolute;bottom:12px;left:12px;z-index:3;
    font-size:12px;line-height:1.45;pointer-events:none;
    background:${hex('paper')};border:3px solid ${hex('ink')};color:${hex('ink')};
    font-family:'Cinzel',serif;padding:8px 12px;box-shadow:3px 3px 0 ${hex('ink')}55;
  `;
  const style = document.createElement('style');
  style.textContent = `
    .controls-hint kbd {
      display:inline-block;padding:1px 5px;border:1px solid ${hex('ink')};
      background:${hex('paper')};font-size:11px;font-family:inherit;
    }
  `;
  document.head.appendChild(style);
  return el;
}