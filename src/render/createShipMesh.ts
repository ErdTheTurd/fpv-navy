import * as THREE from 'three';
import { drawEnemyShipSilhouette } from './drawShipSilhouette';

let sharedSilhouette: THREE.CanvasTexture | null = null;

export function getEnemySilhouetteTexture(): THREE.CanvasTexture {
  if (!sharedSilhouette) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 160;
    drawEnemyShipSilhouette(c.getContext('2d')!, 320, 160);
    sharedSilhouette = new THREE.CanvasTexture(c);
    sharedSilhouette.colorSpace = THREE.SRGBColorSpace;
  }
  return sharedSilhouette;
}

/** Illustrated enemy — billboard silhouette, not grey boxes. */
export function createEnemyShipVisual(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.SpriteMaterial({
    map: getEnemySilhouetteTexture(),
    transparent: true,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0.35);
  sprite.scale.set(36, 18, 1);
  sprite.name = 'silhouette';
  g.add(sprite);
  return g;
}