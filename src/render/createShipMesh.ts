import * as THREE from 'three';
import { PALETTE } from '../palette';

function mat(color: number): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color });
}

export function createShipMesh(isEnemy: boolean): THREE.Group {
  const g = new THREE.Group();
  const hullColor = isEnemy ? PALETTE.bloodRust : PALETTE.uniformBlue;
  const deckColor = PALETTE.rope;

  const hull = new THREE.Mesh(new THREE.BoxGeometry(8, 2.5, 28), mat(hullColor));
  hull.position.y = 1.2;
  g.add(hull);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 26), mat(deckColor));
  deck.position.y = 2.6;
  g.add(deck);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 6), mat(PALETTE.canvas));
  cabin.position.set(0, 4.2, -4);
  g.add(cabin);

  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 4, 8), mat(PALETTE.smoke));
  funnel.position.set(2, 5.5, 2);
  g.add(funnel);

  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 6, 6), mat(PALETTE.ink));
  gun.rotation.x = Math.PI / 2;
  gun.position.set(0, 3.2, 10);
  gun.name = 'gun';
  g.add(gun);

  return g;
}

export function createOceanMaterial(timeUniform: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: timeUniform,
      colorDeep: { value: new THREE.Color(PALETTE.deepSea) },
      colorFoam: { value: new THREE.Color(PALETTE.seaMist) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vWorld;
      uniform float time;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float wave = sin(w.x * 0.15 + time * 1.2) * 0.4 + sin(w.z * 0.12 - time) * 0.35;
        w.y += wave;
        vWorld = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 colorDeep;
      uniform vec3 colorFoam;
      uniform float time;
      varying vec2 vWorld;
      void main() {
        float n = sin(vWorld.x * 0.08 + time) * sin(vWorld.y * 0.06 - time * 0.8);
        vec3 col = mix(colorDeep, colorFoam, 0.35 + n * 0.25);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}