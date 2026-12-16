export const painterlyVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Light paper tooth only. No quantize, no TV static, no vertical streaks. */
export const painterlyFragment = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float time;
uniform vec2 resolution;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec3 col = texture2D(tDiffuse, vUv).rgb;
  float paper = hash(floor(vUv * resolution * 0.35));
  col *= 0.97 + paper * 0.05;
  float vig = smoothstep(1.15, 0.4, length(vUv - 0.5) * 1.35);
  col *= 0.85 + vig * 0.15;
  gl_FragColor = vec4(col, 1.0);
}
`;