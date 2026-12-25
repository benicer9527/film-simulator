# Changelog

所有显著变更记录于此。格式参考 [Keep a Changelog](https://keepachangelog.com/)，版本遵循 SemVer。

## [Unreleased]

## [0.1.0] - 2026-12-23

### Added

- 纯前端 React + TypeScript + Vite 应用，WebGL2 实时 3D LUT 渲染。
- `.cube` 3D LUT 解析器（含严格校验、行号错误提示）与 CPU 三线性插值参考实现。
- 5 款自产内置 LUT（MIT）与用户 `.cube` 导入、LUT 解析缓存。
- JPEG/PNG 导入 + EXIF Orientation 1–8 校正、点击/拖拽上传。
- 强度滑块（0–100%，rAF 节流只更新 uniform）、按住查看原图。
- 导出 JPEG（质量可选）/ PNG，支持原始尺寸或指定最长边，超限明确报错。
- 单元测试、Playwright E2E、GitHub Actions CI、文档与开源许可证（MIT）。

### Known limitations

- 不支持 RAW / HEIC / HDR / Display P3；不含胶片颗粒/暗角/漏光（计划 v0.3）。
- 导出不保留 EXIF / ICC 元数据；分块渲染大图计划 v0.2+。
