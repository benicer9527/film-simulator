# 贡献指南

感谢参与！请遵守 [行为准则](CODE_OF_CONDUCT.md)。

## 开发环境

```bash
npm install
npm run dev
npm test
npm run lint
npm run typecheck
```

提交前请确保 `npm run typecheck && npm run lint && npm test && npm run build` 全绿（CI 会强制检查）。

## 重要约定

1. **颜色管线单一实现点**：任何颜色/gamma/混合规则的改动必须同步更新 `src/engine/color/pipeline.ts`、`docs/color-pipeline.md` 与回归基准；预览和导出必须走同一链路。
2. **不静默容错**：`.cube` 解析遇到超出支持范围的内容要明确抛错，不要"猜"或输出错误颜色。
3. **索引排列由测试证明**：改动 LUT 数据排列时，必须通过通道交换 LUT 测试，而非只依赖某一个真实 LUT 文件。
4. **像素数据不进 React state**：由 `WebGL2Renderer` / ref 持有，切换参数只更新 uniform。
5. **授权清晰**：新增内置 LUT 或测试照片前，先在 `docs/lut-licenses.md` 登记来源与授权；不明授权的商业素材不得入库。

## 提交与 PR

- 一个 PR 聚焦一件事；附带明确的复现步骤或截图。
- 改动渲染行为时补充对应的单元测试 / E2E。
- 提交前检查未包含密钥、个人信息或未授权素材。

## 安全

请通过 [SECURITY.md](SECURITY.md) 描述的方式报告安全问题，不要公开 Issue。
