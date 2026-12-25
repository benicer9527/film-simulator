import { expect, test } from '@playwright/test';
import { makeTestPng } from './helpers';

test.describe('v0.1.0 smoke flow', () => {
  test('upload -> filter -> strength -> compare -> export', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('胶片模拟')).toBeVisible();
    await expect(page.getByText('无法启动 WebGL2')).toHaveCount(0);

    // Upload a procedurally generated 64x48 PNG
    await page.locator('input[type="file"][accept="image/jpeg,image/png"]').setInputFiles({
      name: 'gradient.png',
      mimeType: 'image/png',
      buffer: makeTestPng(64, 48),
    });
    await expect(page.getByText('gradient.png · 64×48')).toBeVisible();
    await expect(page.locator('.stage canvas')).toBeVisible();

    // Switch to a built-in LUT and adjust strength
    await page.getByRole('radio', { name: '暖金' }).click();
    await expect(page.getByRole('radio', { name: '暖金' })).toHaveAttribute('aria-checked', 'true');
    const slider = page.locator('#strength');
    await slider.fill('60');
    await expect(page.locator('.slider-row output')).toHaveText('60%');

    // Hold to view original
    await page.locator('.stage').hover();
    await page.mouse.down();
    await expect(page.getByText('原图', { exact: true })).toBeVisible();
    await page.mouse.up();
    await expect(page.getByText('原图', { exact: true })).toHaveCount(0);

    // Export PNG at original size
    await page.getByRole('button', { name: '导出', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('导出尺寸：64 × 48 px')).toBeVisible();
    await page.locator('#export-format').selectOption('png');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: '导出', exact: true }).last().click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.png$/);
    const path = await download.path();
    expect(path).toBeTruthy();
  });

  test('preview canvas actually repaints on filter and strength changes (StrictMode rAF regression)', async ({
    page,
  }) => {
    await page.goto('/');
    await page.locator('input[type="file"][accept="image/jpeg,image/png"]').setInputFiles({
      name: 'gradient.png',
      mimeType: 'image/png',
      buffer: makeTestPng(64, 48),
    });
    await expect(page.getByText('gradient.png · 64×48')).toBeVisible();

    const centerPixel = () =>
      page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('.stage canvas')!;
        const gl = c.getContext('webgl2')!;
        const px = new Uint8Array(4);
        gl.readPixels(
          Math.floor(c.width / 2),
          Math.floor(c.height / 2),
          1,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          px,
        );
        return Array.from(px);
      });

    const original = await centerPixel();
    await page.getByRole('radio', { name: '暖金' }).click();
    await expect.poll(centerPixel, { message: '滤镜切换后画面应实时更新' }).not.toEqual(original);
    const filtered = await centerPixel();

    await page.locator('#strength').fill('0');
    await expect.poll(centerPixel, { message: '强度 0 应回到原图' }).toEqual(original);

    await page.locator('#strength').fill('100');
    await expect.poll(centerPixel, { message: '强度 100 应恢复到滤镜效果' }).toEqual(filtered);
  });

  test('built-in .cube files are auto-discovered and applied like any builtin filter', async ({
    page,
  }) => {
    await page.goto('/');
    // example-cool.cube declares TITLE "示例·冷调胶片" and is inlined at build time.
    const radio = page.getByRole('radio', { name: /示例·冷调胶片/ });
    await expect(radio).toBeVisible();
    await expect(radio).toContainText('内置');

    await page.locator('input[type="file"][accept="image/jpeg,image/png"]').setInputFiles({
      name: 'gradient.png',
      mimeType: 'image/png',
      buffer: makeTestPng(64, 48),
    });
    await expect(page.getByText('gradient.png · 64×48')).toBeVisible();

    const centerPixel = () =>
      page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('.stage canvas')!;
        const gl = c.getContext('webgl2')!;
        const px = new Uint8Array(4);
        gl.readPixels(
          Math.floor(c.width / 2),
          Math.floor(c.height / 2),
          1,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          px,
        );
        return Array.from(px);
      });

    const original = await centerPixel();
    await radio.click();
    await expect(radio).toHaveAttribute('aria-checked', 'true');
    await expect
      .poll(centerPixel, { message: '内置 .cube 生效后画面应更新' })
      .not.toEqual(original);
  });

  test('rejects a malformed 1D .cube with a clear error', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type="file"][accept=".cube"]').setInputFiles({
      name: 'bad-1d.cube',
      mimeType: 'text/plain',
      buffer: Buffer.from('LUT_1D_SIZE 2\n0 0 0\n1 1 1\n'),
    });
    await expect(page.getByRole('alert')).toContainText('Unsupported 1D / combined LUT');
  });
});
