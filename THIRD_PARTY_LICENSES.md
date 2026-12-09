# 第三方开源组件许可清单（THIRD_PARTY_LICENSES）

本文件列出「财富自由规划工具」**进入最终分发产物 `dist/` 的全部第三方开源依赖**的精确版本与许可证，并附主要构建期工具的许可说明。

- 版本号以依赖锁定文件为准：npm 侧为根目录 `package-lock.json`（lockfileVersion 3），Rust 侧为 `src/wasm/Cargo.lock`。升级依赖后请同步更新本文件。
- 本项目本体以 [MIT License](LICENSE) 发布（Copyright (c) 2026 Rethymus）。
- 下表中标注 **MIT OR Apache-2.0** 的双许可组件，本项目**按 MIT 条款行使**（Apache-2.0 为同等可用的备选许可）；标注 `A OR B OR C` 形式的多选许可同理，均选择其中的 MIT/Apache-2.0 宽松项行使。

## 1. 前端运行时依赖（打包进 `dist/` 的 JS/CSS）

| 组件 | 版本（lock 精确值） | 许可证 | 仓库 |
| --- | --- | --- | --- |
| @arco-design/web-react | 2.66.18 | MIT | <https://github.com/arco-design/arco-design> |
| i18next | 27.1.5 | MIT | <https://github.com/i18next/i18next> |
| react | 18.3.1 | MIT | <https://github.com/facebook/react> |
| react-dom | 18.3.1 | MIT | <https://github.com/facebook/react> |
| react-i18next | 18.0.2 | MIT | <https://github.com/i18next/react-i18next> |
| zustand | 5.1.0 | MIT | <https://github.com/pmndrs/zustand> |

说明：

- `dist/` 构建产物包含经打包（压缩、分包）后的上述组件代码，即 Arco Design 的 CSS/JS 与内置图标、React 运行时（react / react-dom）等；各组件的版权声明与许可文本由其源码随本仓库分发链路保留，本清单即为其对外许可信息汇总。
- 图表能力为本项目**自研零依赖 SVG 图表**实现，不使用任何第三方图表库。

## 2. Rust crate 依赖（编译进 `dist/` 的 WASM 模块）

计算核心 `finance-core`（`src/wasm/`）经 wasm-pack 编译为 `dist/` 中的优化 WASM 模块。直接依赖如下（版本为 `src/wasm/Cargo.lock` 精确解析值）：

| crate | 版本 | 许可证 | 仓库 / 备注 |
| --- | --- | --- | --- |
| wasm-bindgen | 0.2.130 | MIT OR Apache-2.0（按 MIT 行使） | <https://github.com/rustwasm/wasm-bindgen> |
| serde | 1.0.229 | MIT OR Apache-2.0（按 MIT 行使） | <https://github.com/serde-rs/serde>（features: derive） |
| serde_json | 1.0.154 | MIT OR Apache-2.0（按 MIT 行使） | <https://github.com/serde-rs/json>（features: arbitrary_precision） |
| rust_decimal | 1.43.0 | MIT | <https://github.com/paupino/rust-decimal>（features: serde, serde-with-arbitrary-precision） |
| rand | 0.8.8 | MIT OR Apache-2.0（按 MIT 行使） | <https://github.com/rust-random/rand> |
| rand_distr | 0.4.3 | MIT OR Apache-2.0（按 MIT 行使） | <https://github.com/rust-random/rand>（发行版分布抽样） |
| getrandom | 0.2.17 | MIT OR Apache-2.0（按 MIT 行使） | <https://github.com/rust-random/getrandom>（仅 wasm32 目标，features: js） |
| rust_finprim | 0.5.1 | MIT | <https://github.com/daneski13/rust-finprim>（features: rust_decimal） |

### 2.1 传递依赖（`src/wasm/Cargo.lock` 全量解析结果）

除上述直接依赖外，Cargo.lock 还解析出下列传递 crate。其中部分仅在编译期参与（proc-macro 及其构建依赖，如 `serde_derive`、`wasm-bindgen-macro` 系列、`syn`、`toml_edit` 等），不进入最终 WASM 二进制；另一部分随运行时链接进 WASM（如 rust_decimal 拉入的 `rand` 0.9 / `getrandom` 0.3 链、`num-traits`、`js-sys` 等）。**全部均为宽松许可证，无 copyleft（GPL/AGPL）组件**；多选许可均按其中 MIT/Apache-2.0 项行使。

| crate | 版本 | 许可证（按 SPDX 原样声明） |
| --- | --- | --- |
| arrayvec | 0.7.8 | MIT OR Apache-2.0 |
| autocfg | 1.5.1 | Apache-2.0 OR MIT |
| borsh | 1.8.1 | MIT OR Apache-2.0 |
| borsh-derive | 1.8.1 | Apache-2.0 |
| bumpalo | 3.20.4 | MIT OR Apache-2.0 |
| bytes | 1.12.1 | MIT |
| cfg-if | 1.0.5 | MIT OR Apache-2.0 |
| cfg_aliases | 0.2.2 | MIT |
| crabtime | 1.1.4 | MIT OR Apache-2.0 |
| crabtime-internal | 1.1.4 | MIT OR Apache-2.0 |
| equivalent | 1.0.3 | Apache-2.0 OR MIT |
| futures-core | 0.3.34 | MIT OR Apache-2.0 |
| futures-task | 0.3.34 | MIT OR Apache-2.0 |
| futures-util | 0.3.34 | MIT OR Apache-2.0 |
| getrandom | 0.3.4 | MIT OR Apache-2.0 |
| hashbrown | 0.17.1 | MIT OR Apache-2.0 |
| indexmap | 2.14.2 | Apache-2.0 OR MIT |
| itoa | 1.0.19 | MIT OR Apache-2.0 |
| js-sys | 0.3.107 | MIT OR Apache-2.0 |
| libc | 0.2.191 | MIT OR Apache-2.0 |
| libm | 0.2.16 | MIT |
| memchr | 2.8.3 | Unlicense OR MIT |
| num-traits | 0.2.19 | MIT OR Apache-2.0 |
| once_cell | 1.21.4 | MIT OR Apache-2.0 |
| pin-project-lite | 0.2.17 | Apache-2.0 OR MIT |
| ppv-lite86 | 0.2.21 | MIT OR Apache-2.0 |
| proc-macro-crate | 3.5.0 | MIT OR Apache-2.0 |
| proc-macro2 | 1.0.107 | MIT OR Apache-2.0 |
| quote | 1.0.47 | MIT OR Apache-2.0 |
| r-efi | 5.3.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later（按 MIT 行使） |
| rand | 0.9.5 | MIT OR Apache-2.0 |
| rand_chacha | 0.3.1 | MIT OR Apache-2.0 |
| rand_chacha | 0.9.0 | MIT OR Apache-2.0 |
| rand_core | 0.6.4 | MIT OR Apache-2.0 |
| rand_core | 0.9.5 | MIT OR Apache-2.0 |
| rust_decimal_macros | 1.40.0 | MIT |
| rustc_version | 0.4.1 | MIT OR Apache-2.0 |
| rustversion | 1.0.23 | MIT OR Apache-2.0 |
| semver | 1.0.28 | MIT OR Apache-2.0 |
| serde_core | 1.0.229 | MIT OR Apache-2.0 |
| serde_derive | 1.0.229 | MIT OR Apache-2.0 |
| serde_spanned | 0.6.9 | MIT OR Apache-2.0 |
| slab | 0.4.12 | MIT |
| syn | 2.0.119 | MIT OR Apache-2.0 |
| syn | 3.0.10 | MIT OR Apache-2.0 |
| toml | 0.8.23 | MIT OR Apache-2.0 |
| toml_datetime | 0.6.11 | MIT OR Apache-2.0 |
| toml_datetime | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 |
| toml_edit | 0.22.27 | MIT OR Apache-2.0 |
| toml_edit | 0.25.19+spec-1.1.0 | MIT OR Apache-2.0 |
| toml_parser | 1.1.5+spec-1.1.0 | MIT OR Apache-2.0 |
| toml_write | 0.1.2 | MIT OR Apache-2.0 |
| unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 |
| wasi | 0.11.1+wasi-snapshot-preview1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT（按 MIT 行使） |
| wasip2 | 1.0.4+wasi-0.2.12 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT（按 MIT 行使） |
| wasm-bindgen-macro | 0.2.130 | MIT OR Apache-2.0 |
| wasm-bindgen-macro-support | 0.2.130 | MIT OR Apache-2.0 |
| wasm-bindgen-shared | 0.2.130 | MIT OR Apache-2.0 |
| winnow | 0.7.15 | MIT |
| winnow | 1.0.5 | MIT |
| wit-bindgen | 0.57.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT（按 MIT 行使） |
| zerocopy | 0.8.63 | BSD-2-Clause OR Apache-2.0 OR MIT |
| zerocopy-derive | 0.8.63 | BSD-2-Clause OR Apache-2.0 OR MIT |
| zmij | 1.0.23 | MIT |

> 上述版本与许可证信息核对自 crates.io 发布的各 crate 清单元数据（随 cargo 本地 registry 缓存可复核）；逐项解析关系见仓库内 `src/wasm/Cargo.lock`。

## 3. 构建期 dev 工具（不进入 `dist/` 分发产物）

以下工具仅在开发与构建阶段使用（`npm run build` / `wasm-pack build` / 门禁脚本），**不会被打包进 `dist/`**，因此不随最终产物分发：

| 工具 | 版本 | 许可证 | 用途 |
| --- | --- | --- | --- |
| vite | 6.4.6 | MIT | 前端构建打包 |
| typescript | 5.9.3 | Apache-2.0 | 类型检查（`tsc --noEmit`） |
| lightningcss | 1.33.0 | MPL-2.0 | CSS 压缩（vite `cssMinify`，含 Arco 全量样式表） |
| sharp | 0.35.5 | Apache-2.0 | 图像处理（仅构建期开发环境依赖） |
| terser | 5.51.3 | BSD-2-Clause | JS 压缩 |
| wasm-pack | 0.13.1 | MIT OR Apache-2.0（按 MIT 行使） | Rust → WASM 构建（`--target web`） |
| @vitejs/plugin-react | 4.7.0 | MIT | vite React 插件 |
| vite-plugin-pwa | 2.0.0 | MIT | PWA（webmanifest / Service Worker） |
| @types/react | 18.3.31 | MIT | React 类型声明 |
| @types/react-dom | 18.3.7 | MIT | React DOM 类型声明 |

> 其中 lightningcss 为 MPL-2.0 许可：MPL 允许与专有代码以文件级边界组合使用，且本项目仅将其用作构建期 CSS 压缩器，其代码不进入 `dist/` 分发产物；即使构建产物受其影响，也符合 MPL-2.0 的组合条款。

## 4. 免责声明

本项目以 MIT License 发布，**仅供学习交流与个人规划参考，不构成投资、税务或法律建议**。上述第三方组件分别归其各自版权所有者所有，按其声明许可证行使；本工具输出的数字基于公开统计与简化假设，使用本项目即表示同意不将其作为任何真实财务决策的唯一依据。
