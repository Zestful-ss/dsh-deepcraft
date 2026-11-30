<div align="center">

# DeepCraft

**Customizable branding, a colour palette and typefaces for the DeepSeek Harness Web GUI.**

> **Fourteen palettes to switch or to fall back to the host; the mark, name, accent and pet can all be your own.**

[![English](https://img.shields.io/badge/lang-English-blue.svg)](README.en.md) [![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red.svg)](README.md)

[![GitHub stars](https://img.shields.io/github/stars/Zestful-ss/dsh-deepcraft?style=flat&label=%E2%98%85&color=08C)](https://github.com/Zestful-ss/dsh-deepcraft)
[![license](https://img.shields.io/badge/license-MIT-2EA44F?style=flat)](LICENSE)

</div>

## Preview

The Appearance tab of the settings page switches the palette: the four native palettes — Cindy, Ocean, Ember and Forest — join four optical ones — Obsidian with its Crystal light half, Warm Carbon, Nord and Rosé Pine — and six drawn from Tern's theme collection — Solarized, Gruvbox, Catppuccin, Tokyo Night, Synthwave and GitHub — all fourteen standing as cards, each painting that palette's light and dark canvases with its accent and functional colours side by side; hovering one previews the whole page, clicking commits it, and following the host stays a choice; light and dark follow the system. A palette changes colours alone, never the mark, the name or the pet, and combines freely with the wallpaper; across all fourteen, prose and the thinking rows keep neutral ink, while the palette moves the canvas, surfaces, accent, links and code colours. The Appearance tab also carries a material layer of its own, independent of the palette: 4 / 8 / 12px corners (4 / 8 / 12 / 16 / 24px with circular curvature under Cindy), reference or flat shadows, 150 / 200 / 250ms motion timing, a glass sidebar and ambient light, shipped at the reference theme's values and each one able to fall back to the host's own look. The same tab takes your own mark, wordmark, accent colour, pet and wallpaper — a bundled set of stills and videos, or an image or video of your own layered under the whole page, with visibility, blur, playback, accent sampling, filter, vignette and grain all adjustable, the sampled colour feeding both the composer's prism rim and the home page's horizon. Surface opacity mixes every canvas fill toward transparent by one factor: the bare window opens onto the desktop's acrylic backdrop, and under a wallpaper the veil and the glass thin with it. The composer adds a prism rim and a smooth caret, the the conversation column carries a monospace glyph field that drifts on the diagonal above a horizon glow, on the home page and in a conversation alike, switchable on its own and fading under a wallpaper.

### Cindy (default)

Cindy's warm ivory and near-black canvas, ink-ladder text, the inverted monochrome primary button and the #417CDD functional blue; 4 / 8 / 12 / 16 / 24px corners, an acrylic sidebar backing, no ambient light at the factory defaults, and the cindy-whisper wallpaper on. The palette and wallpapers come from the open-source app Cindy (Apache-2.0).

<table>
  <tr>
    <td align="center" width="50%"><img src="./docs/screenshots/cindy-home-light.png" alt="Cindy, home — light" /></td>
    <td align="center" width="50%"><img src="./docs/screenshots/cindy-home-dark.png" alt="Cindy, home — dark" /></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="./docs/screenshots/cindy-conversation-light.png" alt="Cindy, Markdown conversation — light" /></td>
    <td align="center" width="50%"><img src="./docs/screenshots/cindy-conversation-dark.png" alt="Cindy, Markdown conversation — dark" /></td>
  </tr>
</table>

> Home above, Markdown conversation below; light on the left, dark on the right.

### Layout

- The plugin changes colours and typefaces alone: the conversation's reading column and composer, the home's hero page, the conversation header and view tabs, the sidebar's search and account rows, and the tool-call rows are drawn and operated by the host; the plugin neither moves, redraws nor rewrites them.
- The sidebar gathers every pinned conversation above the workspaces, most recently pinned first; each row names its workspace and opens, renames, unpins or archives through the host's own session menu, while the host's row stays in its workspace.
- The very top of the sidebar is "Last 24 hours": the conversations touched today, newest first, ten at most, leaving the host's own list and the pinned block untouched. Each row can delete its conversation: the trash asks first, then removes the stored record on this device; a conversation the host still holds open is refused, and the card says to close it.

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

Appearance offers separate interface, prose and code font choices: HarmonyOS Sans SC, Inter, Geist Sans, Fixel Text, Atkinson Hyperlegible, Noto Serif, Source Serif 4, Literata, JetBrains Mono, Geist Mono, Fira Code and Commit Mono, plus a custom list of installed family names for each role. Sizes, weights and line heights stay the host's. HarmonyOS Sans SC is the default interface font, paired with Inter: Latin reads Inter, CJK reads HarmonyOS Sans SC.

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
