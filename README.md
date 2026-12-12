<div align="center">

# DeepCraft

**为 DeepSeek Harness 提供可自定义品牌、配色与字体的外观插件。**

> **Evergarden 视觉体系的宣纸与青夜，也可退回宿主；标志、名称、强调色与宠物都可以换成你自己的。**

[![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red.svg)](README.md) [![English](https://img.shields.io/badge/lang-English-blue.svg)](README.en.md)

[![GitHub stars](https://img.shields.io/github/stars/Zestful-ss/dsh-deepcraft?style=flat&label=%E2%98%85&color=08C)](https://github.com/Zestful-ss/dsh-deepcraft)
[![license](https://img.shields.io/badge/license-MIT-2EA44F?style=flat)](LICENSE)

</div>

## 预览

配色是 Evergarden 视觉体系（HanaAgent，Apache-2.0）的一套完整明暗：浅色是宣纸暖纸——`#F8F4ED` 画布上铺着纸张噪点纹理，印章青蓝 `#456A80` 作强调，暖墨棕色勾边；深色是灰岩青夜——`#3B4A54` 地面，柔玫瑰 `#C99AAF` 作强调，中性亮边分界。配色卡片并排画出浅色与深色画布、强调与功能色样，悬停即时预览整页、点击提交，也可以选择跟随宿主；亮暗跟随系统。配色只换颜色，不改标志、名称与宠物，与壁纸自由组合。外观页还有一层与配色无关的材质：4 / 6 / 8 / 12 / 14px 柔和圆角、三级纸感阴影或平铺描边、150 / 200 / 250ms 的动效节奏、玻璃侧栏与环境光，出厂即参考主题的取值，每一项都可以单独退回宿主的样子。同一页还能换上自己的标志、文字标志、强调色、宠物与壁纸——打包了一组静态与动态壁纸，也可以上传自己的图片或视频，铺在整页底层，可见度、模糊、播放方式、取色、滤镜、暗角与颗粒都可调。关闭壁纸时，「表面不透明度」让画布、纸纹和环境光一起淡出，透出桌面端的亚克力背景。开启壁纸时，薄纱和玻璃填充随之变薄。输入区另有棱镜边框与平滑光标两项。

**本地图库**　把 JPEG、PNG 或 WebP 图片放进 `$DSH_HOME/dsh-deepcraft/wallpapers/相册名/`（默认位于 `~/.dsh/` 下），打开「设置 → DeepCraft → 外观 → 壁纸 → 本地图库」，点击缩略图即可使用原图。每个文件夹对应一个相册，单张图片上限为 100 MB。可在相册的 `thumbnails/` 子目录放同名缩略图。增删文件后点击「刷新图库」。插件分别记住图库和内置壁纸的选择，单独上传的文件也会保留。通过同一 DSH 实例访问的已授权页面可以查看这些相册。

### Evergarden（默认）

浅色是 warm-paper 的宣纸质感：暖纸画布佩戴纸张噪点，印章青蓝按钮与墨黑色阶文字；深色是 midnight 的青夜：灰岩地面、柔玫瑰强调与低饱和纸白文字。圆角取 4 / 6 / 8 / 12 / 14px 柔和梯级，侧栏暖纸玻璃底，出厂不带环境光。配色与纸张纹理取自开源应用 HanaAgent（Apache-2.0）。

<table>
  <tr>
    <td align="center" width="50%"><img src="./docs/screenshots/evergarden-home-light.png" alt="Evergarden 首页 —— 亮色" /></td>
    <td align="center" width="50%"><img src="./docs/screenshots/evergarden-home-dark.png" alt="Evergarden 首页 —— 暗色" /></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="./docs/screenshots/evergarden-conversation-light.png" alt="Evergarden Markdown 对话 —— 亮色" /></td>
    <td align="center" width="50%"><img src="./docs/screenshots/evergarden-conversation-dark.png" alt="Evergarden Markdown 对话 —— 暗色" /></td>
  </tr>
</table>

> 首页（上），对话界面（下）；浅色在左，深色在右。

### 版面

- 对话页的阅读栏与输入框、首页的欢迎页、对话页眉与视图标签、侧栏的搜索与账号行，以及工具调用行都由宿主绘制和操作，主题为这些区域提供配色和字体。
- 侧栏底部的「返回 DS Bot」、远程工作区和「论文伴读」以图标显示，悬停可查看各自的提示。
- 侧栏把已置顶会话汇总在所有工作区上方，按最近置顶的顺序列出；行内写明所属工作区，并用宿主自己的会话菜单打开、重命名、取消置顶或归档，工作区里的原行仍保留在原位。
- 侧栏最上面是「最近」：最近一天内动过的会话按时间倒序列出，最多十条，宿主的会话列表与置顶汇总保持原样。侧栏的会话行都带删除键（最近块、置顶块与工作区分组行）：按下垃圾桶先确认，确认后删掉本机记录并从置顶与归档中移除；正在运行的会话会被拒绝，卡上提示等这一轮结束，一轮已结束的会话可以直接删除。

### 宠物

- 输入区上的宠物只有一项选择，不随配色或标识变化：默认 Whaledou，也可以换成随插件发布的十只岛屿伙伴——开源应用 Cindy 的 Cindy、Annie、Black Cat、Boli、Chaku、Erika、Muffin、Pululu、Tarara 与 Apple Girl 原画（Apache-2.0）——或 Petdex 宠物库里的其他角色，或关闭；可设成只出现在首页。
- 设置页的「聊天框宠物包」接受包含 `pet.json` 与图集的文件夹、ZIP 或 Petdex 链接，原文件字节不改动。宠物原画由 Petdex 与各包作者提供，不随本插件发布。

### 子代理模型

启用官方「允许 Agent 为子智能体选择模型」并创建会话后，输入框右侧模型控件旁的同心圆图标打开子代理路由面板。面板显示完整的路由名称，可以为当前会话选一条或多条路由；已选的路由还能各自设思考强度，后续子代理调用会带上同一档位。

## 安装

`lib/` 是构建产物，不随源码提交；发版时打包好的产物放在 `dist` 分支，安装地址写明该分支，或构建本地源码后再加入：

```bash
dsh plugin --profile desktop add https://github.com/Zestful-ss/dsh-deepcraft#dist   # 已构建的发布分支
dsh plugin --profile desktop add <本地目录>                                          # 本地源码，先 npm install && npm run build
```

同一时刻只启用一个主题，装好后重启 DeepSeek Harness。原版 `dsh-claude-style` 仍在时，在插件管理里停用它。

## 字体

外观页把界面字体、正文字体与代码字体分开选择；内置 HarmonyOS Sans SC、Inter、Geist Sans、Fixel Text、Atkinson Hyperlegible、Noto Serif、Source Serif 4、Literata、EB Garamond、JetBrains Mono、Geist Mono、Fira Code 与 Commit Mono，每个角色也可以用本机已安装的字体名自定义。字号、字重与行高仍由宿主决定。HarmonyOS Sans SC 是默认界面字体，与 Inter 组合：西文取 Inter，中文取 HarmonyOS Sans SC。

> Anthropic 没有公开发行这三款字体；本仓库只提供下载与研究的[副本](https://github.com/Zestful-ss/dsh-deepcraft/tree/master/packages/assets/src/fonts/anthropic)。


启用时二选一：装进系统，或把 `.ttf` 复制到 `$DSH_HOME/dsh-deepcraft/fonts/`。

## 文档

| 文档 | 说明 |
| --- | --- |
| [设计令牌](docs/STYLE.md) | 配色、字体、形状、动效与层级 |
| [架构决策](docs/adr/README.md) | 每条方向一页：背景、决定、后果与重审条件 |
| [更新日志](CHANGELOG.md) | 版本历史 |
| [贡献指南](CONTRIBUTING.md) | 构建、提交规范与回归工具 |

## 友链

> 想把 Claude Code / Codex 等外部代理的会话历史导入 DSH 接着聊？推荐作者的另一个插件 [dsh-chat-import](https://github.com/Nwflower/dsh-chat-import)。

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=Zestful-ss/dsh-deepcraft&type=Date)](https://star-history.com/#Zestful-ss/dsh-deepcraft&Date)
