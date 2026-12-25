# 测试夹具

`luts/*.cube` 全部由 `scripts/generate-luts.ts` 程序生成（来源：本项目自产，MIT），不含第三方素材：

| 文件                       | 用途                                |
| -------------------------- | ----------------------------------- |
| `identity.cube`            | 恒等 LUT（2³）                      |
| `invert.cube`              | 反色 LUT（2³）                      |
| `swap-rb.cube`             | 交换 R/B 通道，用于验证索引排列     |
| `non-default-domain.cube`  | 非默认 DOMAIN，用于验证 domain 映射 |
| `broken-1d.cube`           | 损坏样本：1D LUT，应抛错            |
| `broken-missing-data.cube` | 损坏样本：数据缺失，应抛错          |

重新生成：`bun scripts/generate-luts.ts`
