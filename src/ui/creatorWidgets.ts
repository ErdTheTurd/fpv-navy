import { hex } from '../palette';

export function paintedButton(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.className = 'fpv-btn';
  b.addEventListener('click', onClick);
  return b;
}

export function optionRow(title: string): { row: HTMLElement; valueEl: HTMLElement } {
  const row = document.createElement('div');
  row.className = 'fpv-option-row';
  const t = document.createElement('span');
  t.className = 'fpv-option-label';
  t.textContent = title;
  const controls = document.createElement('div');
  controls.className = 'fpv-option-controls';
  const valueEl = document.createElement('span');
  valueEl.className = 'fpv-option-value';
  controls.append(valueEl);
  row.append(t, controls);
  return { row, valueEl: controls };
}

export function cyclePicker(
  title: string,
  options: readonly string[],
  initial: number,
  onChange: (index: number, label: string) => void,
): HTMLElement {
  const { row, valueEl } = optionRow(title);
  let idx = initial % options.length;
  const set = () => {
    valueEl.innerHTML = '';
    const prev = paintedButton('‹', () => {
      idx = (idx - 1 + options.length) % options.length;
      onChange(idx, options[idx]!);
      set();
    });
    const next = paintedButton('›', () => {
      idx = (idx + 1) % options.length;
      onChange(idx, options[idx]!);
      set();
    });
    prev.classList.add('fpv-arrow');
    next.classList.add('fpv-arrow');
    const name = document.createElement('span');
    name.className = 'fpv-pick-name';
    name.textContent = options[idx]!;
    valueEl.append(prev, name, next);
    onChange(idx, options[idx]!);
  };
  set();
  return row;
}

export function swatchPicker<T extends { label: string }>(
  title: string,
  swatches: readonly T[],
  getColor: (s: T) => string,
  initial: number,
  onChange: (index: number, s: T) => void,
): HTMLElement {
  const { row, valueEl } = optionRow(title);
  let idx = Math.max(0, Math.min(initial, swatches.length - 1));
  const render = () => {
    valueEl.innerHTML = '';
    swatches.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fpv-swatch' + (i === idx ? ' is-selected' : '');
      b.title = s.label;
      b.style.background = getColor(s);
      b.addEventListener('click', () => {
        idx = i;
        onChange(i, s);
        render();
      });
      valueEl.appendChild(b);
    });
    const cap = document.createElement('span');
    cap.className = 'fpv-pick-name';
    cap.textContent = swatches[idx]!.label;
    valueEl.appendChild(cap);
    onChange(idx, swatches[idx]!);
  };
  render();
  return row;
}

export function paintedTextInput(label: string, value: string, onInput: (v: string) => void): HTMLElement {
  const wrap = document.createElement('label');
  wrap.className = 'fpv-text-field';
  wrap.textContent = label;
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 24;
  input.value = value;
  input.addEventListener('input', () => onInput(input.value));
  wrap.appendChild(input);
  return wrap;
}

export function injectCreatorStyles(): void {
  if (document.getElementById('fpv-creator-styles')) return;
  const style = document.createElement('style');
  style.id = 'fpv-creator-styles';
  style.textContent = `
    .fpv-option-row { display: grid; grid-template-columns: 110px 1fr; gap: 8px; align-items: center; margin-bottom: 10px; }
    .fpv-option-label { font-size: 1rem; color: ${hex('deepSea')}; }
    .fpv-option-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .fpv-option-value { display: flex; align-items: center; gap: 6px; flex: 1; }
    .fpv-pick-name { min-width: 100px; text-align: center; font-weight: 700; color: ${hex('ink')}; }
    .fpv-btn {
      font-family: inherit; background: ${hex('foam')}; color: ${hex('ink')};
      border: 2px solid ${hex('ink')}; padding: 4px 10px; box-shadow: 2px 2px 0 ${hex('ink')}44;
    }
    .fpv-btn:hover { background: ${hex('canvas')}; }
    .fpv-arrow { width: 36px; font-size: 1.2rem; font-weight: 700; padding: 2px 0; }
    .fpv-swatch {
      width: 28px; height: 28px; border: 2px solid ${hex('ink')}; border-radius: 50%;
      box-shadow: inset 0 0 0 2px ${hex('canvas')}55; cursor: pointer;
    }
    .fpv-swatch.is-selected { box-shadow: 0 0 0 3px ${hex('brass')}; }
    .fpv-text-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
    .fpv-text-field input {
      padding: 8px 10px; border: 2px solid ${hex('ink')}; background: ${hex('foam')}; font-size: 1.05rem;
    }
    .fpv-start-btn {
      margin-top: 14px; padding: 14px 20px; font-size: 1.15rem; font-weight: 700;
      background: ${hex('deepSea')}; color: ${hex('foam')}; border: 3px solid ${hex('ink')};
      box-shadow: 4px 4px 0 ${hex('ink')}55; font-family: 'Cinzel', 'EB Garamond', serif;
    }
  `;
  document.head.appendChild(style);
}