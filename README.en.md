<div align="center">

# DeepCraft

**Customizable branding, a colour palette and typefaces for the DeepSeek Harness Web GUI.**

> **The Evergarden visual system's warm paper and slate night, or fall back to the host; the mark, name, accent and pet can all be your own.**

[![English](https://img.shields.io/badge/lang-English-blue.svg)](README.en.md) [![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red.svg)](README.md)

[![GitHub stars](https://img.shields.io/github/stars/Zestful-ss/dsh-deepcraft?style=flat&label=%E2%98%85&color=08C)](https://github.com/Zestful-ss/dsh-deepcraft)
[![license](https://img.shields.io/badge/license-MIT-2EA44F?style=flat)](LICENSE)

</div>

## Preview

The palette is one complete light-and-dark pair from the Evergarden visual system (HanaAgent, Apache-2.0): light is warm paper — a `#F8F4ED` canvas wearing a paper grain tile, seal blue `#456A80` as the accent and warm-ink brown edges; dark is the slate night — a `#3B4A54` ground, soft rose `#C99AAF` as the accent and neutral bright edges. The palette card paints the light and dark canvases with the accent and functional colours side by side; hovering previews the whole page, clicking commits it, and following the host stays a choice; light and dark follow the system. A palette changes colours alone, never the mark, the name or the pet, and combines freely with the wallpaper. The Appearance tab also carries a material layer of its own, independent of the palette: the soft 4 / 6 / 8 / 12 / 14px corner ladder, paper shadows or flat strokes, 150 / 200 / 250ms motion timing, a glass sidebar and ambient light, shipped at the reference theme's values and each one able to fall back to the host's own look. The same tab takes your own mark, wordmark, accent colour, pet and wallpaper — a bundled set of stills and videos, or an image or video of your own layered under the whole page, with visibility, blur, playback, accent sampling, filter, vignette and grain all adjustable. With wallpaper off, Surface opacity fades the canvas, paper grain and ambient light together to reveal the desktop's acrylic backdrop. With wallpaper on, it thins the veil and glass. The composer adds a prism rim and a smooth caret.

**Local gallery** — Put JPEG, PNG or WebP files of up to 100 MB each in `$DSH_HOME/dsh-deepcraft/wallpapers/Album name/` (`DSH_HOME` defaults to `~/.dsh`). Open **Settings → DeepCraft → Appearance → Wallpaper → Local gallery** and select a thumbnail to use the original. Each folder is an album. You can add smaller previews with matching filenames in its `thumbnails/` subfolder. Click **Refresh gallery** after adding or removing files. Your gallery selection, built-in choice and custom upload are kept separately. Clients authorized to access the same DSH instance can view these albums.

### Evergarden (default)

Light is warm-paper: the paper ground wearing its grain, seal-blue buttons and ink-ladder text; dark is midnight: the slate ground, soft-rose accent and low-saturation paper-white text. Corners read the soft 4 / 6 / 8 / 12 / 14px ladder, the sidebar carries a warm-paper glass backing, and no ambient light ships at the factory defaults. The palette and the paper grain come from the open-source app HanaAgent (Apache-2.0).

<table>
  <tr>
    <td align="center" width="50%"><img src="./docs/screenshots/evergarden-home-light.png" alt="Evergarden, home — light" /></td>
    <td align="center" width="50%"><img src="./docs/screenshots/evergarden-home-dark.png" alt="Evergarden, home — dark" /></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="./docs/screenshots/evergarden-conversation-light.png" alt="Evergarden, Markdown conversation — light" /></td>
    <td align="center" width="50%"><img src="./docs/screenshots/evergarden-conversation-dark.png" alt="Evergarden, Markdown conversation — dark" /></td>
  </tr>
</table>

> Home above, Markdown conversation below; light on the left, dark on the right.

### Layout

- The host draws and operates the conversation's reading column and composer, the home hero, the conversation header and view tabs, the sidebar's search and account rows, and the tool-call rows. The theme supplies colours and typefaces for these surfaces.
- Back to DS Bot, Remote Workspace and Paper Reader appear as icons in the sidebar footer, with their tooltips available on hover.
- The sidebar gathers every pinned conversation above the workspaces, most recently pinned first; each row names its workspace and opens, renames, unpins or archives through the host's own session menu, while the host's row stays in its workspace.
- The very top of the sidebar is "Recent": the conversations touched today, newest first, ten at most, leaving the host's own list and the pinned block untouched. Every sidebar session row carries a delete button (recent block, pinned block and workspace groups): the trash asks first, then removes the stored record on this device and drops it from the pin and archive sets; a running conversation is refused until its turn finishes, and a finished one deletes directly.

### Pets

- The pet standing on the input area is one choice, changed by neither palette nor brand: Whaledou by default, or one of the ten island companions shipped with the plugin — Cindy, Annie, Black Cat, Boli, Chaku, Erika, Muffin, Pululu, Tarara and Apple Girl, drawn for the open-source app Cindy (Apache-2.0) — or another character from the Petdex library through "Chat pet package", or off — and it can be kept to the home page.
- "Chat pet package" in the settings page takes a complete package — a folder, a ZIP or a Petdex link holding `pet.json` and an atlas — keeping the original bytes. The pet art belongs to Petdex and each package's author and is not shipped with this plugin.

### Subagent models

After enabling the host's subagent model selection and creating a session, the concentric-circle icon beside the model control on the composer opens the subagent route panel. The panel names each route in full and can pick one or several routes for the session; each picked route can also carry its own reasoning effort, which later subagent calls then pass along.

## Installation

`lib/` is build output and does not travel with the sources; the packaged release lives on the `dist` branch, so the address names that branch, or build the source checkout first:

```bash
dsh plugin --profile desktop add https://github.com/Zestful-ss/dsh-deepcraft#dist   # the built release branch
dsh plugin --profile desktop add <local path>                                       # source checkout, after npm install && npm run build
```

Keep one theme enabled at a time, and restart DeepSeek Harness afterwards. When the original `dsh-claude-style` is still installed, disable it in the plugin manager.

## Fonts

Appearance offers separate interface, prose and code font choices: HarmonyOS Sans SC, Inter, Geist Sans, Fixel Text, Atkinson Hyperlegible, Noto Serif, Source Serif 4, Literata, EB Garamond, JetBrains Mono, Geist Mono, Fira Code and Commit Mono, plus a custom list of installed family names for each role. Sizes, weights and line heights stay the host's. HarmonyOS Sans SC is the default interface font, paired with Inter: Latin reads Inter, CJK reads HarmonyOS Sans SC.

> The Anthropic fonts have no public release; this repository only offers [copies](https://github.com/Zestful-ss/dsh-deepcraft/tree/master/packages/assets/src/fonts/anthropic) for download and study.

To enable them, install the `.ttf` files on your system, or copy them into `$DSH_HOME/dsh-deepcraft/fonts/`.

## Documentation

| Document | Contents |
| --- | --- |
| [Design tokens](docs/STYLE.md) | The palette, typography, shape, motion and layer rules |
| [Architecture decisions](docs/adr/README.md) | One page per direction: background, decision, consequences, revisiting conditions |
| [Changelog](CHANGELOG.md) | Version history |
| [Contributing](CONTRIBUTING.md) | Building from `packages/client/src/`, commit conventions, and the screenshot and regression tooling |

## Related projects

> Running several themes at once? Try [dsh-skin-manager](https://github.com/xiaoyangcheng84-svg/dsh-skin-manager) — it switches between all installed themes from a single settings page.

> Want to import your Claude Code / Codex session history into DSH and keep the conversation going? Try the author's other plugin, [dsh-chat-import](https://github.com/Nwflower/dsh-chat-import).

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=Zestful-ss/dsh-deepcraft&type=Date)](https://star-history.com/#Zestful-ss/dsh-deepcraft&Date)
