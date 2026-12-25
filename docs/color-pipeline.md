# 颜色管线约定

本文件是颜色空间 / gamma 约定的**唯一实现点**，对应代码 `src/engine/color/pipeline.ts`。预览与导出必须走完全相同的链路。

## 输入与适用范围

- 输入：浏览器可解码的常见 **SDR JPEG / PNG**（sRGB 编码 RGB）。
- LUT 面向：普通 **sRGB 照片**。若导入面向 Log 素材的 LUT，代码正确也会出现颜色错误——请确认 LUT 的输入颜色空间。
- 当前明确不支持：RAW、HEIC、HDR、Display P3 完整管线、CMYK。
- 导入时按 EXIF Orientation（1–8）烘焙方向到 canvas，之后不再二次旋转。

## 固定处理顺序（无额外 gamma 转换）

```text
1. 解码 JPEG/PNG 并应用 EXIF 方向       -> sRGB 编码 RGB (0..1)
2. 归一化到 LUT 输入域:
   u[c] = clamp((v[c] - domainMin[c]) / (domainMax[c] - domainMin[c]), 0, 1)
3. 3D LUT 三线性插值采样:
   lutColor = trilinear(u * (size - 1))，数据按 R 最快 / G 次 / B 最慢排列
4. 强度混合（在 LUT 的编码 RGB 空间中）:
   final = v * (1 - strength) + lutColor * strength
5. clamp 到 [0, 1]，alpha 原样透传
6. 输出 SDR JPEG / PNG（不保留 EXIF / ICC 元数据）
```

**不做**任何额外 gamma / 线性光转换，也不做白平衡、色彩管理（ICC 适配）。这条顺序一旦改变，必须同步更新本文档和所有回归基准。

## 渲染实现要点

- WebGL2 `TEXTURE_3D` + `RGB32F` 上传 LUT，过滤设为 `NEAREST`；片元着色器用 `texelFetch` 做 8 角点手动三线性插值。
  - 这样**不依赖**可选的 `OES_texture_float_linear` 扩展，跨桌面/移动端行为一致，且与 `src/engine/reference/trilinear.ts` 的 CPU 参考实现数学等价。
  - 能力探测仍会记录该扩展是否可用（`getWebGL2Capabilities().floatLinearFiltering`），供兼容性手测记录。
- 2D 照片纹理以 `UNPACK_PREMULTIPLY_ALPHA_WEBGL = true` 上传；着色器先反预乘再做 LUT，输出前重新预乘，保证透明 PNG 边缘不发黑、alpha 语义正确。
- 无 WebGL2 时给出明确降级提示，不静默退化。

## 不变量（回归测试对象）

1. 恒等 LUT ⇒ 输出 ≈ 输入（数值断言 + 容差）。
2. 强度 0 ⇒ 纯原图；强度 100% ⇒ 纯 LUT 效果。
3. GPU 输出与 CPU 参考实现一致（设容差，不要求逐像素相等）。
4. 预览链路与导出链路代码路径相同：两者共用 `src/engine/shaders/lut.frag.ts` 与 `WebGL2Renderer`，导出仅把绘制目标换为原图尺寸的离屏渲染器。

## 已知限制

- 导出文件不保证保留原图的 EXIF / ICC 元数据（UI 与文档均已说明）。
- 不同浏览器的 JPEG 解码器可能存在 1–2 个色阶的差异；回归断言使用容差而非逐像素相等。
- 不同 LUT（尤其游戏/视频 Log LUT）的输入空间可能与本管线不匹配。
