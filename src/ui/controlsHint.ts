import { hex } from '../palette';

export function createControlsHint(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'controls-hint';
  el.innerHTML = `
    <p><kbd>W</kbd>/<kbd>S</kbd> throttle · <kbd>A</kbd>/<kbd>D</kbd> rudder</p>
    <p>Mouse look · <kbd>LMB</kbd> or <kbd>Space</kbd> fire deck gun</p>
    <p><kbd>Esc</kbd> release cursor</p>
  `;
  el.style.cssText = `
    position: absolute;
    bottom: 12px;
    left: 12px;
    padding: 10px 14px;
    background: ${hex('canvas')}ee;
    border: 2px solid ${hex('ink')};
    font-size: 14px;
    line-height: 1.45;
    pointer-events: none;
    box-shadow: 3px 3px 0 ${hex('ink')}44;
  `;
  const style = document.createElement('style');
  style.textContent = `
    .controls-hint kbd {
      display: inline-block;
      padding: 1px 5px;
      border: 1px solid ${hex('ink')};
      background: ${hex('foam')};
      font-size: 12px;
      font-family: inherit;
    }
  `;
  document.head.appendChild(style);
  return el;
}