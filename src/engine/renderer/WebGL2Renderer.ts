import { FULLSCREEN_VERT } from '../shaders/fullscreen.vert';
import { LUT_FRAG } from '../shaders/lut.frag';
import type { CubeLut } from '../lut/types';

export class WebGL2NotSupportedError extends Error {
  constructor(
    message = '当前浏览器不支持 WebGL2，无法进行实时滤镜渲染。请使用最新版 Chrome / Edge / Firefox / Safari。',
  ) {
    super(message);
    this.name = 'WebGL2NotSupportedError';
  }
}

export interface WebGL2Capabilities {
  maxTextureSize: number;
  max3DTextureSize: number;
  floatLinearFiltering: boolean;
  maxRenderbufferSize: number;
}

export interface RendererCallbacks {
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

const CONTEXT_OPTIONS: WebGLContextAttributes = {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  preserveDrawingBuffer: true,
  powerPreference: 'default',
};

/** Standalone capability probe (does not require a live canvas afterward). */
export function getWebGL2Capabilities(canvas?: HTMLCanvasElement): WebGL2Capabilities | null {
  const target = canvas ?? document.createElement('canvas');
  const gl = target.getContext('webgl2', CONTEXT_OPTIONS);
  if (!gl) return null;
  return {
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    max3DTextureSize: gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) as number,
    floatLinearFiltering: gl.getExtension('OES_texture_float_linear') !== null,
    maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
  };
}

export class WebGL2Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly capabilities: WebGL2Capabilities;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private imageTexture: WebGLTexture | null = null;
  private lutTexture: WebGLTexture | null = null;
  private uniforms: {
    uImage: WebGLUniformLocation | null;
    uLut: WebGLUniformLocation | null;
    uStrength: WebGLUniformLocation | null;
    uLutSize: WebGLUniformLocation | null;
    uDomainMin: WebGLUniformLocation | null;
    uDomainMax: WebGLUniformLocation | null;
    uShowOriginal: WebGLUniformLocation | null;
  } | null = null;

  private lut: CubeLut | null = null;
  private imageSource: TexImageSource | null = null;
  private strength = 1;
  private showOriginal = false;
  private disposed = false;

  private readonly handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private readonly handleContextRestored = () => {
    this.initGLResources();
    if (this.imageSource) this.setImage(this.imageSource);
    if (this.lut) this.setLut(this.lut);
    this.callbacks.onContextRestored?.();
  };

  constructor(
    canvas: HTMLCanvasElement,
    private callbacks: RendererCallbacks = {},
  ) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', CONTEXT_OPTIONS);
    if (!gl) throw new WebGL2NotSupportedError();
    this.gl = gl;
    this.capabilities = {
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
      max3DTextureSize: gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) as number,
      floatLinearFiltering: gl.getExtension('OES_texture_float_linear') !== null,
      maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
    };
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.initGLResources();
  }

  private initGLResources() {
    const gl = this.gl;
    const vert = compileShader(gl, gl.VERTEX_SHADER, FULLSCREEN_VERT);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, LUT_FRAG);
    const program = gl.createProgram();
    if (!program) throw new Error('无法创建 WebGL program');
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`WebGL program 链接失败: ${info}`);
    }
    this.program = program;

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    if (!vao || !vbo) throw new Error('无法创建 WebGL 顶点资源');
    this.vao = vao;
    this.vbo = vbo;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    // Single fullscreen triangle
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.uniforms = {
      uImage: gl.getUniformLocation(program, 'uImage'),
      uLut: gl.getUniformLocation(program, 'uLut'),
      uStrength: gl.getUniformLocation(program, 'uStrength'),
      uLutSize: gl.getUniformLocation(program, 'uLutSize'),
      uDomainMin: gl.getUniformLocation(program, 'uDomainMin'),
      uDomainMax: gl.getUniformLocation(program, 'uDomainMax'),
      uShowOriginal: gl.getUniformLocation(program, 'uShowOriginal'),
    };

    this.imageTexture = gl.createTexture();
    this.lutTexture = gl.createTexture();
  }

  /** Upload a decoded image (HTMLImageElement / ImageBitmap / HTMLCanvasElement). */
  setImage(source: TexImageSource): void {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    this.imageSource = source;
    if (!this.imageTexture) this.imageTexture = gl.createTexture();
    const tex = this.imageTexture!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /** Upload a 3D LUT as RGB32F. NEAREST is intentional: trilinear is done in-shader via texelFetch. */
  setLut(lut: CubeLut): void {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    if (lut.size > this.capabilities.max3DTextureSize) {
      throw new Error(
        `LUT 尺寸 ${lut.size} 超过 GPU 支持的 MAX_3D_TEXTURE_SIZE (${this.capabilities.max3DTextureSize})`,
      );
    }
    this.lut = lut;
    if (!this.lutTexture) this.lutTexture = gl.createTexture();
    const tex = this.lutTexture!;
    gl.bindTexture(gl.TEXTURE_3D, tex);
    // ArrayBufferView uploads to texImage3D require these to be false (WebGL2 spec),
    // otherwise ANGLE/SwiftShader raises GL_INVALID_OPERATION and leaves the LUT empty.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGB32F,
      lut.size,
      lut.size,
      lut.size,
      0,
      gl.RGB,
      gl.FLOAT,
      lut.data,
    );
    gl.bindTexture(gl.TEXTURE_3D, null);
  }

  setStrength(strength: number): void {
    this.strength = Math.min(1, Math.max(0, strength));
  }

  setShowOriginal(show: boolean): void {
    this.showOriginal = show;
  }

  /** Resize the drawing buffer (in device pixels) and render one frame. */
  renderAtSize(width: number, height: number): void {
    if (this.disposed) return;
    const gl = this.gl;
    if (gl.isContextLost()) return;
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    this.render();
  }

  render(): void {
    const gl = this.gl;
    if (this.disposed || gl.isContextLost() || !this.program || !this.uniforms) return;
    if (!this.imageTexture || !this.lutTexture || !this.lut) return;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTexture);
    gl.uniform1i(this.uniforms.uImage, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTexture);
    gl.uniform1i(this.uniforms.uLut, 1);

    gl.uniform1f(this.uniforms.uStrength, this.strength);
    gl.uniform1f(this.uniforms.uLutSize, this.lut.size);
    gl.uniform3fv(this.uniforms.uDomainMin, this.lut.domainMin);
    gl.uniform3fv(this.uniforms.uDomainMax, this.lut.domainMax);
    gl.uniform1f(this.uniforms.uShowOriginal, this.showOriginal ? 1 : 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  isContextLost(): boolean {
    return this.gl.isContextLost();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    const gl = this.gl;
    if (!gl.isContextLost()) {
      if (this.imageTexture) gl.deleteTexture(this.imageTexture);
      if (this.lutTexture) gl.deleteTexture(this.lutTexture);
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.program) gl.deleteProgram(this.program);
    }
    this.imageSource = null;
    this.lut = null;
  }
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('无法创建 WebGL shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`WebGL shader 编译失败: ${info}`);
  }
  return shader;
}
