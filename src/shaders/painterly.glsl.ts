export const painterlyVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Soft brush/paper finish — no harsh quantize or TV static. */
export const painterlyFragment = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float time;
uniform vec2 resolution;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float brushNoise(vec2 p) {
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
  vec2 uv = vUv;
  vec2 texel = 1.0 / resolution;
  float angle = 0.4 + brushNoise(uv * 3.0) * 0.5;
  vec2 dir = vec2(cos(angle), sin(angle)) * texel * 2.5;

  vec3 c0 = texture2D(tDiffuse, uv).rgb;
  vec3 c1 = texture2D(tDiffuse, uv + dir).rgb;
  vec3 c2 = texture2D(tDiffuse, uv - dir).rgb;
  vec3 col = (c0 * 0.5 + c1 * 0.25 + c2 * 0.25);

  float paper = brushNoise(uv * resolution * 0.015 + time * 0.02);
  paper += brushNoise(uv * resolution * 0.04 + 1.7) * 0.5;
  col *= 0.97 + paper * 0.06;

  float stroke = brushNoise(floor(uv * vec2(48.0, 36.0)) * 0.07);
  col = mix(col, col * (0.92 + stroke * 0.12), 0.35);

  vec3 deep = vec3(0.08, 0.12, 0.18);
  float vig = smoothstep(1.2, 0.35, length(uv - 0.5) * 1.4);
  col = mix(deep * 0.3 + col * 0.7, col, vig);

  float edge = length(texture2D(tDiffuse, uv + vec2(texel.x, 0.0)).rgb - c0);
  edge += length(texture2D(tDiffuse, uv + vec2(0.0, texel.y)).rgb - c0);
  col *= 1.0 - edge * 0.12;

  col = pow(col, vec3(0.98));
  gl_FragColor = vec4(col, 1.0);
}
`;