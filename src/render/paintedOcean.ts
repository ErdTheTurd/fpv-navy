import * as THREE from 'three';

export function createPaintedOceanMaterial(timeUniform: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: timeUniform,
    },
    vertexShader: /* glsl */ `
      varying vec2 vWorld;
      varying float vWave;
      uniform float time;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float w1 = sin(w.x * 0.11 + time * 1.1) * 0.55;
        float w2 = sin(w.z * 0.09 - time * 0.85) * 0.45;
        float w3 = sin((w.x + w.z) * 0.07 + time * 0.5) * 0.25;
        vWave = w1 + w2 + w3;
        w.y += vWave;
        vWorld = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      varying vec2 vWorld;
      varying float vWave;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec3 deep = vec3(0.10, 0.28, 0.38);
        vec3 mid = vec3(0.18, 0.38, 0.50);
        vec3 foam = vec3(0.72, 0.84, 0.88);

        float crest = smoothstep(-0.1, 0.65, vWave);
        vec3 col = mix(deep, mid, crest * 0.7);

        float streak = sin(vWorld.x * 0.14 + time * 0.8 + vWorld.y * 0.02);
        streak *= sin(vWorld.y * 0.16 - time * 0.6);
        float brush = smoothstep(0.55, 0.95, streak * 0.5 + 0.5);
        col = mix(col, mid * 1.08, brush * 0.35);

        float spec = smoothstep(0.35, 0.9, crest) * (0.4 + hash(floor(vWorld * 0.5)) * 0.2);
        col = mix(col, foam, spec * 0.45);

        float distFade = smoothstep(0.0, 400.0, length(vWorld) * 0.02);
        col = mix(col, vec3(0.55, 0.62, 0.68), distFade * 0.35);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}