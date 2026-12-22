<div align="center">

# DeepCraft

**Customizable branding, a colour palette and typefaces for the DeepSeek Harness Web GUI.**

> **The Evergarden visual system's warm paper and slate sky, or fall back to the host; the mark, name, accent and pet can all be your own.**

[![English](https://img.shields.io/badge/lang-English-blue.svg)](README.en.md) [![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red.svg)](README.md)

[![GitHub stars](https://img.shields.io/github/stars/Zestful-ss/dsh-deepcraft?style=flat&label=%E2%98%85&color=08C)](https://github.com/Zestful-ss/dsh-deepcraft)
[![license](https://img.shields.io/badge/license-MIT-2EA44F?style=flat)](LICENSE)

</div>

## Preview

The palette comes from the Evergarden visual system. Light is a `#F8F4ED` warm paper ground with warm-ink edges and a `#456A80` accent that also fills the buttons, taken deeper than the system's original for readability. Dark is a slate ground with a sky-blue accent, a `#383E43` canvas and a `#93BCD8` accent. With no wallpaper, one of these two grounds is the whole page. The palette card paints both canvases and the functional colours side by side, hovering previews, clicking commits, and following the host stays a choice while light and dark follow the system. A palette changes colours alone and leaves the mark, the name and the pet untouched.

The functional colours cover the model, thinking, tool, subagent, context, authorization, task and warning states and stay independent of a custom accent. In the conversation the assistant's prose, quotes, tool cards and code blocks each keep their own layer, and the code keeps syntax highlighting.

The plugin card, settings navigation and default sidebar identity share one original folded-paper whale: a smooth seal-blue silhouette, a transparent cut-out belly and one soft-rose fold.

Settings has six tabs: **General, Appearance, Conversation, Background, Brand and Companion**. Wallpapers live under Background, with the bundled stills and videos or an image or video of your own; visibility, blur, filter, and video-only playback and low power appear for the wallpaper that needs them. The bundled set includes the four openly licensed Free Verse Issue 01 previews from Evergarden (CC BY-SA 4.0); picking your own file first shows its name, dimensions, aspect ratio, size and a picture preview. Dynamic wallpapers offer aurora drift, nebula flow and lumen lattice, with an option to randomise each starting phase. "Wallpaper accent" only retunes the backdrop veil and the glass panes. User bubbles have their own base colour that follows a custom accent, and changing the wallpaper does not change what that colour is based on.

Appearance keeps three groups: colours and accent, the three font roles, and a material layer independent of the palette — soft 4 / 6 / 8 / 12 / 14px corners, three paper-ink shadow levels or flat strokes, and glass panes. Corners and shadows can each fall back to the host. Animation offers Follow the system, Reduced or Always, while the material keeps the reference theme's fixed 150 / 200 / 250ms timing.

Brand holds your own name, mark image, wordmark and image tint while the accent colour stays beside its palette; Companion manages the chat pet and pet packages. Neither the mark nor the pet changes with the palette.

"Paper texture" offers off, rice paper, cotton paper and fine grain, with a strength from 1 to 5 (default 3) and a scope of Desktop only or Entire screen. The grain can layer over the canvas and wallpaper: Desktop only paints the base layers, while Entire screen lays the texture over every surface in the window.

Under "Background → Light", "Sunlit leaf shadows" remains off by default; "Light time" offers noon, morning, dusk or random for the angle and direction of the dapples; "Shadow strength" starts at 35% and the reduced animation choice holds it still. With no wallpaper, Background narrows to surface opacity, wallpaper source and those leaf shadows.

"Surface opacity" fades the canvas and paper grain when no wallpaper is set and adjusts the veil and glass under a wallpaper.

**Local gallery** — Put JPEG, PNG or WebP files of up to 100 MB each in `$DSH_HOME/dsh-deepcraft/wallpapers/Album name/` (`DSH_HOME` defaults to `~/.dsh`). Open **Settings → DeepCraft → Background → Wallpaper → Local gallery** and select a thumbnail to use the original. Each folder is an album. You can add smaller previews with matching filenames in its `thumbnails/` subfolder. Click **Refresh gallery** after adding or removing files. Your gallery selection, built-in choice and custom upload are kept separately. Clients authorized to access the same DSH instance can view these albums. When Evergarden is installed on this machine, the gallery also lists `~/.evergarden/builtin/items/` and the journal previews under `~/.evergarden/journal/items/` read-only, under the `Evergarden built-in` and `Evergarden Journal` albums. Issues not downloaded yet whose catalog thumbnail is already in Evergarden's local cache, such as Starlight's Starmap, appear as static previews under `Evergarden previews`. Those images stay in Evergarden's own directories and are not copied into the plugin or DSH storage; set `EVERGARDEN_HOME` for a non-default location, and `EVERGARDEN_CACHE_HOME` for a cache outside Windows' `%LOCALAPPDATA%\Evergarden`.

### Evergarden (default)

Light is a `#F8F4ED` warm paper ground with a `#456A80` accent and buttons and warm-ink edges. Dark values come from measurements of HanaAgent 1.6.31 and Evergarden 1.3.41 midnight, a `#383E43` canvas, `#41484E` cards, `#31363A` sidebar, `#93BCD8` accent and `#A6C8DF` hover. Corners read the soft 4 / 6 / 8 / 12 / 14px ladder and the sidebar carries a warm-paper glass backing. The light palette and rice-paper grain are ported from HanaAgent's historical CSS under Apache-2.0, the dark values are measured from the two applications, and the dark rice, cotton and fine paper grains and tree shadows are drawn for this package.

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
- A session row's hover strip shows only delete, `…` and pin; mute alerts and archive live in that `…` menu with the host's other session actions.

### Pets

- The pet standing on the input area is one choice, changed by neither palette nor brand: Whaledou by default, or one of the ten island companions shipped with the plugin — Cindy, Annie, Black Cat, Boli, Chaku, Erika, Muffin, Pululu, Tarara and Apple Girl, drawn for the open-source app Cindy (Apache-2.0) — or another character from the Petdex library through "Chat pet package", or off — and it can be kept to the home page. While working it recognises terminal commands, desktop actions, file edits, searches and reads and names them in a small status bubble beside the pet.
- "Chat pet package" in the settings page takes a complete package — a folder, a ZIP or a Petdex link holding `pet.json` and an atlas — keeping the original bytes. The pet art belongs to Petdex and each package's author and is not shipped with this plugin.

### Long text

A long typed message folds behind one toggle once sent — press to read it in full, press again to collapse; each message remembers its own expansion. A plain-text paste longer than 1200 characters or 16 lines enters the host's own quote node: the composer shows the compact chip with a hover preview, and the model receives the body as a Markdown blockquote, line by line. A message that is itself a pasted quote renders as the host's compact chip and takes no fold. While dsh-npie-fold runs on the machine it takes over the whole behavior, and the feature can be switched off in the settings.

### Conversation progress

Under "Settings → DeepCraft → Conversation", pressing "Apply Codex conversation preset" in "Codex conversation" saves the host's work-steps mode as Standard, collapse timing as On completion and replies after collapse as Final answer only in one atomic write, keeping unrelated options; the plugin never rewrites them on its own. A running turn keeps only its latest explanation and current action, with earlier explanations and process groups behind "Show earlier work", toggled with Enter or Space; while thinking, the title reads "Thinking" instead of a reasoning preview. On completion the plugin hands the turn back to the host's single-line duration and final answer, which open for group-by-group review, with no extra model requests. Turning progress grouping off, uninstalling the plugin or yielding the page keeps the three saved host options; when an outside change makes them differ from the preset, grouping pauses and offers to re-apply it.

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
