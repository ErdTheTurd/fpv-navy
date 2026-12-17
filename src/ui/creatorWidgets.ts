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
  let skipNotify = true;
  const set = () => {
    valueEl.innerHTML = '';
    const prev = paintedButton('<', () => {
      idx = (idx - 1 + options.length) % options.length;
      onChange(idx, options[idx]!);
      set();
    });
    const next = paintedButton('>', () => {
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
    if (!skipNotify) onChange(idx, options[idx]!);
  };
  set();
  skipNotify = false;
  onChange(idx, options[idx]!);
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
  let first = true;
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
    if (!first) onChange(idx, swatches[idx]!);
  };
  render();
  first = false;
  onChange(idx, swatches[idx]!);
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
    .creator-cabin {
      width: 100%; height: 100%; overflow: auto;
      background: ${hex('steel')};
      background-image:
        linear-gradient(90deg, rgba(28,36,48,0.15) 1px, transparent 1px),
        linear-gradient(rgba(28,36,48,0.12) 1px, transparent 1px);
      background-size: 48px 28px;
    }
    .cabin-inner {
      min-height: 100%; display: flex; flex-direction: column;
      align-items: center; justify-content: center; padding: 28px 16px;
    }
    .creator-title {
      font-family: 'Cinzel', serif; font-size: 2.5rem; color: ${hex('paper')};
      letter-spacing: 0.06em; margin-bottom: 4px; text-shadow: 2px 2px 0 ${hex('ink')};
    }
    .creator-sub {
      font-family: 'Cinzel', serif; font-size: 0.95rem; color: ${hex('paper')};
      margin-bottom: 18px; opacity: 0.9; text-align: center; max-width: 36rem;
    }
    .logbook {
      display: grid; grid-template-columns: minmax(240px, 320px) minmax(280px, 1fr);
      gap: 0; max-width: 960px; width: 100%;
      border: 4px solid ${hex('ink')}; background: ${hex('paper')};
      box-shadow: 8px 8px 0 ${hex('ink')};
    }
    .logbook-page { padding: 18px; position: relative; }
    .logbook-page.left {
      border-right: 3px dashed ${hex('ink')}; background: ${hex('paper')};
    }
    .logbook-page.right { background: #ead9b4; }
    .portrait-frame {
      border: 5px solid ${hex('ink')}; outline: 3px solid ${hex('rust')}; outline-offset: 4px;
      background: ${hex('paper')};
    }
    .creator-portrait { width: 100%; height: auto; display: block; }
    .brass-plate {
      margin-top: 12px; text-align: center; font-family: 'Cinzel', serif;
      font-size: 0.85rem; color: ${hex('ink')}; border: 2px solid ${hex('rust')};
      background: ${hex('paper')}; padding: 4px;
    }
    .fpv-option-row {
      display: grid; grid-template-columns: 100px 1fr; gap: 8px; align-items: center; margin-bottom: 10px;
    }
    .fpv-option-label { font-family: 'Cinzel', serif; font-size: 0.85rem; color: ${hex('ink')}; }
    .fpv-option-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .fpv-pick-name {
      min-width: 96px; text-align: center; font-weight: 700; color: ${hex('ink')};
      font-family: 'Cinzel', serif; font-size: 0.85rem;
    }
    .fpv-btn {
      font-family: 'Cinzel', serif; background: ${hex('paper')}; color: ${hex('ink')};
      border: 2px solid ${hex('ink')}; padding: 4px 10px;
      box-shadow: 2px 2px 0 ${hex('ink')}; cursor: pointer;
    }
    .fpv-btn:hover { background: ${hex('sea')}; color: ${hex('paper')}; }
    .fpv-arrow { width: 34px; font-size: 1rem; font-weight: 700; padding: 2px 0; }
    .fpv-swatch {
      width: 26px; height: 26px; border: 2px solid ${hex('ink')}; border-radius: 2px;
      cursor: pointer; padding: 0;
    }
    .fpv-swatch.is-selected { outline: 3px solid ${hex('rust')}; outline-offset: 1px; }
    .fpv-text-field {
      display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px;
      font-family: 'Cinzel', serif; font-size: 0.85rem;
    }
    .fpv-text-field input {
      padding: 8px 10px; border: 2px solid ${hex('ink')}; background: ${hex('paper')};
      font-size: 1rem; font-family: 'Cinzel', serif; color: ${hex('ink')};
    }
    .fpv-start-btn {
      margin-top: 14px; padding: 14px 18px; font-size: 1rem; font-weight: 700;
      background: ${hex('ink')}; color: ${hex('paper')}; border: 3px solid ${hex('rust')};
      box-shadow: 4px 4px 0 ${hex('ink')}; font-family: 'Cinzel', serif; width: 100%; cursor: pointer;
    }
    .fpv-start-btn:hover { background: ${hex('sea')}; }
    .fpv-fleet-btn {
      margin-top: 8px; padding: 12px 18px; font-size: 1rem; font-weight: 700;
      background: transparent; color: ${hex('ink')}; border: 3px solid ${hex('ink')};
      font-family: 'Cinzel', serif; width: 100%; cursor: pointer;
    }
    .fpv-fleet-btn:hover { background: ${hex('sea')}; color: ${hex('paper')}; }
    .fpv-mode-note, .fpv-invite {
      font-family: 'EB Garamond', Georgia, serif; font-size: 1.12rem; line-height: 1.35;
      color: ${hex('ink')}; margin-top: 8px;
    }
    .fpv-invite {
      background: ${hex('paper')}; border: 3px solid ${hex('rust')}; padding: 8px 12px;
      margin: 0 0 12px; max-width: 36rem; text-align: center;
    }
    @media (max-width: 720px) {
      .logbook { grid-template-columns: 1fr; }
      .logbook-page.left { border-right: none; border-bottom: 3px dashed ${hex('ink')}; }
    }
  `;
  document.head.appendChild(style);
}