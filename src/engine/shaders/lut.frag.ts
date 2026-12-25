/**
 * 3D LUT lookup + strength blend in the LUT's encoded RGB space.
 *
 * Uses texelFetch on a NEAREST-filtered RGB32F 3D texture and performs manual
 * trilinear interpolation (8 corners), so it does NOT depend on the optional
 * OES_texture_float_linear extension. Math mirrors the CPU reference in
 * src/engine/reference/trilinear.ts.
 *
 * Premultiplied-alpha textures keep transparent edges from turning black.
 */
export const LUT_FRAG = `#version 300 es
precision highp float;
precision highp sampler3D;
precision highp sampler2D;

uniform sampler2D uImage;
uniform sampler3D uLut;
uniform float uStrength;
uniform float uLutSize;
uniform vec3 uDomainMin;
uniform vec3 uDomainMax;
uniform float uShowOriginal;

in vec2 v_uv;
out vec4 fragColor;

vec3 fetchLut(ivec3 c) {
  return texelFetch(uLut, c, 0).rgb;
}

vec3 sampleLutTrilinear(vec3 rgb) {
  vec3 norm = clamp((rgb - uDomainMin) / (uDomainMax - uDomainMin), 0.0, 1.0);
  vec3 p = norm * (uLutSize - 1.0);

  ivec3 i0 = ivec3(floor(p));
  ivec3 i1 = min(i0 + ivec3(1), ivec3(int(uLutSize) - 1));
  vec3 f = fract(p);

  vec3 c000 = fetchLut(ivec3(i0.x, i0.y, i0.z));
  vec3 c100 = fetchLut(ivec3(i1.x, i0.y, i0.z));
  vec3 c010 = fetchLut(ivec3(i0.x, i1.y, i0.z));
  vec3 c110 = fetchLut(ivec3(i1.x, i1.y, i0.z));
  vec3 c001 = fetchLut(ivec3(i0.x, i0.y, i1.z));
  vec3 c101 = fetchLut(ivec3(i1.x, i0.y, i1.z));
  vec3 c011 = fetchLut(ivec3(i0.x, i1.y, i1.z));
  vec3 c111 = fetchLut(ivec3(i1.x, i1.y, i1.z));

  vec3 c00 = mix(c000, c100, f.x);
  vec3 c10 = mix(c010, c110, f.x);
  vec3 c01 = mix(c001, c101, f.x);
  vec3 c11 = mix(c011, c111, f.x);
  vec3 c0 = mix(c00, c10, f.y);
  vec3 c1 = mix(c01, c11, f.y);
  return mix(c0, c1, f.z);
}

void main() {
  vec4 src = texture(uImage, v_uv);
  if (uShowOriginal > 0.5) {
    fragColor = src;
    return;
  }

  // Un-premultiply so LUT operates on straight RGB.
  vec3 rgb = src.a > 0.0 ? clamp(src.rgb / src.a, 0.0, 1.0) : vec3(0.0);
  vec3 lutColor = sampleLutTrilinear(rgb);
  vec3 blended = clamp(mix(rgb, lutColor, clamp(uStrength, 0.0, 1.0)), 0.0, 1.0);

  // Re-premultiply to preserve alpha semantics.
  fragColor = vec4(blended * src.a, src.a);
}
`;
