# D93. 本机 Evergarden 图库只读进入本地图库

## 背景

本机 Evergarden 已下载的内置图与园刊预览比插件内置的二十张壁纸丰富，但除自由诗第 01 期四张预览外，这些文件没有允许再分发的许可（D91）。把它们复制进插件包或 DSH 自己的存储都会越过这条边界；直接放弃它们，读者又无法在 DSH 里使用这台机器上已经合法拥有的图像。

## 决定

- 现有「本地图库」来源同时列出三类文件：`$DSH_HOME/dsh-deepcraft/wallpapers/<相册>/` 下读者自己的图片，本机 Evergarden 数据目录中的图片，以及 Evergarden 本机缓存里已经有目录条目的预览图。Evergarden 的内置图位于 `<Evergarden home>/builtin/items/`，以 `Evergarden built-in` 相册列出；已下载园刊位于 `<Evergarden home>/journal/items/<id>/preview.jpg`，以 `Evergarden Journal` 相册列出，标题取同目录的 `evergarden.json`，清单不可读时使用目录名。
- 尚未在 Evergarden 下载、但本机缓存里已有目录缩略图的条目归入 `Evergarden previews` 相册：读取缓存中的 `journal/sources/journal-official/_/catalog.json` 与 `journal/extra/*/sources/*/_/catalog.json`，只列目录点名且缓存对象确实存在的缩略图；已经作为园刊下载的条目不再重复。像 Starlight 的 Starmap 这样只有目录预览的条目也由此显示为静态壁纸预览，音频、3D 与交互场景不在其中。
- 默认 `<Evergarden home>` 是用户主目录下的 `.evergarden`，设置 `EVERGARDEN_HOME` 可以指向非默认安装目录。缓存默认在 Windows 的 `%LOCALAPPDATA%\Evergarden`，设置 `EVERGARDEN_CACHE_HOME` 可以指向其他位置。
- 图库路由只列出元数据，原图由同一路由只读提供；Evergarden 的图片不复制到插件目录、DSH 存储或发布包。清单响应只含 id、相册名、标题、类型与版本，不包含任何绝对路径。
- 请求方只交回一个 id。`evergarden:builtin:<文件名>`、`evergarden:journal:<目录名>` 与 `evergarden:preview:<64 位内容寻址名>` 分别映射到固定目录，文件名与目录名重新校验，预览名必须在缓存对象目录中找到；不能借 id 读取其他文件或目录。园刊只提供 `preview.jpg`，缓存预览只提供目录点名的图片对象，按字节识别 JPEG、PNG 或 WebP；不读取场景包、音频或其他文件。沿用图库的读取、大小、类型与宿主请求校验，继续只读。
- 没有 Evergarden 目录或其中没有图片时不出现额外相册。可选来源读取失败只记录日志，读者自己的相册照常列出；已被选中的本机图片消失时沿用原有缺图提示，刷新图库重新扫描。

## 后果

- 发布包仍然只带许可明确的壁纸；用户在本机看到的 Evergarden 图像来自用户自己的 Evergarden 目录，插件只做本机读取，不改变 D91 的分发边界。
- 图库的图片列表依赖本机 Evergarden 的目录结构；目录变化时只影响这两个自动相册，读者自己的图库不受影响。
- 内置图没有 Evergarden 的缩略图，选择器直接读取原图并交由浏览器延迟加载。目录预览只有 Evergarden 缓存中的 1280×720 静态缩略图，不能代替已下载场景的完整动态效果。

## 重审条件

- Evergarden 公开稳定的图库读取接口，或改变内置图与园刊的本地目录结构时，改用该接口或更新固定路径。
- Evergarden 为更多图像给出明确再分发许可时，按 D91 另行列内置；本机只读来源继续服务许可未放开的图像。
