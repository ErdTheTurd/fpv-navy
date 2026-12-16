import * as THREE from 'three';
import { paintSeaBand } from './paintUtils';

export function createPaintedOceanMaterial(timeUniform: { value: number }): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  paintSeaBand(canvas.getContext('2d')!, 1024, 1024, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);

  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.userData = { canvas, tex, timeUniform };
  return mesh;
}

export function tickOcean(mesh: THREE.Mesh, time: number): void {
  const data = mesh.userData as {
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture;
  };
  // Repaint every few frames for moving water brush strokes
  if (Math.floor(time * 8) === Math.floor((time - 0.016) * 8)) {
    data.tex.offset.x = (time * 0.01) % 1;
    data.tex.offset.y = (time * 0.007) % 1;
    return;
  }
  paintSeaBand(data.canvas.getContext('2d')!, data.canvas.width, data.canvas.height, time);
  data.tex.needsUpdate = true;
}