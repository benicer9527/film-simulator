# 内置 LUT 归属

本目录的 `.cube` 文件全部由 `scripts/generate-luts.ts` 程序化生成（自产，MIT 许可），不含第三方商业 LUT 数据。

- `original.cube` — 恒等 LUT
- `golden-warm.cube` — 自产暖调（非柯达官方 LUT）
- `portra-soft.cube` — 自产低反差人像风格
- `teal-orange.cube` — 自产青橙电影风格
- `faded-film.cube` — 自产褪色复古风格

完整授权台账见 `docs/lut-licenses.md`。用户自行导入的 `.cube` 及内化到 `src/engine/lut/builtin-cubes/` 的 `.cube` 由用户自行负责授权。
