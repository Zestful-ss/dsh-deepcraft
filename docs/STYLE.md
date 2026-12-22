# Style Guide · 设计令牌

`dsh-deepcraft` paints colours and type onto the host's own interface (D81). A
palette decides colours alone, the three font roles decide families alone, and every
host control keeps the geometry, spacing, motion and behaviour the host gives
it. The brand identity — the default whale and wordmark, or the reader's own
name, mark and accent — stays the same under every palette (D80).

## Palette

One palette of the skin's own, plus the host's colours left in place:

**Evergarden (the default).** The visual system of HanaAgent (D87, revised by
D88). The light theme is warm paper, ported from its historical CSS under
Apache-2.0: a `#F8F4ED` ground wearing a paper grain tile, seal blue `#456A80`
as the accent, warm-ink borders at `rgba(122, 96, 88, 0.18)`. The dark theme
references measurements taken of the system's newer release and of
Evergarden 1.3.41's midnight, which agree: a neutral slate ground with a
sky-blue accent and neutral bright edges — the exact values live in the token
table below, and neither application is distributed or relicensed here. Prose
links read the accent in light and a mist blue in dark.

**Follow the host** leaves the host's `--dsw-*` tokens as whoever painted them
wrote them — the host itself or another theme plugin.

The palette overrides the host's own token names, so a host control repaints
without the skin touching its rules. The table below is generated from
`packages/client/src/theme/tokens.json` by `npm run build`; edit the JSON, not
the table. Each palette states its own light and dark values, so no cell falls
back to another palette's; `—` is a token that palette leaves unset.

<!-- generated:tokens (packages/client/src/theme/tokens.json) -->
| Token | Evergarden light | Evergarden dark | Host alias | Use |
|---|---|---|---|---|
| `--dsh-deepcraft-canvas-texture` | `var(--dsh-deepcraft-image-paper-texture)` | `none` | `none` | the default light canvas grain, before the paper-texture choice overrides it (chrome.css) |
| `--dsw-alias-bg-base` | `#F8F4ED` | `#383E43` | host's own |  |
| `--dsw-alias-bg-layer-1` | `#FCFAF5` | `#41484E` | host's own |  |
| `--dsw-alias-bg-layer-2` | `#F4F0EA` | `#394147` | host's own |  |
| `--dsw-alias-bg-layer-3` | `#EDE7DC` | `#343B41` | host's own |  |
| `--dsw-alias-bg-overlay` | `#FCFAF5` | `#41484E` | host's own |  |
| `--dsw-alias-border-l1` | `rgba(122, 96, 88, 0.18)` | `rgba(255, 255, 255, 0.18)` | host's own | the standard edge: card and panel outlines, dividers, field outlines |
| `--dsw-alias-border-l2` | `rgba(122, 96, 88, 0.24)` | `rgba(255, 255, 255, 0.26)` | host's own |  |
| `--dsw-alias-border-l3` | `rgba(122, 96, 88, 0.32)` | `rgba(255, 255, 255, 0.34)` | host's own |  |
| `--dsw-alias-brand-primary` | `#456A80` | `#93BCD8` | host's own | the single accent: checks, focus rings, selected marks |
| `--dsw-alias-brand-text` | `#FAF8F2` | `#1E2A31` | host's own |  |
| `--dsw-alias-button-primary-fill` | `#456A80` | `#93BCD8` | host's own |  |
| `--dsw-alias-button-primary-hover` | `#3F6179` | `#A6C8DF` | host's own |  |
| `--dsw-alias-button-elevated-fill` | `#FCFAF5` | `#41484E` | host's own |  |
| `--dsw-alias-button-floating-fill` | `#FCFAF5` | `#41484E` | host's own |  |
| `--dsw-alias-button-floating-hover` | `#F4F0EA` | `#4A5157` | host's own |  |
| `--dsw-alias-button-info-fill` | `#456A80` | `#93BCD8` | host's own |  |
| `--dsw-alias-button-info-hover` | `#3F6179` | `#A6C8DF` | host's own |  |
| `--dsw-alias-interactive-bg-active` | `rgba(69, 106, 128, 0.14)` | `rgba(147, 188, 216, 0.14)` | host's own |  |
| `--dsh-deepcraft-hover-bg` | `rgba(59, 61, 63, 0.05)` | `rgba(255, 255, 255, 0.06)` | `var(--dsw-alias-interactive-bg-hover)` | hover wash |
| `--dsh-deepcraft-link` | `#456A80` | `#B9E2FF` | `var(--dsw-alias-link)` | markdown links |
| `--dsw-alias-markdown-code-block` | `#F1ECE3` | `#394147` | host's own |  |
| `--dsw-alias-markdown-code-block-banner` | `#EDE7DC` | `#343B41` | host's own |  |
| `--dsw-alias-interactive-bg-hover` | `var(--dsh-deepcraft-hover-bg)` | `var(--dsh-deepcraft-hover-bg)` | host's own |  |
| `--dsw-alias-interactive-bg-hover-solid` | `#F1ECE3` | `#4A5157` | host's own | the host's solid hover chip |
| `--dsw-alias-label-primary` | `rgba(59, 61, 63, 0.92)` | `rgba(235, 238, 240, 0.92)` | host's own |  |
| `--dsw-alias-label-primary-bluish` | `rgba(59, 61, 63, 0.92)` | `rgba(235, 238, 240, 0.92)` | host's own |  |
| `--dsw-alias-label-secondary` | `rgba(85, 89, 94, 0.9)` | `#C5CACE` | host's own |  |
| `--dsw-alias-label-tertiary` | `#6A6E72` | `#C5CACE` | host's own |  |
| `--dsw-alias-label-caption` | `rgba(142, 145, 150, 0.52)` | `rgba(197, 202, 206, 0.52)` | host's own |  |
| `--dsw-alias-label-shimmer` | `color-mix(in srgb, rgba(59, 61, 63, 0.92) 30%, transparent)` | `color-mix(in srgb, rgba(235, 238, 240, 0.92) 45%, transparent)` | host's own | the highlight band's tint over running words: the host's own rows and the skin's band (shared/sweep-band.ts) alike |
| `--dsw-alias-label-deep-diving` | `#456A80` | `#B9E2FF` | host's own | the running row's label, which the host otherwise paints in its own blue (the band shimmer below is its companion) |
| `--dsw-alias-label-deep-diving-shimmer` | `color-mix(in srgb, rgba(59, 61, 63, 0.92) 30%, transparent)` | `color-mix(in srgb, rgba(235, 238, 240, 0.92) 45%, transparent)` | host's own | the band's tint inside the running row, which the host points --dsw-alias-label-shimmer at; the warm palettes wear the same band as everywhere else |
| `--dsw-alias-state-business-primary` | `#456A80` | `#9CC8E8` | host's own |  |
| `--dsw-alias-state-business-tertiary` | `#F1ECE3` | `#4A5157` | host's own |  |
| `--dsw-alias-link` | `#456A80` | `#B9E2FF` | host's own | text link at rest |
| `--dsw-specific-input-major` | `#FCFAF5` | `#343B41` | host's own |  |
| `--dsw-specific-selector` | `#FCFAF5` | `#41484E` | host's own |  |
| `--dsw-specific-sidebar-fill` | `#F4F0EA` | `#31363A` | host's own |  |
| `--dsw-alias-brand-primary-new-colorprimary-new-color` | `#456A80` | `#93BCD8` | host's own |  |
| `--dsh-deepcraft-canvas` | `#F8F4ED` | `#383E43` | `var(--dsw-alias-bg-base)` | the page canvas |
| `--dsh-deepcraft-raised` | `#FCFAF5` | `#4A5157` | `var(--dsw-alias-bg-overlay)` | popovers and menus raised above the dark canvas |
| `--dsh-deepcraft-card` | `#FCFAF5` | `#41484E` | `var(--dsw-alias-bg-overlay)` | cards on the canvas: the subagent model card |
| `--dsh-deepcraft-ink-strong` | `rgba(59, 61, 63, 0.98)` | `rgba(235, 238, 240, 0.98)` | `var(--dsw-alias-label-primary)` | active row ink |
| `--dsh-deepcraft-session-ink` | `rgba(85, 89, 94, 0.9)` | `#C5CACE` | `var(--dsw-alias-label-secondary)` | session title at rest |
| `--dsh-deepcraft-logo-ink` | `rgba(59, 61, 63, 0.98)` | `rgba(235, 238, 240, 0.98)` | `var(--dsw-alias-label-primary)` | sidebar brand art: the whale and the wordmark |
| `--dsw-specific-menu` | `rgba(252, 250, 245, 0.92)` | `rgba(65, 72, 78, 0.88)` | host's own |  |
| `--dsw-specific-bubble` | `#E9EBEC` | `#4E5B63` | host's own | user message bubble |
| `--dsh-deepcraft-chip` | `rgba(59, 61, 63, 0.06)` | `rgba(255, 255, 255, 0.07)` | `var(--dsw-specific-selector)` | segmented control and switch at rest |
| `--dsw-alias-label-primary-foreground` | `#FAF8F2` | `#1E2A31` | host's own | the ink on a filled primary button: light on the accent in both palettes |
| `--dsw-alias-markdown-inline-code` | `rgba(122, 96, 88, 0.14)` | `rgba(255, 255, 255, 0.08)` | host's own |  |
| `--dsw-alias-bg-module-platform` | `#F1ECE3` | `#343B41` | host's own |  |
| `--dsw-alias-card-fill` | `#FCFAF5` | `#41484E` | host's own |  |
| `--dsw-alias-card-fill-hover` | `#F4F0EA` | `#4A5157` | host's own |  |
| `--dsw-alias-settings-card-fill` | `#FCFAF5` | `#41484E` | host's own |  |
| `--dsw-alias-settings-card-stroke` | `rgba(122, 96, 88, 0.18)` | `rgba(255, 255, 255, 0.18)` | host's own |  |
| `--dsw-specific-sidebar-nav-item-active` | `#FCFAF5` | `#4A5157` | host's own |  |
| `--dsw-specific-sidebar-nav-item-active-accent` | `rgba(69, 106, 128, 0.14)` | `rgba(147, 188, 216, 0.14)` | host's own |  |
| `--dsw-specific-sidebar-glass-fill` | `rgba(252, 250, 245, 0.55)` | `rgba(56, 62, 67, 0.55)` | host's own |  |
| `--dsw-specific-sidebar-glass-hover` | `rgba(252, 250, 245, 0.32)` | `rgba(56, 62, 67, 0.32)` | host's own |  |
| `--dsw-specific-sidebar-glass-collapsed-fill` | `transparent` | `rgba(56, 62, 67, 0.55)` | host's own |  |
| `--dsw-specific-sidebar-glass-collapsed-hover` | `var(--dsh-deepcraft-hover-bg)` | `rgba(56, 62, 67, 0.32)` | host's own |  |
| `--dsw-alias-switch-thumb` | `#FCFAF5` | `#EBEEF0` | host's own |  |
| `--dsw-alias-tooltip-bg` | `#3B3D3F` | `#1E2A31` | host's own |  |
| `--dsw-alias-tooltip-label` | `#F8F4ED` | `#EBEEF0` | host's own |  |
| `--dsw-alias-toast-bg` | `#3B3D3F` | `#1E2A31` | host's own |  |
| `--dsw-alias-toast-label` | `#F8F4ED` | `#EBEEF0` | host's own |  |
| `--dsw-alias-toast-action` | `#B9E2FF` | `#B9E2FF` | host's own |  |
| `--dsw-alias-scrollbar-bg-l1` | `rgba(59, 61, 63, 0.08)` | `rgba(255, 255, 255, 0.10)` | host's own |  |
| `--dsw-alias-scrollbar-bg-l2` | `rgba(59, 61, 63, 0.12)` | `rgba(255, 255, 255, 0.13)` | host's own |  |
| `--dsw-alias-scrollbar-hover-l1` | `rgba(59, 61, 63, 0.18)` | `rgba(255, 255, 255, 0.16)` | host's own |  |
| `--dsw-alias-scrollbar-hover-l2` | `rgba(59, 61, 63, 0.24)` | `rgba(255, 255, 255, 0.20)` | host's own |  |
| `--dsw-menu-surface-fill` | `rgba(252, 250, 245, 0.92)` | `rgba(65, 72, 78, 0.88)` | host's own |  |
| `--dsw-alias-menu-group-header-fill` | `rgba(252, 250, 245, 0.96)` | `rgba(65, 72, 78, 0.94)` | host's own |  |
| `--shiki-token-constant` | `#456A80` | `#B9E2FF` | host's own |  |
| `--shiki-token-string` | `#4A6B4A` | `#A8DDAA` | host's own |  |
| `--shiki-token-comment` | `#8E9196` | `#A3B5C0` | host's own |  |
| `--shiki-token-keyword` | `#8B3A3A` | `#E6B1C4` | host's own |  |
| `--shiki-token-parameter` | `#A86432` | `#F1BEAD` | host's own |  |
| `--shiki-token-function` | `#6B4E8B` | `#D2A8FF` | host's own |  |
| `--shiki-token-string-expression` | `#4A6B4A` | `#A8DDAA` | host's own |  |
| `--shiki-token-punctuation` | `#6B6F73` | `#B7C5CE` | host's own |  |
| `--shiki-token-link` | `#456A80` | `#B9E2FF` | host's own |  |
| `--dsh-deepcraft-model` | `#6B4E8B` | `#D2A8FF` | `var(--dsw-alias-brand-primary)` | model badge and model identity ink |
| `--dsh-deepcraft-thinking` | `#7D1C4A` | `#E6B1C4` | `var(--dsw-alias-label-secondary)` | thinking block ink |
| `--dsh-deepcraft-tool` | `#6B6158` | `#C5CACE` | `var(--dsw-alias-label-secondary)` | tool block ink |
| `--dsh-deepcraft-agent` | `#36705A` | `#6FC7A8` | `var(--dsw-alias-label-secondary)` | subagent identity ink |
| `--dsh-deepcraft-context` | `#456A80` | `#93BCD8` | `var(--dsw-alias-brand-primary)` | context usage ink |
| `--dsh-deepcraft-notice` | `#8B5E15` | `#D6C077` | `var(--dsw-alias-state-business-primary)` | notice and approval ink |
| `--dsh-deepcraft-success` | `#4A6B4A` | `#8CC790` | `var(--dsw-alias-state-success-primary)` | success state ink |
| `--dsh-deepcraft-warning` | `#7A4A20` | `#D9B56A` | `var(--dsw-alias-state-warn-primary)` | warning state ink |
| `--dsh-deepcraft-error` | `#8B3A3A` | `#F0B8B8` | `var(--dsw-alias-state-error-primary)` | error state ink |
| `--dsh-deepcraft-prose` | `#1D2B3F` | `#E6F0F6` | `var(--dsw-alias-label-primary)` | chat prose body ink |
| `--dsh-deepcraft-quote` | `#606467` | `#BFCDD6` | `var(--dsw-alias-label-secondary)` | blockquote ink |
| `--dsh-deepcraft-quote-bg` | `rgba(122, 96, 88, 0.08)` | `rgba(255, 255, 255, 0.05)` | `none` | blockquote bed |
| `--dsh-deepcraft-tool-bg` | `rgba(42, 38, 34, 0.03)` | `rgba(255, 255, 255, 0.03)` | `none` | tool block bed |
| `--dsh-deepcraft-message-tint` | `#537D96` | `#93BCD8` | `var(--dsw-alias-brand-primary)` | the user bubble's tint under a wallpaper |
| `--dsh-deepcraft-field` | `#FCFAF5` | `rgba(0, 0, 0, 0.22)` | `var(--dsw-specific-input-major)` | the input field's recessed floor |
| `--dsh-deepcraft-track` | `rgba(59, 61, 63, 0.06)` | `rgba(0, 0, 0, 0.20)` | `var(--dsw-specific-selector)` | the slider and segmented track's recessed bed |
| `--dsh-deepcraft-thumb` | `#FCFAF5` | `rgba(255, 255, 255, 0.13)` | `var(--dsw-alias-switch-thumb)` | the one raised knob inside the groove |
<!-- /generated:tokens -->

## Palettes, material and font roles · 配色、材质与字体归属

The Colours row chooses the skin's own palette — **Evergarden** (the
default) — or **Follow the host**. Every
rule that writes a host colour token carries a palette gate in its selector;
under "follow the host" those rules drop out and the host's own tokens stand,
or another theme plugin's, such as a wallpaper plugin that clears the canvas
and turns the overlays to glass (D80).

The **material** layer is orthogonal to the palette (D84, D92): three own rows choose
the corner scale (Evergarden's soft ladder 4 / 6 / 8 / 12 / 14px, or the
host's), the shadow style (the three warm-ink elevation levels, flat strokes
without shadows, or the host's) and the sidebar's glass. The reference
durations of 150 / 200 / 250ms ride the material layer without a separate
choice; the animation preference still decides whether motion plays between
the system answer, reduced and always. Each aspect falls back to the host's
value on its own.
`packages/client/src/theme/material.css` holds the rules, gated on the three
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
palette the row is disabled and the stored colour kept. It never reaches the
status and conversation-hierarchy colours below: those carry meaning and keep
their semantic hues under any accent (D88).

## Status colours and the conversation's hierarchy · 功能色与对话层次

The conversation's state rows and reading layers are meaning, not mood (D88):
the model badge, the thinking, tool, subagent, context and notice rows, and
the success, warning and error states each carry their own foreground, while
the prose line, the citation and its faint bed and the tool block's faint bed
form the reading hierarchy. Every value is stated per theme in the palette
tables — the build fails on a gap — and neither the custom accent nor a
wallpaper's derived colours ever rewrites them. Changing the wallpaper must
not move the brand, buttons, focus rings, body text or these functional
colours.

A wallpaper's derived colours touch material alone (D88): the glass panes and
the backdrop veil — the surfaces translucent under a wallpaper in the first
place — take a small mix of the derived foreground. The sidebar's own base is
transparent and stays out of it, as do solid fills, content ink and edge
semantics. The user bubble carries its own stable tint token — it is not part
of the derivation, though it may share the glass material bed.

## Paper grain and sunlit tree shadows · 纸感与树影

Two atmosphere preferences stand orthogonal to the wallpaper (D88).

**Paper texture** offers off, rice paper (the default), cotton paper and fine
grain, a strength from 1 to 5 (default 3) and a scope of desktop only (default)
or entire screen (D94). Level 3 wears each tile at its own alpha; levels 1 and
2 fade it toward transparent with a cross-fade, and levels 4 and 5 stack a
second tile layer. Strength and scope rows appear only while a grade is on.
The light theme's rice paper uses the bundled HanaAgent grain (Apache-2.0) and
keeps wearing it over the bare canvas as before; in dark the rice tile adapts
to the dark ground, pressed low enough not to glare. The dark rice, cotton and
fine tiles are this package's own SVG artwork and use no upstream texture.

With the desktop scope, the grain paints the canvas layers: on the bare page
the root and centre column, and under a wallpaper the root above the veil and
below the text, in the still, video and animated cases alike. It is never
folded into the veil itself. In the dark theme the layer takes care not to
stack its transparency with the conversation column's own, and below full
surface opacity it yields to the body's shared background pass like everything
else. With the screen scope, those canvas layers draw no grain; one fixed,
click-through layer at `--dsh-deepcraft-layer-paper` covers the whole window,
so text, cards and wallpaper all carry the texture.

**Sunlit tree shadows** is an off-by-default ambience switch with a light
time (noon, morning, dusk or a random pick per mount) and a strength between
0 and 1: a self-made shadow layer cast over the window, independent of any
wallpaper and yielding with the host's own hiding. Its cycle reads the
dedicated duration token, and the Reduced animation choice stills it. The
switch and its sub-rows live on the Background tab under Light (D92).

**Surface opacity** (Background) applies one factor to the fixed background
that combines the canvas fill and paper grain. The shell's root,
frame and conversation column yield their backgrounds to that assembly, so the
remaining share shows the desktop's acrylic backdrop (`theme/chrome.css`). The
sidebar tint scales by the same factor (`theme/material.css`). Under a
wallpaper, the dial scales the veil and glass surfaces, while the paper grain
keeps its own layer above the veil as its own preference; the screen-scope
overlay sits above that assembly and is not scaled by the dial.

## Typography

Only families are stated (D81): every host element keeps the size, weight,
line height and spacing its own rules give it.

- **Interface** — chrome and body (`--dsw-font-family`). `Follow the host`
  leaves the host's own token untouched.
- **Prose** — Markdown body and headings (`--dsh-deepcraft-font-prose`); the
  factory face is EB Garamond, and it follows the interface only when the
  reader chooses it.
- **Code** — code blocks, inline code and technical labels
  (`--ds-font-family-code`). `Follow the host` leaves the host's own token
  untouched.
- **Brand** — the lockup follows the prose face (`--dsh-deepcraft-font-brand`).

A family declaration lands after the host's own `font:` shorthands and
overrides the family they name alone. The `@font-face` registrations serve the
bundled faces and the user's own copies from `$DSH_HOME/dsh-deepcraft/fonts/`;
a missing file falls through the stack. The bundled Latin faces are Inter,
Geist Sans, Fixel Text, Atkinson Hyperlegible, Noto Serif, Source Serif 4,
Literata, EB Garamond, JetBrains Mono, Geist Mono, Fira Code and Commit Mono, all under the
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
| `--dsh-deepcraft-blur-enter` | `3px` | the blur a settings page or a line of the home greeting passes through as it slides or rises in |
| `--dsh-deepcraft-scale-dropdown` | `0.97` | the scale a menu grows from out of its trigger |
| `--dsh-deepcraft-scale-dropdown-exit` | `0.99` | the scale a menu shrinks to while it fades on closing |
| `--dsh-deepcraft-timing-feedback` | `var(--dsh-deepcraft-duration-feedback) var(--dsh-deepcraft-ease-standard)` | shorthand: a control's state change, written after the property in a transition |
| `--dsh-deepcraft-duration-material-fast` | `150ms` | material layer: the host’s fast transition (D84) |
| `--dsh-deepcraft-duration-material-base` | `200ms` | material layer: the host’s base transition (D84) |
| `--dsh-deepcraft-duration-material-slow` | `250ms` | material layer: the host’s slow transition (D84) |
| `--dsh-deepcraft-duration-sunlight` | `12s` | the sunlight tree-shadow overlay's slow drift cycle (D88) |
| `--dsh-deepcraft-ease-sunlight` | `ease-in-out` | the sunlight tree-shadow overlay's swaying curve, mirroring the mascot's breathing cycles (D88) |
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
| `--dsh-deepcraft-layer-paper` | `100000` | the click-through paper layer over the whole window when the reader chooses the screen scope |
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
