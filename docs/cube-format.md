# 支持的 .cube 子集与错误行为

解析实现：`src/engine/lut/parseCube.ts`。**任何超出支持范围的内容都会明确抛错，绝不静默输出错误颜色。**

## 支持范围

- 仅支持纯 **3D LUT**（`LUT_3D_SIZE`），数据量为 `size³ × 3`，类型为 `TYPE of values`（浮点 RGB 三元组）。
- 支持的关键字（不区分大小写，先转大写）：
  - `TITLE <字符串>`（可含空格；`#` 后为注释）
  - `LUT_3D_SIZE <整数>`
  - `DOMAIN_MIN <r> <g> <b>`（默认 `[0,0,0]`）
  - `DOMAIN_MAX <r> <g> <b>`（默认 `[1,1,1]`）
- 逐行解析：先去 `#` 注释、trim，跳过空行；其余为数据行，必须恰好 3 个有限数值。
- 校验规则：
  - `size` 为 2–65 的整数；
  - domain 各分量有限且 `min < max`（逐通道）；
  - 数值总数 === `size³ × 3`；
  - `LUT_3D_SIZE` 不可重复。

## 数据排列（由测试证明，不靠假设）

标准 `.cube` 3D 数据按 **R 最快、G 次、B 最慢** 排列：

```text
index3D = (r + g*size + b*size*size) * 3    // r,g,b ∈ [0, size-1]
```

`tests/unit/parseCube.test.ts` 用「交换 R/B 通道 LUT」验证该排列，而不是只信某一个商业 LUT 文件。

## 三线性插值与 domain 映射

```text
x[c] = clamp((v[c] - domainMin[c]) / (domainMax[c] - domainMin[c]), 0, 1) * (size - 1)
在 x, y, z 的 8 个角点间做三线性插值
```

GPU 用 `texelFetch` 手动实现同一公式，CPU 参考实现见 `src/engine/reference/trilinear.ts`。

## 明确不支持（抛错）

| 情况                                              | 行为                          |
| ------------------------------------------------- | ----------------------------- |
| `LUT_1D_SIZE` / 1D+3D 组合 LUT                    | 抛 `CubeParseError`           |
| 其他 `LUT_*` 关键字（如 `LUT_3D_INPUT_RANGE`）    | 抛 `CubeParseError`           |
| 非法尺寸 / 重复尺寸 / 数值缺失或过多 / 非有限数值 | 抛 `CubeParseError`（含行号） |
| 非法 DOMAIN 区间                                  | 抛 `CubeParseError`           |

错误信息会直接展示在 UI 的错误提示区，方便用户定位 `.cube` 文件的问题行。
