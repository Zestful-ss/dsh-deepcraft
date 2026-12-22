<div align="center">

# DeepCraft

**为 DeepSeek Harness 提供可自定义品牌、配色与字体的外观插件。**

> **Evergarden 视觉体系的宣纸与岩空，也可退回宿主；标志、名称、强调色与宠物都可以换成你自己的。**

[![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red.svg)](README.md) [![English](https://img.shields.io/badge/lang-English-blue.svg)](README.en.md)

[![GitHub stars](https://img.shields.io/github/stars/Zestful-ss/dsh-deepcraft?style=flat&label=%E2%98%85&color=08C)](https://github.com/Zestful-ss/dsh-deepcraft)
[![license](https://img.shields.io/badge/license-MIT-2EA44F?style=flat)](LICENSE)

</div>

## 预览

配色取自 Evergarden 视觉体系。浅色是 `#F8F4ED` 宣纸底，强调与按钮为可读性取更深的 `#456A80`，勾边为暖墨色。深色是灰岩底与天蓝强调，画布 `#383E43`，强调 `#93BCD8`。不开壁纸时，整页就是这两种底色。配色卡片并排画出明暗画布与功能色样，悬停预览、点击提交，也可以跟随宿主，亮暗跟随系统。配色只换颜色，不改标志、名称与宠物。

功能色固定覆盖模型、思考、工具、子代理、上下文、授权、任务与警告等状态，自定义强调色不会改动它们。对话里，助手正文、引用、工具卡片与代码块各有层次，代码保留语法高亮。

插件图标、设置导航与默认侧栏标识共用一枚原创的折纸鲸：印章蓝的平滑轮廓、透明镂空的腹部与一道柔玫瑰折痕。

设置页分为**通用、外观、对话、背景、品牌、伙伴**六类。壁纸在「背景」里选打包好的静态与动态图，也可以上传自己的图片或视频；可见度、模糊、滤镜与视频壁纸的显示方式和低功耗按当前壁纸出现。内置壁纸含 Evergarden 自由诗第 01 期的四张公开许可静态预览（CC BY-SA 4.0）；上传自己的文件前会先显示文件名、尺寸、比例、体积与画面预览。动态壁纸可选极光漂移、星云流动、光格雨，并可让每次开启时的起始相位随机变化。「壁纸取色」只调节背景遮罩与玻璃面板。用户气泡有独立底色，会跟随自定义强调色，换壁纸不会改变它的取色依据。

外观页只留三组：配色与强调色、三种字体角色，以及与配色无关的材质——4 / 6 / 8 / 12 / 14px 柔和圆角、三级纸感阴影或平铺描边、玻璃侧栏，圆角和阴影可以各自退回宿主；动画效果可选随系统、减弱或总是，材质固定使用参考主题的 150 / 200 / 250ms 时长。

「品牌」页可以换上自己的名称、标志图片、文字标志与图片着色，强调色仍紧挨着配色卡片；「伙伴」页管理聊天框宠物与宠物包，标志与宠物都不随配色改变。

「纸张质感」有四种纹理：关闭、宣纸、棉纸与细颗粒，另有 1 到 5 档纹理强度（默认 3）以及「仅桌面 / 整块屏幕」范围。纸纹能与画布、壁纸共存：仅桌面把纹理铺在底图层，整块屏幕则把纹理盖在整个窗口的界面上。

「背景 → 光影」保留「晴天树影」：默认关闭，开启后枝叶的光斑与影子落在窗内，随微风轻摆；时段可选正午、晨光、暮色或随机，强度默认 35%，减弱动画时保持静止。壁纸关闭时，背景页还缩小到表面不透明度、壁纸来源与树影三项。

「表面不透明度」在关闭壁纸时让画布与纸纹一起淡出，透出桌面端的亚克力背景，开启壁纸时改为调节薄纱与玻璃的厚薄。

**本地图库**　把 JPEG、PNG 或 WebP 图片放进 `$DSH_HOME/dsh-deepcraft/wallpapers/相册名/`（默认位于 `~/.dsh/` 下），打开「设置 → DeepCraft → 背景 → 壁纸 → 本地图库」，点击缩略图即可使用原图。每个文件夹对应一个相册，单张图片上限为 100 MB。可在相册的 `thumbnails/` 子目录放同名缩略图。增删文件后点击「刷新图库」。插件分别记住图库和内置壁纸的选择，单独上传的文件也会保留。通过同一 DSH 实例访问的已授权页面可以查看这些相册。本机安装过 Evergarden 时，图库还会只读列出 `~/.evergarden/builtin/items/` 的内置图与 `~/.evergarden/journal/items/` 的园刊预览，分别归入 `Evergarden built-in` 与 `Evergarden Journal` 相册；尚未下载但本机缓存里已有目录缩略图的条目（例如 Starlight 的 Starmap）归入 `Evergarden previews` 相册，作为静态预览显示。图片留在 Evergarden 自己的目录，不复制进插件或 DSH 存储。非默认位置可设置 `EVERGARDEN_HOME`；Windows 缓存默认位于 `%LOCALAPPDATA%\Evergarden`，可用 `EVERGARDEN_CACHE_HOME` 指向其他位置。

### Evergarden（默认）

浅色是宣纸暖纸，画布 `#F8F4ED`，强调与按钮 `#456A80`，边框为暖墨色。深色取自 HanaAgent 1.6.31 与 Evergarden 1.3.41 的 midnight，画布 `#383E43`，卡片 `#41484E`，侧栏 `#31363A`，强调 `#93BCD8`，悬停 `#A6C8DF`。圆角取 4 / 6 / 8 / 12 / 14px 柔和梯级，侧栏为暖纸玻璃底。浅色宣纸纹理移植自 HanaAgent 的历史样式（Apache-2.0），深色色值参照两个应用的实测，深色宣纸、棉纸、细颗粒与树影为本插件自制。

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
- 会话行悬停时只显示删除、`…` 与会话置顶；静音提醒与归档收在这个 `…` 菜单里，和宿主的其它会话操作同处。

### 宠物

- 输入区上的宠物只有一项选择，不随配色或标识变化：默认 Whaledou，也可以换成随插件发布的十只岛屿伙伴——开源应用 Cindy 的 Cindy、Annie、Black Cat、Boli、Chaku、Erika、Muffin、Pululu、Tarara 与 Apple Girl 原画（Apache-2.0）——或 Petdex 宠物库里的其他角色，或关闭；可设成只出现在首页。宠物运行时会识别终端命令、电脑操作、文件编辑、搜索与读取等工具，在旁边的小气泡里显示对应状态。
- 设置页的「聊天框宠物包」接受包含 `pet.json` 与图集的文件夹、ZIP 或 Petdex 链接，原文件字节不改动。宠物原画由 Petdex 与各包作者提供，不随本插件发布。

### 长文本

键入的长消息发送后折叠在一个开关后面，按下展开全文，再按收回；每条消息的展开状态各自独立。一次粘贴超过 1200 字符或 16 行的纯文本收进宿主自己的引用节点：输入框里是紧凑的引用芯片，悬停预览全文，模型收到的正文以 Markdown 引用逐行带出。粘贴成引用的消息本身就是宿主的紧凑展示，不参与折叠。机器上运行着 dsh-npie-fold 时整套交互由它接管；可以在设置里关掉。

### 会话进度

在「设置 → DeepCraft → 对话」的「Codex 会话体验」里点击「应用 Codex 会话预设」，会一次保存宿主的工作步骤展示为「标准」、收起时机为「回答结束后」、收起后只显示「最终回答」，并保留无关选项；插件不自动改写这些设置。运行中的一轮只保留最近一条说明与当前动作，早先的说明和过程组在「查看此前过程」按钮后面，按 Enter 或空格展开与收起；思考阶段显示「正在思考」，不把推理预览混入标题。完成后交还宿主的一行耗时与最终答复，可点开逐组回看，不额外请求模型。关闭进度聚合、卸载插件或让位都保留宿主里已保存的三个选项；外部更改使三项不匹配时聚合暂停并提示可重新应用预设。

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
