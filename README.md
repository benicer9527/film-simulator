# 胶片模拟 · Film Simulator

[![CI](https://github.com/benicer9527/film-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/benicer9527/film-simulator/actions/workflows/ci.yml)

纯前端、开源、**照片不出本机**的胶片模拟滤镜网站。上传 JPEG/PNG → 选择或导入 3D `.cube` LUT → 实时预览 → 调强度 → 导出。

在线演示：[https://benicer9527.github.io/film-simulator/](https://benicer9527.github.io/film-simulator/)

- 无后端、无账号、无云端存储；照片与 LUT 全程在浏览器本地处理（见 [docs/privacy.md](docs/privacy.md)）。
- WebGL2 实时渲染，3D LUT 三线性插值，预览与导出共用同一条渲染链路。
- 内置 5 款**自产**风格 LUT（MIT），支持把自有 `.cube` 直接内化为内置滤镜，也可运行时导入任意合规 3D `.cube`。

## 快速开始

```bash
npm install
npm run dev
```

打开终端输出的本地地址即可使用。

```bash
npm test          # 单元测试
npm run typecheck # TypeScript 类型检查
npm run lint      # ESLint
npm run build     # 生产构建
```

重新生成内置 LUT 与测试夹具（维护者）：`bun scripts/generate-luts.ts`。

## 把自有 `.cube` 内化为内置滤镜

把合法的 3D `.cube` 文件放进 `src/engine/lut/builtin-cubes/`，重启 `npm run dev`（或重新构建）即可——构建时由 Vite 内联为字符串，运行时本地解析，无需改代码、无需联网、照片与 LUT 全程不出本机。

- 显示名优先取 `.cube` 的 `TITLE`，否则取文件名（去扩展名）。
- 支持 `LUT_3D_SIZE` 2–65、`TITLE` / `DOMAIN_MIN` / `DOMAIN_MAX`、`#` 注释；不支持 1D / 1D+3D 混合 LUT。
- 坏文件不会拖垮页面，会在滤镜面板下方列出具体解析错误并跳过。
- 目录内附自产示例 `example-cool.cube`（MIT），可直接删除替换。
- 若公开/分发仓库，商业 LUT 的授权需自行核实并登记到 [docs/lut-licenses.md](docs/lut-licenses.md)。

详见 `src/engine/lut/builtin-cubes/README.md`。

## 支持范围（v0.1.0）

| 项   | 支持                                                                             |
| ---- | -------------------------------------------------------------------------------- |
| 输入 | JPEG、PNG（自动按 EXIF Orientation 1–8 校正方向）                                |
| LUT  | 纯 3D `.cube`（`LUT_3D_SIZE`，2–65），支持 `TITLE` / `DOMAIN_MIN` / `DOMAIN_MAX` |
| 渲染 | WebGL2（`TEXTURE_3D` + `RGB32F` + 着色器手动三线性）                             |
| 交互 | 强度 0–100%、按住查看原图、点击/拖拽上传、导入 `.cube`、缓存已解析 LUT           |
| 导出 | JPEG（质量可选）/ PNG，原始尺寸或指定最长边；不含 EXIF/ICC 元数据                |

**当前不做**：RAW / HEIC / HDR / Display P3 完整支持、胶片颗粒 / 暗角 / 漏光（v0.3）、批量处理、账号与社区市场。详见 [docs/color-pipeline.md](docs/color-pipeline.md)。

## 目录结构

```text
public/luts/          自产内置 LUT + ATTRIBUTIONS.md
src/
  app/                入口与全局布局
  components/         上传、滤镜列表、滑块、导出对话框
  features/           image（解码/EXIF/尺寸）、lut（缓存/导入）、export（导出）
  engine/
    lut/              parseCube、类型、生成器、内置 LUT；builtin-cubes/ 存放内化的 .cube
    renderer/         WebGL2 渲染器、纹理管理、资源释放
    shaders/          顶点/片元着色器
    reference/        CPU 三线性插值参考实现
    color/            颜色管线约定的唯一实现点
  styles/  types/  hooks/
tests/                 fixtures / unit / e2e
docs/                  color-pipeline / cube-format / lut-licenses / privacy
```

## 颜色与数据约定

- 混合：`final = 原色 × (1 − 强度) + LUT色 × 强度`（在 LUT 编码 RGB 空间），不做额外 gamma 转换。
- 数据排列：`.cube` 按 R 最快、G 次、B 最慢，由通道交换 LUT 测试证明。
- 详情见 [docs/color-pipeline.md](docs/color-pipeline.md) 与 [docs/cube-format.md](docs/cube-format.md)。

## 隐私与授权

- 隐私：[docs/privacy.md](docs/privacy.md)
- 素材授权台账：[docs/lut-licenses.md](docs/lut-licenses.md)
- 源代码许可：[LICENSE](LICENSE)（MIT）

## 已知限制

- 无 WebGL2 的环境会显示明确提示，无法使用实时预览。
- 超大图受 `MAX_TEXTURE_SIZE` / 画布尺寸 / 内存上限约束，超限时给出明确错误（分块渲染计划 v0.2+）。
- 导出文件不保留原图 EXIF / ICC 元数据。
- LUT 须为面向 sRGB 照片的 3D LUT；Log 素材的 LUT 会出现颜色不匹配。
