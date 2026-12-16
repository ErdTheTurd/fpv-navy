import * as THREE from 'three';

export function createSkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPos;
      uniform float time;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      void main() {
        float h = normalize(vPos).y * 0.5 + 0.5;
        vec3 zenith = vec3(0.62, 0.74, 0.82);
        vec3 warm = vec3(0.93, 0.82, 0.66);
        vec3 horizon = vec3(0.78, 0.68, 0.58);
        vec3 sky = mix(horizon, mix(warm, zenith, pow(h, 0.7)), smoothstep(0.0, 0.55, h));

        vec2 cloudUV = vPos.xz * 0.08 + time * 0.012;
        float c = noise(cloudUV * 2.0) * noise(cloudUV * 1.3 + 2.1);
        c = smoothstep(0.42, 0.78, c);
        vec3 cloudCol = vec3(0.96, 0.94, 0.90);
        sky = mix(sky, cloudCol, c * (0.35 + h * 0.25));

        float sunGlow = exp(-length(vPos.xz - vec2(30.0, 80.0)) * 0.008) * 0.15;
        sky += vec3(1.0, 0.9, 0.7) * sunGlow * smoothstep(0.1, 0.6, h);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 24), mat);
  mesh.name = 'sky';
  return mesh;
}

export function setSkyTime(mesh: THREE.Mesh, t: number): void {
  const m = mesh.material as THREE.ShaderMaterial;
  m.uniforms.time!.value = t;
}