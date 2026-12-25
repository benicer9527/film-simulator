/** Fullscreen triangle covering clip space [-1, 1]; uv spans [0, 1] across the canvas. */
export const FULLSCREEN_VERT = `#version 300 es
precision highp float;

in vec2 a_pos;
out vec2 v_uv;

void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;
