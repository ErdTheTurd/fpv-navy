import * as THREE from 'three';
import { paintClouds } from './paintUtils';

export function createSkyDome(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  paintClouds(canvas.getContext('2d')!, 1024, 512, 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), mat);
  mesh.name = 'sky';
  mesh.userData.canvas = canvas;
  mesh.userData.tex = tex;
  return mesh;
}

export function setSkyTime(mesh: THREE.Mesh, t: number): void {
  // Slow cloud drift by shifting paint seed occasionally
  if (Math.floor(t * 0.15) === Math.floor((t - 0.016) * 0.15)) return;
  const data = mesh.userData as { canvas?: HTMLCanvasElement; tex?: THREE.CanvasTexture };
  if (!data.canvas || !data.tex) return;
  paintClouds(data.canvas.getContext('2d')!, data.canvas.width, data.canvas.height, 3 + Math.floor(t * 0.15));
  data.tex.needsUpdate = true;
}