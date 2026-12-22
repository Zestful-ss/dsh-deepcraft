# 架构决策

本文件由 `npm run docs:index` 从各决策文件生成，勿手改。

每条决策记一个方向，正文只有背景、决定、后果与重审条件。编号是稳定标识，代码注释按编号引用；被取代或删除的编号作废、不复用。

| 编号 | 决策 | 取代 |
| --- | --- | --- |
| [D3](D3-host-selectors.md) | 宿主契约集中在契约模块 | D19、D44 |
| [D5](D5-model-copy.md) | 模型文案是数据 |  |
| [D9](D9-style-evidence.md) | CSS 的证据与令牌 | D4、D33、D37、D51、D65、D67 |
| [D12](D12-fail-fast.md) | 快速失败与功能隔离 |  |
| [D36](D36-modules-and-bundling.md) | TypeScript、esbuild 与零运行时依赖 | D1 |
| [D40](D40-observation-bus.md) | 页面级资源各有唯一拥有者 | D6、D41、D26 |
| [D43](D43-overlay-and-upstream.md) | 依附宿主表面与宿主数据 | D2、D17 |
| [D47](D47-build-output.md) | 构建产物不进主分支 |  |
| [D48](D48-documentation.md) | 文档分层 |  |
| [D66](D66-testing.md) | 测试分层 | D45 |
| [D73](D73-contract-declares-engine-package.md) | 一个偏好一条声明，引擎自立一包 | D7 |
| [D75](D75-private-routes.md) | 私有通道与安全边界 | D11 |
| [D76](D76-manifest-holds-facts.md) | 清单登记界面与构建要用的事实 | D42、D13、D29、D39、D72 |
| [D79](D79-session-state-and-policy.md) | 会话级的插件状态：宿主的 domain 表单与官方策略 |  |
| [D80](D80-independent-brand-and-palettes.md) | 品牌身份、配色与宠物选择相互独立 | D77、D78 |
| [D81](D81-native-layout-and-page-ownership.md) | 宿主布局与整页让位 | D70、D71、D74、D49、D23、D32、D55、D56、D57、D58、D63 |
| [D82](D82-ds-bot-return-entry.md) | Bot 面保留一个返回主题的入口 |  |
| [D84](D84-material-layer-as-appearance-options.md) | 材质层是与配色无关的外观选项 | D83 |
| [D86](D86-recent-delete-admission-and-coverage.md) | 删除会话的准入与覆盖 | D85 |
| [D87](D87-evergarden-visual-system.md) | 外观收编为 Evergarden 视觉体系 |  |
| [D88](D88-functional-colors-paper-and-sunlight-independent.md) | 功能色彩、纸感与树影独立于壁纸取色 |  |
| [D89](D89-long-text-interactions.md) | 长文本交互限定接回 |  |
| [D90](D90-conversation-progress.md) | 会话过程显示限定接回 |  |
| [D91](D91-free-verse-wallpapers.md) | 自由诗壁纸以公开许可静态预览进入内置壁纸 |  |
| [D92](D92-six-settings-tabs-and-trimmed-appearance.md) | 设置页分为六类，外观只留下 Evergarden 的材质 |  |
| [D93](D93-local-evergarden-gallery.md) | 本机 Evergarden 图库只读进入本地图库 |  |
| [D94](D94-paper-grades-strength-and-scope.md) | 纸张质感补齐四档纹理、五级强度与两种范围 |  |

## 作废的编号

D1（由 D36 取代）、D2（由 D43 取代）、D4（由 D9 取代）、D6（由 D40 取代）、D7（由 D73 取代）、D11（由 D75 取代）、D13（由 D76 取代）、D14（作废，无取代）、D16（作废，无取代）、D17（由 D43 取代）、D19（由 D3 取代）、D20（作废，无取代）、D21（作废，无取代）、D22（作废，无取代）、D23（由 D81 取代）、D24（作废，无取代）、D25（作废，无取代）、D26（由 D40 取代）、D27（作废，无取代）、D28（作废，无取代）、D29（由 D76 取代）、D31（作废，无取代）、D32（由 D81 取代）、D33（由 D9 取代）、D34（作废，无取代）、D35（作废，无取代）、D37（由 D9 取代）、D38（作废，无取代）、D39（由 D76 取代）、D41（由 D40 取代）、D42（由 D76 取代）、D44（由 D3 取代）、D45（由 D66 取代）、D49（由 D81 取代）、D51（由 D9 取代）、D52（作废，无取代）、D53（作废，无取代）、D54（作废，无取代）、D55（由 D81 取代）、D56（由 D81 取代）、D57（由 D81 取代）、D58（由 D81 取代）、D59（作废，无取代）、D61（作废，无取代）、D62（作废，无取代）、D63（由 D81 取代）、D65（由 D9 取代）、D67（由 D9 取代）、D68（作废，无取代）、D69（作废，无取代）、D70（由 D81 取代）、D71（由 D81 取代）、D72（由 D76 取代）、D74（由 D81 取代）、D77（由 D80 取代）、D78（由 D80 取代）、D83（由 D84 取代）、D85（由 D86 取代）。
