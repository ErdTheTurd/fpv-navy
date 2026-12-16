export const painterlyVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const painterlyFragment = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float time;
uniform vec2 resolution;
varying vec2 vUv;

vec3 paletteQuantize(vec3 c) {
  vec3 anchors[8];
  anchors[0] = vec3(0.102, 0.137, 0.196);
  anchors[1] = vec3(0.118, 0.302, 0.420);
  anchors[2] = vec3(0.290, 0.486, 0.608);
  anchors[3] = vec3(0.784, 0.867, 0.910);
  anchors[4] = vec3(0.910, 0.788, 0.627);
  anchors[5] = vec3(0.612, 0.722, 0.788);
  anchors[6] = vec3(0.722, 0.525, 0.043);
  anchors[7] = vec3(0.910, 0.863, 0.784);
  float best = 1e6;
  vec3 outC = c;
  for (int i = 0; i < 8; i++) {
    float d = distance(c, anchors[i]);
    if (d < best) { best = d; outC = anchors[i]; }
  }
  return mix(c, outC, 0.55);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec2 uv = vUv;
  vec2 texel = 1.0 / resolution;
  vec3 col = texture2D(tDiffuse, uv).rgb;

  col += (hash(uv * resolution + time) - 0.5) * 0.04;
  col = paletteQuantize(col);

  float edge = 0.0;
  edge += length(texture2D(tDiffuse, uv + vec2(texel.x, 0.0)).rgb - col);
  edge += length(texture2D(tDiffuse, uv + vec2(0.0, texel.y)).rgb - col);
  col *= 1.0 - edge * 0.35;

  col = pow(col, vec3(0.95));
  gl_FragColor = vec4(col, 1.0);
}
`;