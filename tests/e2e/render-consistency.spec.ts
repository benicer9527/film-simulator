import { expect, test } from '@playwright/test';

test('WebGL2 output matches CPU reference implementation (GPU vs CPU invariant)', async ({
  page,
}) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    // Vite dev server serves TS modules directly; @vite-ignore keeps this out of build analysis.
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { WebGL2Renderer } = await load('/src/engine/renderer/WebGL2Renderer.ts');
    const { makeIdentityLut, makeInvertLut, makeSwapRBLut, makeNonDefaultDomainLut } = await load(
      '/src/engine/lut/generators.ts',
    );
    const { applyLutToPixel } = await load('/src/engine/reference/trilinear.ts');

    const canvas = document.createElement('canvas');
    const renderer = new WebGL2Renderer(canvas);

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = 4;
    srcCanvas.height = 4;
    const ctx = srcCanvas.getContext('2d')!;
    const img = ctx.createImageData(4, 4);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const i = (y * 4 + x) * 4;
        img.data[i] = Math.round((x / 3) * 255);
        img.data[i + 1] = Math.round((y / 3) * 255);
        img.data[i + 2] = Math.round((((x + y) % 4) / 3) * 255);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    renderer.setImage(srcCanvas);

    const luts = [
      makeIdentityLut(5),
      makeInvertLut(5),
      makeSwapRBLut(5),
      makeNonDefaultDomainLut(5),
    ];
    let maxDiff = 0;
    const failures: string[] = [];

    for (const lut of luts) {
      renderer.setLut(lut);
      for (const strength of [0, 0.37, 1]) {
        renderer.setStrength(strength);
        renderer.renderAtSize(4, 4);
        const gl = canvas.getContext('webgl2')!;
        const px = new Uint8Array(4 * 4 * 4);
        gl.readPixels(0, 0, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let y = 0; y < 4; y++) {
          for (let x = 0; x < 4; x++) {
            // UNPACK_FLIP_Y_WEBGL: row y in framebuffer corresponds to source row 3-y
            const srcY = 3 - y;
            const si = (srcY * 4 + x) * 4;
            const gi = (y * 4 + x) * 4;
            const expected = applyLutToPixel(
              lut,
              [img.data[si] / 255, img.data[si + 1] / 255, img.data[si + 2] / 255],
              strength,
            );
            for (let c = 0; c < 3; c++) {
              const diff = Math.abs(px[gi + c] - expected[c] * 255);
              if (diff > maxDiff) maxDiff = diff;
              if (diff > 2) {
                failures.push(
                  `${lut.title} s=${strength} (${x},${srcY}) c${c}: gpu=${Array.from(px.slice(gi, gi + 3))} cpu=${expected.map((v: number) => Math.round(v * 255))}`,
                );
              }
            }
          }
        }
      }
    }
    renderer.dispose();
    return { maxDiff, failures: failures.slice(0, 12), total: failures.length };
  });

  expect(result.failures, `maxDiff=${result.maxDiff}, total=${result.total}`).toEqual([]);
  expect(result.maxDiff).toBeLessThanOrEqual(2);
});
