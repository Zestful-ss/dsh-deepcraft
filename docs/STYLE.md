# Style Guide · 设计令牌

`dsh-deepcraft` paints colours and type onto the host's own interface (D81). A
palette decides colours alone, the three font roles decide families alone, and every
host control keeps the geometry, spacing, motion and behaviour the host gives
it. The brand identity — the default whale and wordmark, or the reader's own
name, mark and accent — stays the same under every palette (D80).

## Palette

One palette of the skin's own, plus the host's colours left in place:

**Cindy (the default).** A graphite `#3C3F43` for fills, a deeper `#2E3237`
for the hover and `#EEEEEE` as the dark accent, blue `#1D4ED8` for prose
links on the light canvas and `#93C5FD` on the dark. The neutrals are a warm
ladder: an ivory canvas `#F2F2ED` under a light-warm sidebar in light, and
the same `#181818` under canvas and sidebar in dark.

**Follow the host** leaves the host's `--dsw-*` tokens as whoever painted them
wrote them — the host itself or another theme plugin.

The palette overrides the host's own token names, so a host control repaints
without the skin touching its rules. The table below is generated from
`packages/client/src/theme/tokens.json` by `npm run build`; edit the JSON, not
the table. Each palette states its own light and dark values, so no cell falls
back to another palette's; `—` is a token that palette leaves unset.

<!-- generated:tokens (packages/client/src/theme/tokens.json) -->
| Token | Cindy light | Cindy dark | Obsidian light | Obsidian dark | Warm-carbon light | Warm-carbon dark | Nord light | Nord dark | Rose-pine light | Rose-pine dark | Ocean light | Ocean dark | Ember light | Ember dark | Forest light | Forest dark | Solarized light | Solarized dark | Gruvbox light | Gruvbox dark | Catppuccin light | Catppuccin dark | Tokyo-night light | Tokyo-night dark | Synthwave light | Synthwave dark | Github light | Github dark | Host alias | Use |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `--dsw-alias-bg-base` | `#f2f2ed` | `#181818` | `#f4f7fb` | `#0e0e11` | `#f6f4ee` | `#141413` | `#eceff4` | `#2e3440` | `#faf4ed` | `#1f1d2e` | `#fcfcfb` | `#202427` | `#fcfcfb` | `#141413` | `#fcfcfb` | `#141413` | `#fdf6e3` | `#002b36` | `#f9f5d7` | `#1d2021` | `#eff1f5` | `#1e1e2e` | `#e1e2e7` | `#16161e` | `#fef6ff` | `#0c0c0c` | `#f6f8fa` | `#010409` | host's own |  |
| `--dsw-alias-bg-layer-1` | `#fdfdf8` | `#1f1f1f` | `#ffffff` | `#141418` | `#fffdf9` | `#1b1a18` | `#f8fafc` | `#3b4252` | `#fffaf3` | `#26233a` | `#fcfcfb` | `#24282d` | `#fcfcfb` | `#1c1b1a` | `#fcfcfb` | `#1c1b1a` | `#fdf6e3` | `#113e49` | `#f9f5d7` | `#383633` | `#eff1f5` | `#262736` | `#e1e2e7` | `#272937` | `#fef6ff` | `#271c3a` | `#f6f8fa` | `#1c2027` | host's own |  |
| `--dsw-alias-bg-layer-2` | `#fafaf5` | `#1d1d1d` | `#e9eff8` | `#1c1c22` | `#efeade` | `#24221f` | `#d8dee9` | `#434c5e` | `#f0e5db` | `#34304c` | `#f2f2ef` | `#2b3038` | `#fbfbf9` | `#242320` | `#fbfbf9` | `#242320` | `#f7f1df` | `#073642` | `#f1edd1` | `#282828` | `#e8ebef` | `#181825` | `#dadde5` | `#1a1b26` | `#f6eef8` | `#1a0e2e` | `#edeff2` | `#0d1117` | host's own |  |
| `--dsw-alias-bg-layer-3` | `#eeeee9` | `#1d1d1d` | `#e8eef6` | `#09090b` | `#ebe6dc` | `#10100f` | `#e5e9f0` | `#242933` | `#f2e9e1` | `#191724` | `#ededea` | `#343b45` | `#f9f9f6` | `#2e2c29` | `#f9f9f6` | `#2e2c29` | `#f0ecdb` | `#16414c` | `#eae6ca` | `#3f3d39` | `#e2e4ea` | `#2e2f3e` | `#d3d8e4` | `#2e303f` | `#eee6f16f1` | `#2e2340` | `#e5e7e9` | `#24282e` | host's own |  |
| `--dsw-alias-bg-overlay` | `#fdfdf8` | `#1f1f1f` | `#fcfdff` | `#16161c` | `#fefcf7` | `#181715` | `#fafcff` | `#343a48` | `#fffbf6` | `#222134` | `#fcfcfb` | `#2b3038` | `#ffffff` | `#242320` | `#ffffff` | `#242320` | `#fdf6e3` | `#073642` | `#f9f5d7` | `#282828` | `#eff1f5` | `#181825` | `#e1e2e7` | `#1a1b26` | `#fef6ff` | `#1a0e2e` | `#f6f8fa` | `#0d1117` | host's own |  |
| `--dsw-alias-border-l1` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(15, 23, 42, 0.08)` | `rgba(255, 255, 255, 0.09)` | `rgba(28, 24, 20, 0.08)` | `rgba(255, 250, 240, 0.09)` | `rgba(46, 52, 64, 0.08)` | `rgba(236, 239, 244, 0.09)` | `rgba(87, 82, 121, 0.08)` | `rgba(224, 222, 244, 0.09)` | `#e5e5e1` | `#3b424c` | `#e8e6dc` | `rgba(255, 255, 255, 0.09)` | `#e8e6dc` | `rgba(255, 255, 255, 0.09)` | `#e5e5e1` | `#3b424c` | `#e5e5e1` | `#3b424c` | `#e5e5e1` | `#3b424c` | `#e5e5e1` | `#3b424c` | `#e5e5e1` | `#3b424c` | `#e5e5e1` | `#3b424c` | host's own | the standard edge: card and panel outlines, dividers, field outlines |
| `--dsw-alias-border-l2` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(15, 23, 42, 0.10)` | `rgba(255, 255, 255, 0.12)` | `rgba(28, 24, 20, 0.10)` | `rgba(255, 250, 240, 0.12)` | `rgba(46, 52, 64, 0.10)` | `rgba(236, 239, 244, 0.12)` | `rgba(87, 82, 121, 0.10)` | `rgba(224, 222, 244, 0.12)` | `#d4d5d2` | `#505863` | `#dedcd2` | `rgba(255, 255, 255, 0.18)` | `#dedcd2` | `rgba(255, 255, 255, 0.18)` | `#d4d5d2` | `#073642` | `#d4d5d2` | `#504945` | `#d4d5d2` | `#313244` | `#d4d5d2` | `#363b54` | `#d4d5d2` | `#5c2c6d` | `#d4d5d2` | `#21262d` | host's own |  |
| `--dsw-alias-border-l3` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.20)` | `rgba(15, 23, 42, 0.14)` | `rgba(255, 255, 255, 0.18)` | `rgba(28, 24, 20, 0.14)` | `rgba(255, 250, 240, 0.18)` | `rgba(46, 52, 64, 0.14)` | `rgba(236, 239, 244, 0.18)` | `rgba(87, 82, 121, 0.14)` | `rgba(224, 222, 244, 0.18)` | `#b9bdc5` | `#6b7482` | `#d0cdc1` | `rgba(255, 255, 255, 0.30)` | `#d0cdc1` | `rgba(255, 255, 255, 0.30)` | `#b9bdc5` | `#264e57` | `#b9bdc5` | `#776e60` | `#b9bdc5` | `#585b70` | `#b9bdc5` | `#585f7c` | `#b9bdc5` | `#755184` | `#b9bdc5` | `#4b5158` | host's own |  |
| `--dsw-alias-brand-primary` | `#3c3f43` | `#eeeeee` | `#2563eb` | `#669df6` | `#c25934` | `#d97757` | `#5e81ac` | `#88c0d0` | `#907aa9` | `#c4a7e7` | `#5368c9` | `#5368c9` | `#d97757` | `#d97757` | `#397657` | `#397657` | `#2aa198` | `#268bd2` | `#689d6a` | `#fe8019` | `#8839ef` | `#fab387` | `#12987e` | `#bb9af7` | `#ff71ce` | `#ff2975` | `#0969da` | `#58a6ff` | host's own | the single accent: checks, focus rings, selected marks |
| `--dsw-alias-brand-text` | `#fcfcfc` | `#151515` | `#ffffff` | `#0e0e11` | `#ffffff` | `#1c1814` | `#ffffff` | `#2e3440` | `#ffffff` | `#1f1d2e` | `#fcfcfb` | `#fcfcfb` | `#141413` | `#141413` | `#fcfcfb` | `#fcfcfb` | `#141413` | `#141413` | `#141413` | `#141413` | `#fcfcfb` | `#141413` | `#141413` | `#141413` | `#141413` | `#141413` | `#fcfcfb` | `#141413` | host's own |  |
| `--dsw-alias-button-primary-fill` | `#3c3f43` | `#eeeeee` | `#2563eb` | `#669df6` | `#c25934` | `#d97757` | `#5e81ac` | `#88c0d0` | `#907aa9` | `#c4a7e7` | `#5368c9` | `#5368c9` | `#d97757` | `#d97757` | `#397657` | `#397657` | `#2aa198` | `#268bd2` | `#689d6a` | `#fe8019` | `#8839ef` | `#fab387` | `#12987e` | `#bb9af7` | `#ff71ce` | `#ff2975` | `#0969da` | `#58a6ff` | host's own |  |
| `--dsw-alias-button-primary-hover` | `#2e3237` | `#e2e2e2` | `#1d4ed8` | `#8ab4f8` | `#a44c2c` | `#e59377` | `#4c6e99` | `#81a1c1` | `#7a6593` | `#ebbcba` | `#3e5bd6` | `#596dce` | `#c6613f` | `#e08a6d` | `#2c6046` | `#438061` | `#217c76` | `#378dc7` | `#4f7650` | `#fb9035` | `#7d34dc` | `#f2b99b` | `#0e705d` | `#bca3f7` | `#ae4d8d` | `#f44484` | `#0861c9` | `#6caef8` | host's own |  |
| `--dsw-alias-button-elevated-fill` | `#fdfdf8` | `#1f1f1f` | `#ffffff` | `#16161c` | `#fffdf9` | `#181715` | `#f8fafc` | `#343a48` | `#fffaf3` | `#222134` | `#fcfcfb` | `#2b3038` | `#ffffff` | `#242320` | `#ffffff` | `#242320` | `#fdf6e3` | `#073642` | `#f9f5d7` | `#282828` | `#eff1f5` | `#181825` | `#e1e2e7` | `#1a1b26` | `#fef6ff` | `#1a0e2e` | `#f6f8fa` | `#0d1117` | host's own |  |
| `--dsw-alias-button-floating-fill` | `#fdfdf8` | `#1f1f1f` | `#ffffff` | `#16161c` | `#fffdf9` | `#181715` | `#f8fafc` | `#343a48` | `#fffaf3` | `#222134` | `#fcfcfb` | `#2b3038` | `#ffffff` | `#242320` | `#ffffff` | `#242320` | `#fdf6e3` | `#073642` | `#f9f5d7` | `#282828` | `#eff1f5` | `#181825` | `#e1e2e7` | `#1a1b26` | `#fef6ff` | `#1a0e2e` | `#f6f8fa` | `#0d1117` | host's own |  |
| `--dsw-alias-button-floating-hover` | `#eeeee9` | `#1d1d1d` | `#e9eff8` | `#1c1c22` | `#efeade` | `#24221f` | `#d8dee9` | `#434c5e` | `#f0e5db` | `#34304c` | `#ededea` | `#343b45` | `#ffffff` | `#2e2c29` | `#ffffff` | `#2e2c29` | `#f0ecdb` | `#16414c` | `#eae6ca` | `#3f3d39` | `#e2e4ea` | `#2e2f3e` | `#d3d8e4` | `#2e303f` | `#eee6f16f1` | `#2e2340` | `#e5e7e9` | `#24282e` | host's own |  |
| `--dsw-alias-button-info-fill` | `#3c3f43` | `#eeeeee` | `#2563eb` | `#669df6` | `#c25934` | `#d97757` | `#5e81ac` | `#88c0d0` | `#907aa9` | `#c4a7e7` | `#5368c9` | `#5368c9` | `#d97757` | `#d97757` | `#397657` | `#397657` | `#2aa198` | `#268bd2` | `#689d6a` | `#fe8019` | `#8839ef` | `#fab387` | `#12987e` | `#bb9af7` | `#ff71ce` | `#ff2975` | `#0969da` | `#58a6ff` | host's own |  |
| `--dsw-alias-button-info-hover` | `#2e3237` | `#e2e2e2` | `#1d4ed8` | `#8ab4f8` | `#a44c2c` | `#e59377` | `#4c6e99` | `#81a1c1` | `#7a6593` | `#ebbcba` | `#3e5bd6` | `#596dce` | `#c6613f` | `#e08a6d` | `#2c6046` | `#438061` | `#217c76` | `#378dc7` | `#4f7650` | `#fb9035` | `#7d34dc` | `#f2b99b` | `#0e705d` | `#bca3f7` | `#ae4d8d` | `#f44484` | `#0861c9` | `#6caef8` | host's own |  |
| `--dsw-alias-interactive-bg-active` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(37, 99, 235, 0.10)` | `rgba(102, 157, 246, 0.14)` | `rgba(217, 119, 87, 0.30)` | `rgba(217, 119, 87, 0.30)` | `rgba(83, 104, 201, 0.26)` | `rgba(142, 162, 242, 0.32)` | `rgba(136, 57, 239, 0.26)` | `rgba(137, 180, 250, 0.32)` | `rgba(83, 104, 201, 0.26)` | `rgba(142, 162, 242, 0.32)` | `rgba(217, 119, 87, 0.30)` | `rgba(217, 119, 87, 0.30)` | `rgba(57, 118, 87, 0.20)` | `rgba(134, 197, 162, 0.24)` | `rgba(42, 161, 152, 0.26)` | `rgba(38, 139, 210, 0.32)` | `rgba(104, 157, 106, 0.26)` | `rgba(142, 192, 124, 0.32)` | `rgba(136, 57, 239, 0.26)` | `rgba(137, 180, 250, 0.32)` | `rgba(18, 152, 126, 0.26)` | `rgba(125, 207, 255, 0.32)` | `rgba(255, 113, 206, 0.26)` | `rgba(0, 255, 255, 0.32)` | `rgba(9, 105, 218, 0.26)` | `rgba(88, 166, 255, 0.32)` | host's own |  |
| `--dsh-deepcraft-hover-bg` | `rgba(0, 0, 0, 0.05)` | `rgba(255, 255, 255, 0.06)` | `rgba(15, 23, 42, 0.05)` | `rgba(255, 255, 255, 0.06)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.08)` | `rgba(83, 104, 201, 0.14)` | `rgba(142, 162, 242, 0.16)` | `rgba(136, 57, 239, 0.14)` | `rgba(137, 180, 250, 0.16)` | `rgba(83, 104, 201, 0.14)` | `rgba(142, 162, 242, 0.16)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.08)` | `rgba(57, 118, 87, 0.10)` | `rgba(134, 197, 162, 0.12)` | `rgba(42, 161, 152, 0.14)` | `rgba(38, 139, 210, 0.16)` | `rgba(104, 157, 106, 0.14)` | `rgba(142, 192, 124, 0.16)` | `rgba(136, 57, 239, 0.14)` | `rgba(137, 180, 250, 0.16)` | `rgba(18, 152, 126, 0.14)` | `rgba(125, 207, 255, 0.16)` | `rgba(255, 113, 206, 0.14)` | `rgba(0, 255, 255, 0.16)` | `rgba(9, 105, 218, 0.14)` | `rgba(88, 166, 255, 0.16)` | `var(--dsw-alias-interactive-bg-hover)` | hover wash |
| `--dsh-deepcraft-link` | `#1d4ed8` | `#93c5fd` | `#1d4ed8` | `#8ab4f8` | `#b9542f` | `#e08a6d` | `#3e5bd6` | `#8ea2f2` | `#7d34dc` | `#89b4fa` | `#3e5bd6` | `#8ea2f2` | `#b9542f` | `#e08a6d` | `#286649` | `#86c5a2` | `#217c76` | `#268bd2` | `#4f7650` | `#8ec07c` | `#7d34dc` | `#89b4fa` | `#0e705d` | `#7dcfff` | `#ae4d8d` | `#00ffff` | `#0861c9` | `#58a6ff` | `var(--dsw-alias-link)` | markdown links |
| `--dsw-alias-markdown-code-block` | `#fafaf5` | `#191919` | `#f8fbff` | `#101014` | `#ffffff` | `#1c1b1a` | `#f7f7f5` | `#252a30` | `#eceef2` | `#303042` | `#f7f7f5` | `#252a30` | `#ffffff` | `#1c1b1a` | `#ffffff` | `#1c1b1a` | `#faf3e1` | `#0d3640` | `#f5f1d4` | `#323330` | `#eceef2` | `#303042` | `#dedfe6` | `#272834` | `#faf2fc` | `#1e1e1f` | `#f2f4f6` | `#15191e` | host's own |  |
| `--dsw-alias-markdown-code-block-banner` | `#fafaf5` | `#1d1d1d` | `#eef4fc` | `#16161c` | `#ffffff` | `#242320` | `#f2f2ef` | `#2b3038` | `#e8ebef` | `#181825` | `#f2f2ef` | `#2b3038` | `#ffffff` | `#242320` | `#ffffff` | `#242320` | `#f7f1df` | `#073642` | `#f1edd1` | `#282828` | `#e8ebef` | `#181825` | `#dadde5` | `#1a1b26` | `#f6eef8` | `#1a0e2e` | `#edeff2` | `#0d1117` | host's own |  |
| `--dsw-alias-interactive-bg-hover` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | host's own |  |
| `--dsw-alias-interactive-bg-hover-solid` | `#eeeee9` | `#1d1d1d` | `#e9eff8` | `#1c1c22` | `#f0efe9` | `#2e2c29` | `#e4e8f8` | `#38415a` | `#944ff0` | `#c58f72` | `#e4e8f8` | `#38415a` | `#f0efe9` | `#2e2c29` | `#e6efe9` | `#273b30` | `#43aba1` | `#1d74ad` | `#79a877` | `#c8691b` | `#944ff0` | `#c58f72` | `#2ba18b` | `#937ac3` | `#ff81d4` | `#c5225c` | `#257ade` | `#437fc4` | host's own | the host's solid hover chip |
| `--dsw-alias-label-primary` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `#0f172a` | `#f2f2f5` | `#1c1814` | `#f2efe9` | `#2e3440` | `#eceff4` | `#575279` | `#e0def4` | `#202124` | `#eef0f3` | `#141413` | `#faf9f5` | `#141413` | `#faf9f5` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | host's own |  |
| `--dsw-alias-label-primary-bluish` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `#0f172a` | `#f2f2f5` | `#1c1814` | `#f2efe9` | `#2e3440` | `#eceff4` | `#575279` | `#e0def4` | `#202124` | `#eef0f3` | `#141413` | `#faf9f5` | `#141413` | `#faf9f5` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | `rgba(0, 0, 0, 0.88)` | `rgba(255, 255, 255, 0.82)` | host's own |  |
| `--dsw-alias-label-secondary` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `#334155` | `#c4c4ce` | `#3f3931` | `#d0c9be` | `#3b4252` | `#d8dee9` | `#68638a` | `#c4c0df` | `#61646b` | `#adb2bb` | `#6e6a60` | `#b0aea5` | `#6e6a60` | `#b0aea5` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | host's own |  |
| `--dsw-alias-label-tertiary` | `rgba(0, 0, 0, 0.44)` | `rgba(255, 255, 255, 0.40)` | `#5b6b82` | `#8a8a98` | `#6b6257` | `#a39e93` | `#5e6b80` | `#9aa5b8` | `#797593` | `#908caa` | `#6c7078` | `#8b9099` | `#8f8a7e` | `#8f8d84` | `#8f8a7e` | `#8f8d84` | `rgba(0, 0, 0, 0.44)` | `rgba(255, 255, 255, 0.40)` | `rgba(0, 0, 0, 0.44)` | `rgba(255, 255, 255, 0.40)` | `rgba(0, 0, 0, 0.44)` | `rgba(255, 255, 255, 0.40)` | `rgba(0, 0, 0, 0.44)` | `rgba(255, 255, 255, 0.40)` | `rgba(0, 0, 0, 0.44)` | `rgba(255, 255, 255, 0.40)` | `rgba(0, 0, 0, 0.44)` | `rgba(255, 255, 255, 0.40)` | host's own |  |
| `--dsw-alias-label-caption` | `rgba(0, 0, 0, 0.32)` | `rgba(255, 255, 255, 0.30)` | `#7c8ca5` | `#626270` | `#8e8478` | `#726d63` | `#7b889e` | `#727e94` | `#9893a5` | `#6e6a86` | `#70747c` | `#8b9099` | `#a6a094` | `#6b6a65` | `#a6a094` | `#6b6a65` | `rgba(0, 0, 0, 0.32)` | `rgba(255, 255, 255, 0.30)` | `rgba(0, 0, 0, 0.32)` | `rgba(255, 255, 255, 0.30)` | `rgba(0, 0, 0, 0.32)` | `rgba(255, 255, 255, 0.30)` | `rgba(0, 0, 0, 0.32)` | `rgba(255, 255, 255, 0.30)` | `rgba(0, 0, 0, 0.32)` | `rgba(255, 255, 255, 0.30)` | `rgba(0, 0, 0, 0.32)` | `rgba(255, 255, 255, 0.30)` | host's own |  |
| `--dsw-alias-label-shimmer` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, #141413 30%, transparent)` | `color-mix(in srgb, #faf9f5 45%, transparent)` | `color-mix(in srgb, #202124 30%, transparent)` | `color-mix(in srgb, #eef0f3 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, #202124 30%, transparent)` | `color-mix(in srgb, #eef0f3 45%, transparent)` | `color-mix(in srgb, #141413 30%, transparent)` | `color-mix(in srgb, #faf9f5 45%, transparent)` | `color-mix(in srgb, #141413 30%, transparent)` | `color-mix(in srgb, #faf9f5 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | host's own | the highlight band's tint over running words: the host's own rows and the skin's band (shared/sweep-band.ts) alike |
| `--dsw-alias-label-deep-diving` | `#1d4ed8` | `#93c5fd` | `#1d4ed8` | `#8ab4f8` | `#a44c2c` | `#e59377` | `#4c6e99` | `#81a1c1` | `#d7827e` | `#ebbcba` | `#3e5bd6` | `#8ea2f2` | `#b9542f` | `#e08a6d` | `#286649` | `#86c5a2` | `#217c76` | `#268bd2` | `#4f7650` | `#8ec07c` | `#7d34dc` | `#89b4fa` | `#0e705d` | `#7dcfff` | `#ae4d8d` | `#00ffff` | `#0861c9` | `#58a6ff` | host's own | the running row's label, which the host otherwise paints in its own blue (the band shimmer below is its companion) |
| `--dsw-alias-label-deep-diving-shimmer` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, #141413 30%, transparent)` | `color-mix(in srgb, #faf9f5 45%, transparent)` | `color-mix(in srgb, #202124 30%, transparent)` | `color-mix(in srgb, #eef0f3 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, #202124 30%, transparent)` | `color-mix(in srgb, #eef0f3 45%, transparent)` | `color-mix(in srgb, #141413 30%, transparent)` | `color-mix(in srgb, #faf9f5 45%, transparent)` | `color-mix(in srgb, #141413 30%, transparent)` | `color-mix(in srgb, #faf9f5 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | `color-mix(in srgb, rgba(0, 0, 0, 0.88) 30%, transparent)` | `color-mix(in srgb, rgba(255, 255, 255, 0.82) 45%, transparent)` | host's own | the band's tint inside the running row, which the host points --dsw-alias-label-shimmer at; the warm palettes wear the same band as everywhere else |
| `--dsw-alias-state-business-primary` | `#417cdd` | `#417cdd` | `#2563eb` | `#669df6` | `#c25934` | `#d97757` | `#5e81ac` | `#88c0d0` | `#907aa9` | `#c4a7e7` | `#5368c9` | `#8ea2f2` | `#d97757` | `#d97757` | `#397657` | `#86c5a2` | `#217c76` | `#268bd2` | `#4f7650` | `#8ec07c` | `#8839ef` | `#89b4fa` | `#0e705d` | `#7dcfff` | `#ae4d8d` | `#00ffff` | `#0969da` | `#58a6ff` | host's own |  |
| `--dsw-alias-state-business-tertiary` | `#eeeee9` | `#1d1d1d` | `#e9eff8` | `#1c1c22` | `#e9dfd2` | `#3a2a22` | `#e2e7fc` | `#313f6b` | `#924bf0` | `#c58f72` | `#e2e7fc` | `#313f6b` | `#e9dfd2` | `#3a2a22` | `#e3eee6` | `#243a2e` | `#3faaa0` | `#1d74ad` | `#77a675` | `#c8691b` | `#924bf0` | `#c58f72` | `#279f88` | `#937ac3` | `#ff7ed3` | `#c5225c` | `#2177dd` | `#437fc4` | host's own |  |
| `--dsw-alias-link` | `#1d4ed8` | `#93c5fd` | `#1d4ed8` | `#8ab4f8` | `#a44c2c` | `#e59377` | `#4c6e99` | `#81a1c1` | `#d7827e` | `#ebbcba` | `#3e5bd6` | `#8ea2f2` | `#b9542f` | `#e08a6d` | `#286649` | `#86c5a2` | `#217c76` | `#268bd2` | `#4f7650` | `#8ec07c` | `#7d34dc` | `#89b4fa` | `#0e705d` | `#7dcfff` | `#ae4d8d` | `#00ffff` | `#0861c9` | `#58a6ff` | host's own | text link at rest |
| `--dsw-specific-input-major` | `#fdfdf8` | `#1f1f1f` | `#ffffff` | `#16161c` | `#ffffff` | `#0f0e0d` | `#f7f7f5` | `#252a30` | `#eceef2` | `#303042` | `#f7f7f5` | `#252a30` | `#ffffff` | `#0f0e0d` | `#ffffff` | `#0f0e0d` | `#faf3e1` | `#0d3640` | `#f5f1d4` | `#323330` | `#eceef2` | `#303042` | `#dedfe6` | `#272834` | `#faf2fc` | `#1e1e1f` | `#f2f4f6` | `#15191e` | host's own |  |
| `--dsw-specific-selector` | `#fdfdf8` | `#353535` | `#eef4fc` | `#22222a` | `#fbfbf9` | `#2e2c29` | `#eef0fa` | `#333a4a` | `#9048ef` | `#ca9273` | `#eef0fa` | `#333a4a` | `#fbfbf9` | `#2e2c29` | `#eef4ef` | `#263a2e` | `#3ba89e` | `#1e76b0` | `#74a473` | `#cc6b1b` | `#9048ef` | `#ca9273` | `#239e86` | `#977dc7` | `#ff7cd2` | `#ca235e` | `#1c74dd` | `#4582c9` | host's own |  |
| `--dsw-specific-sidebar-fill` | `#eeeee9` | `#181818` | `#e8eef6` | `#09090b` | `#ebe6dc` | `#10100f` | `#e5e9f0` | `#242933` | `#f2e9e1` | `#191724` | `#f2f2ef` | `#1d2124` | `#fbfbf9` | `#141413` | `#fbfbf9` | `#141413` | `#f7f1df` | `#1d2124` | `#f1edd1` | `#1d2124` | `#e8ebef` | `#1d2124` | `#dadde5` | `#1d2124` | `#f6eef8` | `#1d2124` | `#edeff2` | `#1d2124` | host's own |  |
| `--dsw-alias-brand-primary-new-colorprimary-new-color` | `#3c3f43` | `#eeeeee` | `#2563eb` | `#669df6` | `#c25934` | `#d97757` | `#5e81ac` | `#88c0d0` | `#907aa9` | `#c4a7e7` | `#5368c9` | `#5368c9` | `#d97757` | `#d97757` | `#397657` | `#397657` | `#2aa198` | `#268bd2` | `#689d6a` | `#fe8019` | `#8839ef` | `#fab387` | `#12987e` | `#bb9af7` | `#ff71ce` | `#ff2975` | `#0969da` | `#58a6ff` | host's own |  |
| `--dsh-deepcraft-canvas` | `#f2f2ed` | `#181818` | `#f4f7fb` | `#0e0e11` | `#f6f4ee` | `#141413` | `#eceff4` | `#2e3440` | `#faf4ed` | `#1f1d2e` | `#fcfcfb` | `#202427` | `#fcfcfb` | `#141413` | `#fcfcfb` | `#141413` | `#fdf6e3` | `#002b36` | `#f9f5d7` | `#1d2021` | `#eff1f5` | `#1e1e2e` | `#e1e2e7` | `#16161e` | `#fef6ff` | `#0c0c0c` | `#f6f8fa` | `#010409` | `var(--dsw-alias-bg-base)` | the page canvas |
| `--dsh-deepcraft-raised` | `#fdfdf8` | `#1f1f1f` | `#ffffff` | `#16161c` | `#fffdf9` | `#181715` | `#f8fafc` | `#343a48` | `#fffaf3` | `#222134` | `#fcfcfb` | `#2b3038` | `var(--dsw-alias-bg-overlay)` | `#1e1e1d` | `var(--dsw-alias-bg-overlay)` | `#1e1e1d` | `#fdf6e3` | `#073642` | `#f9f5d7` | `#282828` | `#eff1f5` | `#181825` | `#e1e2e7` | `#1a1b26` | `#fef6ff` | `#1a0e2e` | `#f6f8fa` | `#0d1117` | `var(--dsw-alias-bg-overlay)` | popovers and menus raised above the dark canvas |
| `--dsh-deepcraft-card` | `#fdfdf8` | `#1f1f1f` | `#ffffff` | `#141418` | `#fffdf9` | `#1b1a18` | `#f8fafc` | `#3b4252` | `#fffaf3` | `#26233a` | `#fcfcfb` | `#2b3038` | `#fcfcfb` | `#1e1e1d` | `#fcfcfb` | `#1e1e1d` | `#fdf6e3` | `#073642` | `#f9f5d7` | `#282828` | `#eff1f5` | `#181825` | `#e1e2e7` | `#1a1b26` | `#fef6ff` | `#1a0e2e` | `#f6f8fa` | `#0d1117` | `var(--dsw-alias-bg-overlay)` | cards on the canvas: the subagent model card |
| `--dsh-deepcraft-ink-strong` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(15, 23, 42, 0.95)` | `#f2f2f5` | `rgba(28, 24, 20, 0.95)` | `#f2efe9` | `rgba(46, 52, 64, 0.95)` | `#eceff4` | `rgba(87, 82, 121, 0.95)` | `#e0def4` | `#202124` | `#eef0f3` | `var(--dsw-alias-label-primary)` | `#f5f4ef` | `var(--dsw-alias-label-primary)` | `#f5f4ef` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `var(--dsw-alias-label-primary)` | active row ink |
| `--dsh-deepcraft-session-ink` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `#5b6b82` | `#8a8a98` | `#6b6257` | `#a39e93` | `#5e6b80` | `#9aa5b8` | `#797593` | `#908caa` | `#61646b` | `#adb2bb` | `var(--dsw-alias-label-secondary)` | `#8c8983` | `var(--dsw-alias-label-secondary)` | `#8c8983` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `rgba(0, 0, 0, 0.56)` | `rgba(255, 255, 255, 0.55)` | `var(--dsw-alias-label-secondary)` | session title at rest |
| `--dsh-deepcraft-logo-ink` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(15, 23, 42, 0.95)` | `#f2f2f5` | `rgba(28, 24, 20, 0.95)` | `#f2efe9` | `rgba(46, 52, 64, 0.95)` | `#eceff4` | `rgba(87, 82, 121, 0.95)` | `#e0def4` | `#202124` | `#eef0f3` | `#141413` | `#faf9f5` | `#141413` | `#faf9f5` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `rgba(0, 0, 0, 0.95)` | `rgba(255, 255, 255, 1.00)` | `var(--dsw-alias-label-primary)` | sidebar brand art: the whale and the wordmark |
| `--dsw-specific-menu` | `rgba(251, 251, 246, 0.90)` | `rgba(21, 21, 21, 0.80)` | `rgba(252, 253, 255, 0.90)` | `rgba(14, 14, 17, 0.86)` | `#ffffff` | `var(--dsh-deepcraft-raised)` | `#fcfcfb` | `#2b3038` | `#eff1f5` | `#181825` | `#fcfcfb` | `#2b3038` | `#ffffff` | `var(--dsh-deepcraft-raised)` | `#ffffff` | `var(--dsh-deepcraft-raised)` | `#fdf6e3` | `#073642` | `#f9f5d7` | `#282828` | `#eff1f5` | `#181825` | `#e1e2e7` | `#1a1b26` | `#fef6ff` | `#1a0e2e` | `#f6f8fa` | `#0d1117` | host's own |  |
| `--dsw-specific-bubble` | `#fdfdf8` | `#1f1f1f` | `#ffffff` | `#141418` | `#fffdf9` | `#1b1a18` | `#f8fafc` | `#3b4252` | `#fffaf3` | `#26233a` | `#e3e8fc` | `#303c55` | `#f0f0ef` | `rgba(255, 255, 255, 0.06)` | `#e6f1e8` | `#293e33` | `#43aba1` | `#1e76b0` | `#79a877` | `#cc6b1b` | `#944ff0` | `#ca9273` | `#2ba18b` | `#977dc7` | `#ff81d4` | `#ca235e` | `#257ade` | `#4582c9` | host's own | user message bubble |
| `--dsh-deepcraft-chip` | `rgba(0, 0, 0, 0.05)` | `rgba(255, 255, 255, 0.06)` | `rgba(15, 23, 42, 0.05)` | `rgba(255, 255, 255, 0.06)` | `#f6f6f4` | `var(--dsw-specific-selector)` | `#eef0fa` | `#333a4a` | `#9048ef` | `#ca9273` | `#eef0fa` | `#333a4a` | `#f6f6f4` | `var(--dsw-specific-selector)` | `#eef4ef` | `#263a2e` | `#3ba89e` | `#1e76b0` | `#74a473` | `#cc6b1b` | `#9048ef` | `#ca9273` | `#239e86` | `#977dc7` | `#ff7cd2` | `#ca235e` | `#1c74dd` | `#4582c9` | `var(--dsw-specific-selector)` | segmented control and switch at rest |
| `--dsw-alias-label-primary-foreground` | `#fcfcfc` | `#151515` | `#ffffff` | `#0e0e11` | `#ffffff` | `#1c1814` | `#ffffff` | `#2e3440` | `#ffffff` | `#1f1d2e` | `#fcfcfb` | `#fcfcfb` | `#141413` | `#141413` | `#141413` | `#141413` | `#141413` | `#141413` | `#141413` | `#141413` | `#fcfcfb` | `#141413` | `#141413` | `#141413` | `#141413` | `#141413` | `#fcfcfb` | `#141413` | host's own | the ink on a filled primary button: light on the accent in both palettes |
| `--dsw-alias-markdown-inline-code` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.20)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | `rgba(175, 184, 193, 0.2)` | `rgba(110, 118, 129, 0.22)` | host's own |  |
| `--dsw-alias-bg-module-platform` | `#eeeee9` | `#272727` | `#eef4fc` | `#15151b` | `#efeade` | `#1d1c19` | `#d8dee9` | `#353c4a` | `#f0e5db` | `#2a2640` | `#ededea` | `#2b3038` | `#f9f9f6` | `#242320` | `#f9f9f6` | `#242320` | `#f0ecdb` | `#073642` | `#eae6ca` | `#282828` | `#e2e4ea` | `#181825` | `#d3d8e4` | `#1a1b26` | `#eee6f16f1` | `#1a0e2e` | `#e5e7e9` | `#0d1117` | host's own |  |
| `--dsw-alias-card-fill` | `#fafaf5` | `#1f1f1f` | `#ffffff` | `#141418` | `#fffdf9` | `#1b1a18` | `#f8fafc` | `#3b4252` | `#fffaf3` | `#26233a` | `#ffffff` | `#2b3038` | `#ffffff` | `#242320` | `#ffffff` | `#242320` | `#ffffff` | `#073642` | `#ffffff` | `#282828` | `#ffffff` | `#181825` | `#ffffff` | `#1a1b26` | `#ffffff` | `#1a0e2e` | `#ffffff` | `#0d1117` | host's own |  |
| `--dsw-alias-card-fill-hover` | `#eeeee9` | `#292929` | `#e9eff8` | `#1c1c22` | `#efeade` | `#24221f` | `#d8dee9` | `#434c5e` | `#f0e5db` | `#34304c` | `#e4e8f8` | `#38415a` | `#f0efe9` | `#2e2c29` | `#e6efe9` | `#273b30` | `#43aba1` | `#1d74ad` | `#79a877` | `#c8691b` | `#944ff0` | `#c58f72` | `#2ba18b` | `#937ac3` | `#ff81d4` | `#c5225c` | `#257ade` | `#437fc4` | host's own |  |
| `--dsw-alias-settings-card-fill` | `#fafaf5` | `#1d1d1d` | `#ffffff` | `#141418` | `#fffdf9` | `#1b1a18` | `#f8fafc` | `#3b4252` | `#fffaf3` | `#26233a` | `#fcfcfb` | `#24282d` | `#ffffff` | `#1c1b1a` | `#ffffff` | `#1c1b1a` | `#fdf6e3` | `#113e49` | `#f9f5d7` | `#383633` | `#eff1f5` | `#262736` | `#e1e2e7` | `#272937` | `#fef6ff` | `#271c3a` | `#f6f8fa` | `#1c2027` | host's own |  |
| `--dsw-alias-settings-card-stroke` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(15, 23, 42, 0.10)` | `rgba(255, 255, 255, 0.12)` | `#dedcd2` | `rgba(255, 255, 255, 0.18)` | `#d4d5d2` | `#505863` | `#d4d5d2` | `#313244` | `#d4d5d2` | `#505863` | `#dedcd2` | `rgba(255, 255, 255, 0.18)` | `#dedcd2` | `rgba(255, 255, 255, 0.18)` | `#d4d5d2` | `#073642` | `#d4d5d2` | `#504945` | `#d4d5d2` | `#313244` | `#d4d5d2` | `#363b54` | `#d4d5d2` | `#5c2c6d` | `#d4d5d2` | `#21262d` | host's own |  |
| `--dsw-specific-sidebar-nav-item-active` | `#fdfdf8` | `#353535` | `#eef4fc` | `#22222a` | `#f4efe6` | `#2a2722` | `#e5e9f0` | `#434c5e` | `#f4e9df` | `#34304c` | `#eef0fa` | `#333a4a` | `#fbfbf9` | `#2e2c29` | `#eef4ef` | `#263a2e` | `#3ba89e` | `#1e76b0` | `#74a473` | `#cc6b1b` | `#9048ef` | `#ca9273` | `#239e86` | `#977dc7` | `#ff7cd2` | `#ca235e` | `#1c74dd` | `#4582c9` | host's own |  |
| `--dsw-specific-sidebar-nav-item-active-accent` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(15, 23, 42, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(217, 119, 87, 0.30)` | `rgba(217, 119, 87, 0.30)` | `rgba(83, 104, 201, 0.26)` | `rgba(142, 162, 242, 0.32)` | `rgba(136, 57, 239, 0.26)` | `rgba(137, 180, 250, 0.32)` | `rgba(83, 104, 201, 0.26)` | `rgba(142, 162, 242, 0.32)` | `rgba(217, 119, 87, 0.30)` | `rgba(217, 119, 87, 0.30)` | `rgba(57, 118, 87, 0.20)` | `rgba(134, 197, 162, 0.24)` | `rgba(42, 161, 152, 0.26)` | `rgba(38, 139, 210, 0.32)` | `rgba(104, 157, 106, 0.26)` | `rgba(142, 192, 124, 0.32)` | `rgba(136, 57, 239, 0.26)` | `rgba(137, 180, 250, 0.32)` | `rgba(18, 152, 126, 0.26)` | `rgba(125, 207, 255, 0.32)` | `rgba(255, 113, 206, 0.26)` | `rgba(0, 255, 255, 0.32)` | `rgba(9, 105, 218, 0.26)` | `rgba(88, 166, 255, 0.32)` | host's own |  |
| `--dsw-specific-sidebar-glass-fill` | `rgba(253, 253, 248, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(255, 255, 255, 0.55)` | `rgba(20, 20, 24, 0.55)` | `rgba(255, 253, 249, 0.55)` | `rgba(27, 26, 24, 0.55)` | `rgba(248, 250, 252, 0.55)` | `rgba(59, 66, 82, 0.55)` | `rgba(255, 250, 243, 0.55)` | `rgba(38, 35, 58, 0.55)` | `rgba(252, 252, 251, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(255, 255, 255, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(255, 255, 255, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(253, 246, 227, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(249, 245, 215, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(239, 241, 245, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(225, 226, 231, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(254, 246, 255, 0.55)` | `rgba(255, 255, 255, 0.15)` | `rgba(246, 248, 250, 0.55)` | `rgba(255, 255, 255, 0.15)` | host's own |  |
| `--dsw-specific-sidebar-glass-hover` | `rgba(253, 253, 248, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(255, 255, 255, 0.32)` | `rgba(28, 28, 34, 0.65)` | `rgba(255, 253, 249, 0.32)` | `rgba(36, 34, 31, 0.65)` | `rgba(248, 250, 252, 0.32)` | `rgba(67, 76, 94, 0.65)` | `rgba(255, 250, 243, 0.32)` | `rgba(52, 48, 76, 0.65)` | `rgba(252, 252, 251, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(255, 255, 255, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(255, 255, 255, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(253, 246, 227, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(249, 245, 215, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(239, 241, 245, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(225, 226, 231, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(254, 246, 255, 0.32)` | `rgba(255, 255, 255, 0.20)` | `rgba(246, 248, 250, 0.32)` | `rgba(255, 255, 255, 0.20)` | host's own |  |
| `--dsw-specific-sidebar-glass-collapsed-fill` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `transparent` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | `transparent` | `rgba(255, 255, 255, 0.15)` | host's own |  |
| `--dsw-specific-sidebar-glass-collapsed-hover` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | `var(--dsh-deepcraft-hover-bg)` | `rgba(255, 255, 255, 0.20)` | host's own |  |
| `--dsw-alias-switch-thumb` | `#fdfdf8` | `#fcfcfc` | `#ffffff` | `#f2f2f5` | `#ffffff` | `#f2efe9` | `#ffffff` | `#eceff4` | `#ffffff` | `#e0def4` | `#fdfdf8` | `#fcfcfc` | `#fdfdf8` | `#fcfcfc` | `#fdfdf8` | `#fcfcfc` | `#fdfdf8` | `#fcfcfc` | `#fdfdf8` | `#fcfcfc` | `#fdfdf8` | `#fcfcfc` | `#fdfdf8` | `#fcfcfc` | `#fdfdf8` | `#fcfcfc` | `#fdfdf8` | `#fcfcfc` | host's own |  |
| `--dsw-alias-tooltip-bg` | `#3c3f43` | `#181818` | `#0f172a` | `#16161c` | `#1c1814` | `#181715` | `#2e3440` | `#343a48` | `#575279` | `#222134` | `#202124` | `#202427` | `#141413` | `#141413` | `#141413` | `#141413` | `#5f747c` | `#002b36` | `#3c3836` | `#1d2021` | `#4c4f69` | `#1e1e2e` | `#3760bf` | `#16161e` | `#3b2a55` | `#0c0c0c` | `#1f2328` | `#010409` | host's own |  |
| `--dsw-alias-tooltip-label` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | host's own |  |
| `--dsw-alias-toast-bg` | `#3c3f43` | `#1f1f1f` | `#ffffff` | `#16161c` | `#ffffff` | `#181715` | `#ffffff` | `#343a48` | `#ffffff` | `#222134` | `#202124` | `#2b3038` | `#141413` | `#242320` | `#141413` | `#242320` | `#5f747c` | `#073642` | `#3c3836` | `#282828` | `#4c4f69` | `#181825` | `#3760bf` | `#1a1b26` | `#3b2a55` | `#1a0e2e` | `#1f2328` | `#0d1117` | host's own |  |
| `--dsw-alias-toast-label` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | host's own |  |
| `--dsw-alias-toast-action` | `#93c5fd` | `#93c5fd` | `#1d4ed8` | `#8ab4f8` | `#a44c2c` | `#e59377` | `#4c6e99` | `#81a1c1` | `#d7827e` | `#ebbcba` | `#8ea2f2` | `#8ea2f2` | `#a9c2df` | `#a9c2df` | `#86c5a2` | `#86c5a2` | `#268bd2` | `#268bd2` | `#458588` | `#8ec07c` | `#1e66f5` | `#89b4fa` | `#2e7de9` | `#7dcfff` | `#01cdfe` | `#00ffff` | `#0969da` | `#58a6ff` | host's own |  |
| `--dsw-alias-scrollbar-bg-l1` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(15, 23, 42, 0.08)` | `rgba(255, 255, 255, 0.08)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.10)` | host's own |  |
| `--dsw-alias-scrollbar-bg-l2` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(15, 23, 42, 0.10)` | `rgba(255, 255, 255, 0.12)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | `rgba(0, 0, 0, 0.10)` | `rgba(255, 255, 255, 0.13)` | host's own |  |
| `--dsw-alias-scrollbar-hover-l1` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(15, 23, 42, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.16)` | host's own |  |
| `--dsw-alias-scrollbar-hover-l2` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(15, 23, 42, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | `rgba(0, 0, 0, 0.18)` | `rgba(255, 255, 255, 0.20)` | host's own |  |
| `--dsw-menu-surface-fill` | `rgba(251, 251, 246, 0.90)` | `rgba(21, 21, 21, 0.80)` | `rgba(252, 253, 255, 0.90)` | `rgba(14, 14, 17, 0.86)` | `rgba(255, 255, 255, 0.90)` | `rgba(30, 30, 29, 0.80)` | `rgba(252, 252, 251, 0.90)` | `rgba(43, 48, 56, 0.80)` | `rgba(239, 241, 245, 0.90)` | `rgba(24, 24, 37, 0.80)` | `rgba(252, 252, 251, 0.90)` | `rgba(43, 48, 56, 0.80)` | `rgba(255, 255, 255, 0.90)` | `rgba(30, 30, 29, 0.80)` | `rgba(255, 255, 255, 0.90)` | `rgba(30, 30, 29, 0.80)` | `rgba(253, 246, 227, 0.90)` | `rgba(7, 54, 66, 0.80)` | `rgba(249, 245, 215, 0.90)` | `rgba(40, 40, 40, 0.80)` | `rgba(239, 241, 245, 0.90)` | `rgba(24, 24, 37, 0.80)` | `rgba(225, 226, 231, 0.90)` | `rgba(26, 27, 38, 0.80)` | `rgba(254, 246, 255, 0.90)` | `rgba(26, 14, 46, 0.80)` | `rgba(246, 248, 250, 0.90)` | `rgba(13, 17, 23, 0.80)` | host's own |  |
| `--dsw-alias-menu-group-header-fill` | `rgba(251, 251, 246, 0.96)` | `rgba(21, 21, 21, 0.94)` | `rgba(252, 253, 255, 0.96)` | `rgba(14, 14, 17, 0.94)` | `rgba(255, 255, 255, 0.96)` | `rgba(30, 30, 29, 0.94)` | `rgba(252, 252, 251, 0.96)` | `rgba(43, 48, 56, 0.94)` | `rgba(239, 241, 245, 0.96)` | `rgba(24, 24, 37, 0.94)` | `rgba(252, 252, 251, 0.96)` | `rgba(43, 48, 56, 0.94)` | `rgba(255, 255, 255, 0.96)` | `rgba(30, 30, 29, 0.94)` | `rgba(255, 255, 255, 0.96)` | `rgba(30, 30, 29, 0.94)` | `rgba(253, 246, 227, 0.96)` | `rgba(7, 54, 66, 0.94)` | `rgba(249, 245, 215, 0.96)` | `rgba(40, 40, 40, 0.94)` | `rgba(239, 241, 245, 0.96)` | `rgba(24, 24, 37, 0.94)` | `rgba(225, 226, 231, 0.96)` | `rgba(26, 27, 38, 0.94)` | `rgba(254, 246, 255, 0.96)` | `rgba(26, 14, 46, 0.94)` | `rgba(246, 248, 250, 0.96)` | `rgba(13, 17, 23, 0.94)` | host's own |  |
| `--shiki-token-constant` | `#005cc5` | `#79c0ff` | `#24292f` | `#6e7681` | `#005cc5` | `#79c0ff` | `#005cc5` | `#79c0ff` | `#5c5f77` | `#656881` | `#005cc5` | `#79c0ff` | `#005cc5` | `#79c0ff` | `#005cc5` | `#79c0ff` | `#073642` | `#5d747b` | `#665c54` | `#928374` | `#5c5f77` | `#656881` | `#63656a` | `#5b6591` | `#3b2a55` | `#8b8b95` | `#24292f` | `#6e7681` | host's own |  |
| `--shiki-token-string` | `#032f62` | `#a5d6ff` | `#cf222e` | `#ffa198` | `#032f62` | `#a5d6ff` | `#032f62` | `#a5d6ff` | `#d20f39` | `#f38ba8` | `#032f62` | `#a5d6ff` | `#032f62` | `#a5d6ff` | `#032f62` | `#a5d6ff` | `#dc322f` | `#cb4b16` | `#cc241d` | `#fb4934` | `#d20f39` | `#f38ba8` | `#f52a65` | `#ff899d` | `#d00159` | `#ff6b9a` | `#cf222e` | `#ffa198` | host's own |  |
| `--shiki-token-comment` | `#6a737d` | `#8b949e` | `#116329` | `#56d364` | `#6a737d` | `#8b949e` | `#6a737d` | `#8b949e` | `#3f9e2b` | `#a6e3a1` | `#6a737d` | `#8b949e` | `#6a737d` | `#8b949e` | `#6a737d` | `#8b949e` | `#849800` | `#5d747b` | `#908f19` | `#b8bb26` | `#3f9e2b` | `#a6e3a1` | `#587539` | `#9fe044` | `#068854` | `#72f1b8` | `#116329` | `#56d364` | host's own |  |
| `--shiki-token-keyword` | `#d73a49` | `#ff7b72` | `#4d2d00` | `#e3b341` | `#d73a49` | `#ff7b72` | `#d73a49` | `#ff7b72` | `#c17b19` | `#f9e2af` | `#d73a49` | `#ff7b72` | `#d73a49` | `#ff7b72` | `#d73a49` | `#ff7b72` | `#b48800` | `#657b83` | `#b5811c` | `#fabd2f` | `#c17b19` | `#f9e2af` | `#8c6c3e` | `#faba4a` | `#a57305` | `#ffe66d` | `#4d2d00` | `#e3b341` | host's own |  |
| `--shiki-token-parameter` | `#e36209` | `#ffa657` | `#0969da` | `#79c0ff` | `#e36209` | `#ffa657` | `#e36209` | `#ffa657` | `#1e66f5` | `#89b4fa` | `#e36209` | `#ffa657` | `#e36209` | `#ffa657` | `#e36209` | `#ffa657` | `#268bd2` | `#839496` | `#458588` | `#83a598` | `#1e66f5` | `#89b4fa` | `#2e7de9` | `#8db0ff` | `#3f4add` | `#4da6ff` | `#0969da` | `#79c0ff` | host's own |  |
| `--shiki-token-function` | `#6f42c1` | `#d2a8ff` | `#8250df` | `#d2a8ff` | `#6f42c1` | `#d2a8ff` | `#6f42c1` | `#d2a8ff` | `#e44fbc` | `#f5c2e7` | `#6f42c1` | `#d2a8ff` | `#6f42c1` | `#d2a8ff` | `#6f42c1` | `#d2a8ff` | `#d33682` | `#6c71c4` | `#b16286` | `#d3869b` | `#e44fbc` | `#f5c2e7` | `#9854f1` | `#c7a9ff` | `#d001dc` | `#ef9af2` | `#8250df` | `#d2a8ff` | host's own |  |
| `--shiki-token-string-expression` | `#22863a` | `#7ee787` | `#1b7c83` | `#56d4dd` | `#22863a` | `#7ee787` | `#22863a` | `#7ee787` | `#179299` | `#94e2d5` | `#22863a` | `#7ee787` | `#22863a` | `#7ee787` | `#22863a` | `#7ee787` | `#299e95` | `#93a1a1` | `#629764` | `#8ec07c` | `#179299` | `#94e2d5` | `#007197` | `#a4daff` | `#0282a2` | `#00ffff` | `#1b7c83` | `#56d4dd` | host's own |  |
| `--shiki-token-punctuation` | `#24292e` | `#c9d1d9` | `#6e7781` | `#ffffff` | `#24292e` | `#c9d1d9` | `#24292e` | `#c9d1d9` | `#acb0be` | `#a6adc8` | `#24292e` | `#c9d1d9` | `#24292e` | `#c9d1d9` | `#24292e` | `#c9d1d9` | `#eee8d5` | `#fdf6e3` | `#7c6f64` | `#ebdbb2` | `#acb0be` | `#a6adc8` | `#6172b0` | `#c0caf5` | `#d4c2e0` | `#f4f4f8` | `#6e7781` | `#ffffff` | host's own |  |
| `--shiki-token-link` | `#005cc5` | `#79c0ff` | `#24292f` | `#6e7681` | `#005cc5` | `#79c0ff` | `#005cc5` | `#79c0ff` | `#5c5f77` | `#656881` | `#005cc5` | `#79c0ff` | `#005cc5` | `#79c0ff` | `#005cc5` | `#79c0ff` | `#073642` | `#5d747b` | `#665c54` | `#928374` | `#5c5f77` | `#656881` | `#63656a` | `#5b6591` | `#3b2a55` | `#8b8b95` | `#24292f` | `#6e7681` | host's own |  |
<!-- /generated:tokens -->

## Palettes, material and font roles · 配色、材质与字体归属

The Colours row chooses the skin's own palette — **Cindy** (the default) — or
**Follow the host**. Every
rule that writes a host colour token carries a palette gate in its selector;
under "follow the host" those rules drop out and the host's own tokens stand,
or another theme plugin's, such as a wallpaper plugin that clears the canvas
and turns the overlays to glass (D80).

The **material** layer is orthogonal to the palette (D84): five own rows choose
the corner scale (4 / 8 / 12px, or 4 / 8 / 12 / 16 / 24px under Cindy, with
circular corners, or the host's), the shadow style (Cindy's three elevation
levels, flat strokes without shadows, or the host's), the durations (150 / 200 /
250ms or the host's), the sidebar's glass and the ambient light. The shipped
defaults match Cindy (`reference` corners, `reference` shadows, `reference`
timing, glass sidebar on, ambient light off); each aspect falls back to the
host's value on its own.
`packages/client/src/theme/material.css` holds the rules, gated on the five
`data-dsh-deepcraft-material-*` attributes rather than on a palette — the build
accepts a host-token write under either gate. A palette's aliases (focus ring,
inline code, citation, diff, tooltip, toast, scrollbar, switch thumb) stay in
the palette tables: the material layer borrows shape, never a palette's colour.

Three independent rows choose the **interface**, **prose** and **code** font.
Each role has **Follow the host** (the interface and code roles; prose instead
follows the interface), a curated set of bundled families, and **Custom**,
where the reader names installed families in a comma-separated list. The font
rules are generated from `packages/client/src/theme/fonts.ts`; a custom list is
sanitised in `packages/client/src/shared/fonts.ts` and always ends in the
role's CJK-aware fallback.

A custom accent colour sits over the skin's palettes and rebuilds the accent,
the low-alpha beds and the prose link from the one colour; under the host's
palette the row is disabled and the stored colour kept.

## Typography

Only families are stated (D81): every host element keeps the size, weight,
line height and spacing its own rules give it.

- **Interface** — chrome and body (`--dsw-font-family`). `Follow the host`
  leaves the host's own token untouched.
- **Prose** — Markdown body and headings (`--dsh-deepcraft-font-prose`); it
  follows the interface by default.
- **Code** — code blocks, inline code and technical labels
  (`--ds-font-family-code`). `Follow the host` leaves the host's own token
  untouched.
- **Brand** — the lockup follows the prose face (`--dsh-deepcraft-font-brand`).

A family declaration lands after the host's own `font:` shorthands and
overrides the family they name alone. The `@font-face` registrations serve the
bundled faces and the user's own copies from `$DSH_HOME/dsh-deepcraft/fonts/`;
a missing file falls through the stack. The bundled Latin faces are Inter,
Geist Sans, Fixel Text, Atkinson Hyperlegible, Noto Serif, Source Serif 4,
Literata, JetBrains Mono, Geist Mono, Fira Code and Commit Mono, all under the
SIL OFL; the Anthropic faces stay user-supplied and are not shipped.

## Right sidebar · 右侧栏

**The start page.** The host centers its stack of entries in a box that never
grows, so a list taller than the pane is clipped at both ends with no way to
reach it. On the card the stack scrolls: `margin-top: auto` on the first entry
and `margin-bottom: auto` on the last. The two auto margins absorb the free
space exactly as `center` did while the list fits, and fall to zero once it does
not. Nothing else of the column's look is the skin's (D81).

## Popovers · 多选一弹层

Every single-choice popover the skin still draws — the subagent model card and
the pinned-session card — starts from one recipe, owned by
`packages/client/src/shared/popover.ts` and `popover.css`.

Two rules hold across all of them. A pointer opens a card only after a **100 ms
dwell** — long enough that crossing a 28px trigger on the way somewhere else
unfolds nothing — and the card closes 100 ms after the pointer leaves. And
**only one card is on screen at a time**: each popover registers its close path
with `registerPopover(name, close)` and calls `closeOtherPopovers(name)` on the
way open.

The subagent model entry uses a 28px concentric-circles icon button beside the
model control. An accent dot marks a saved selection; the button's tooltip
names it and the selection card wraps model and provider names onto as many
lines as needed.

**Card**

| Property | Value |
|---|---|
| background | `var(--dsw-alias-bg-overlay)` |
| border | `1px solid var(--dsw-alias-border-l1)` |
| radius | 12px |
| shadow | `0 8px 24px rgba(20,20,19,.12), 0 2px 6px rgba(20,20,19,.08)`; in dark the token table's deeper drop |
| padding | 6px |
| layout | flex column, `gap: 6px`; a list body stacks its rows 3px apart |
| z-index | `var(--dsh-deepcraft-layer-float)` |
| open | `opacity 0 → 1`, `translateY(4px) scale(.98) → none`, `.15s ease`, origin on the anchor's side |

**Row**

| Property | Value |
|---|---|
| min-height | 32px — a floor, not a cap: a two-line row grows |
| padding | `2px 7px` |
| radius | 6px |
| text | 13px / 20px, `var(--dsw-alias-label-primary)` |
| hover | `var(--dsh-deepcraft-hover-bg, rgba(0, 0, 0, .08))` |
| icon | 16px, `var(--dsw-alias-label-secondary)` |
| two-line row | name 13px / 16px at 500; description 11px / 14px in `label-tertiary` |
| current row | trailing `IconCheckOutline16` in `var(--dsw-alias-brand-primary)` — the accent is what marks the choice |
| disabled | `opacity: .4`, `cursor: not-allowed` |

**Heading, separator, footer**

- heading row: 11px / 16px at 600, `letter-spacing: .04em`, uppercase, `label-tertiary`, `padding: 6px 7px 2px`
- separator: `0.5px` `var(--dsw-alias-border-l2)`, `margin: 2px 4px`, drawn as a top border on a zero-height box
- pinned footer: `margin-top` / `padding-top` 4px, and the same `0.5px` line above it

## Motion

Every duration, curve, distance, blur and scale the skin uses is a token here,
and a stylesheet or a Web Animations call reads the token rather than writing
the value (D9). One value per role, so a faster feedback or a calmer swap is one
edit; the build refuses a time or a curve written anywhere else.

- Feedback: a control answering hover, press or focus.
- Surface and open: a menu, a popover, a settings page arriving.
- Exit: a dismissal, deliberately quicker than the entrance.
- The transitions this skin carries — a menu growing out of its trigger, a settings page sliding, a switch's knob bouncing — read these tokens where their own sheets live; `THIRD_PARTY_NOTICES.md` names each one.
  A feature that needs its own effect reads the tokens and keeps its own
  keyframes.

The table below is generated from `packages/client/src/theme/tokens.json` by
`npm run build`; edit the JSON, not the table.

<!-- generated:motion (packages/client/src/theme/tokens.json) -->
| Token | Value | Use |
|---|---|---|
| `--dsh-deepcraft-duration-feedback` | `120ms` | a control answering hover, press or focus: its colour, background, border, shadow, or a small turn or slide of its own parts |
| `--dsh-deepcraft-duration-exit` | `120ms` | a surface leaving on the reader’s dismissal: a menu or a dialog closing |
| `--dsh-deepcraft-duration-open` | `250ms` | a surface growing out of its anchor: a menu out of its trigger, a full-window dialog out of the centre, a settings page sliding in |
| `--dsh-deepcraft-duration-slide` | `240ms` | the segmented controls' sliding highlight, a sidebar icon's quarter turn, the wording box taking the width of the words arriving, and streamed content sliding up from the bottom edge |
| `--dsh-deepcraft-duration-island-float` | `1.7s` | the island mascot's idle loop and its wake-up float |
| `--dsh-deepcraft-duration-island-type` | `0.52s` | the island mascot's working-state cycle and the drag lift |
| `--dsh-deepcraft-duration-island-focus` | `1.15s` | the island mascot's waiting stare: the head tilt and the eyes narrowing |
| `--dsh-deepcraft-duration-island-hop` | `0.72s` | the island mascot's celebration: the hop and its sparkles |
| `--dsh-deepcraft-duration-island-shake` | `0.4s` | the island mascot's failed-state shake |
| `--dsh-deepcraft-duration-island-sleep` | `2.6s` | the island mascot's sleeping breath |
| `--dsh-deepcraft-duration-island-lean` | `0.32s` | the island mascot's poke lean |
| `--dsh-deepcraft-ease-island-hop` | `cubic-bezier(0.2, 0.9, 0.2, 1)` | the island mascot's hop curve, from the reference theme's island keyframes |
| `--dsh-deepcraft-ease-island-cycle` | `ease-in-out` | the island mascot's breathing cycles: float, type, focus, shake and sleep |
| `--dsh-deepcraft-ease-island-out` | `ease-out` | the island mascot's one-off releases: the sparkles and the poke lean |
| `--dsh-deepcraft-duration-fade` | `300ms` | a slow cross-fade: the theme flip, a placeholder handing its place to what it stood for |
| `--dsh-deepcraft-duration-bounce` | `350ms` | a switch's knob travelling across with its double bounce |
| `--dsh-deepcraft-duration-reduced` | `0.01ms` | every skin animation and transition under the Reduced animation choice (D40) |
| `--dsh-deepcraft-ease-standard` | `ease` | feedback and surfaces: the default curve |
| `--dsh-deepcraft-ease-glide` | `cubic-bezier(0.22, 0.61, 0.36, 1)` | travel along a track: the sliding highlight, a settings page’s slide |
| `--dsh-deepcraft-ease-spring` | `cubic-bezier(0.34, 1.45, 0.64, 1)` | a small overshoot as something lands: a switch’s knob bouncing past its end |
| `--dsh-deepcraft-ease-settle` | `cubic-bezier(0.22, 1, 0.36, 1)` | a surface or a page settling into place out of its anchor: menus and dialogs opening and closing, a settings page sliding |
| `--dsh-deepcraft-distance-travel` | `8px` | a settings page’s slide |
| `--dsh-deepcraft-distance-horizon-glide` | `8%` | the horizon glow’s travel to either side |
| `--dsh-deepcraft-blur-enter` | `3px` | the blur a settings page or a line of the home greeting passes through as it slides or rises in |
| `--dsh-deepcraft-scale-dropdown` | `0.97` | the scale a menu grows from out of its trigger |
| `--dsh-deepcraft-scale-dropdown-exit` | `0.99` | the scale a menu shrinks to while it fades on closing |
| `--dsh-deepcraft-timing-feedback` | `var(--dsh-deepcraft-duration-feedback) var(--dsh-deepcraft-ease-standard)` | shorthand: a control's state change, written after the property in a transition |
| `--dsh-deepcraft-duration-material-fast` | `150ms` | material layer: the host’s fast transition (D84) |
| `--dsh-deepcraft-duration-material-base` | `200ms` | material layer: the host’s base transition (D84) |
| `--dsh-deepcraft-duration-material-slow` | `250ms` | material layer: the host’s slow transition (D84) |
<!-- /generated:motion -->

## Layers

A z-index the skin writes is one of two kinds (D9). Inside one box, siblings
are ordered with a literal from -1 to 9: a fill painted under its own content,
a label over its sliding pill. Anything that has to clear what the host draws
around it — a floating card, a surface over the whole window — stands on a
layer token, and the build refuses any other number.

The table below is generated from `packages/client/src/theme/tokens.json` by
`npm run build`; edit the JSON, not the table.

<!-- generated:layers (packages/client/src/theme/tokens.json) -->
| Token | Value | Use |
|---|---|---|
| `--dsh-deepcraft-layer-float` | `99999` | a floating card or menu over everything the host draws: the popover cards |
<!-- /generated:layers -->

## The composer's Petdex pet

The chat pet is an installed Petdex package drawn frame for frame from its own
atlas: eight columns of the author's frame size, rows selected by the native
action. The window is 72 CSS pixels wide, its height following the cell's
proportions; the art is neither recoloured nor pixelated. It stands on the
composer card's top edge, inset from the card's own right edge by the anchor's
published clearance plus 8px. Only the image frame takes the pointer. With the
animation choice resolved to "reduced" each state holds its still frame; a
click or a pull still plays its reaction.

## Implementation notes

- Every rule is scoped under `body[data-dsh-deepcraft]`.
- Dark tokens are the base; light overrides use `:not([data-ds-dark-theme])`.
- A surface's stylesheet sits beside its feature under `packages/client/src/features/`;
  the look no single feature owns is in `packages/client/src/theme/`, and the
  parts several features share are in `packages/client/src/shared/`. The host
  selector discipline and the style checks the build runs are in `docs/adr/`
  (D3, D9, D81).
