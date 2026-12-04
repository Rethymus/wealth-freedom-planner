# P16 收口报告：五类缺陷修复与发布前恢复

> 基线：`a267b7e` P16 工作流产物 + 2026-12-04 主会话终修。  
> 范围：清理调试残留、恢复体积门禁、回归验证；不修改计算口径、导航语义或分享契约。

## 1. 终修内容

1. 删除产品 bundle 中的调试全局变量：
   - `src/components/hooks.ts`：`window.__wfF`
   - `src/components/advanced/ReversePanel.tsx`：`window.__wfR`
   - `src/components/slots.tsx`：`window.__wfM`、`window.__wfK`、`data-wfDebug`
2. 扩充 `scripts/plugins/purgeArcoCss.ts` 的确定性死规则回收：
   - Grid 仅消费 `xs/md=12/24`，删除其余跨度类；
   - Layout 无 Sider，删除 Sider 全族；
   - Card 无 Meta/Grid/actions 组合 API，删除对应族。
3. 保留 P16 既有功能修复：hero 恒挂载、回调 ref 重绑、不可见即落值、真实视口矩阵、功能一致性门禁、气泡穿透与文字碰撞判定。

## 2. 体积终态

| 产物 | 字节 |
|---|---:|
| JS | 1,424,381 |
| WASM | 387,258 |
| CSS | 178,787 |
| 其余 7 个文件 | 8,663 |
| **合计** | **1,999,089** |
| 门禁上限 | 2,000,000 |
| **余量** | **911 B** |

`npm run check:size` 通过。构建仍有主 JS >500KB 的 Vite 提示，属于后续代码分割优化项，不阻断本轮发布。

## 3. 验证终态

| 检查 | 结果 |
|---|---|
| `npm run build` | 通过 |
| `cargo test --manifest-path src/wasm/Cargo.toml` | 97/97 通过 |
| `node scripts/check-functional.mjs` | 70 项断言，0 失败 |
| `node scripts/check-zero-scroll.mjs --full` | 330/330 通过，0 失败；幻影盒/横向裁切白名单计数均 0 |
| `npm run check:lifecycle` | 单独复跑 89 项断言通过；性能实测 30.56ms ≤ 50ms |
| `check:data` / `check:share` / `check:currency` | 通过 |
| `check:a11y` / `check:i18n` / `check:paramsync` / `check:naming` | 通过；i18n 仅软预算 INFO |
| `git diff --check` | 通过 |

> 负载敏感性登记：`check-lifecycle` 与 330 组 Chromium 矩阵并发运行时曾两次实测 54.53/54.93ms，超过 50ms；矩阵结束后单独复跑 30.56ms 通过。该门禁应串行执行，后续 CI 不得与浏览器全矩阵并行。

## 4. 未执行

- 未提交、未推送、未部署。
- P15 stash 未恢复；保留在 `stash@{0}`，待 P17 数据能力时选择性恢复。
