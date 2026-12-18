/**
 * The preferences: one declaration each, shared by both halves (D73).
 *
 * The host settings namespace holds the store; this table declares the key,
 * the type and the default, and `clampPrefs` maps a stored value onto the
 * declared shape so a preference is always in force. The browser half mirrors
 * the set onto the document (packages/client/src/core/prefs.ts, D75), and the
 * feature that reads it (its settings row follows the same table, D72).
 */

/* ---------- the value vocabulary ---------- */

/** How the custom brand images are painted: in their own colours, or as a shape in the text colour. */
export const BRAND_INK_ORIGINAL = 'original'
export const BRAND_INK_TEXT = 'text'
export const BRAND_INKS = [BRAND_INK_ORIGINAL, BRAND_INK_TEXT] as const
/** Longest accepted brand name. */
export const BRAND_NAME_MAX = 40

/**
 * The animation choice: `system` follows the operating system's own
 * reduced-motion request, `reduced` stills everything the skin animates,
 * and `full` plays regardless. Only the resolved answer reaches the
 * document: a stylesheet cannot rewrite its own media queries, so "always
 * play" has to be a value the rules can test.
 */
export const MOTION_SYSTEM = 'system'
export const MOTION_REDUCED = 'reduced'
export const MOTION_FULL = 'full'
export const MOTION_MODES = [MOTION_SYSTEM, MOTION_REDUCED, MOTION_FULL] as const

/**
 * Who paints the colours: the skin's evergarden palette — a full light and
 * dark set of its own (theme/tokens.json, D80), drawn from the Evergarden
 * visual system — or the host's colour tokens left to the host and other
 * theme plugins.
 */
export const PALETTE_EVERGARDEN = 'evergarden'
export const PALETTE_HOST = 'host'
/** The skin's own palettes, in the settings page's order; `PALETTE_HOST` follows them. */
export const SKIN_PALETTES = [PALETTE_EVERGARDEN] as const
export const PALETTES = [...SKIN_PALETTES, PALETTE_HOST] as const

/**
 * The material layer's two answers per aspect (D84): the reference theme's
 * value, or the host's own. It is orthogonal to the palette — any palette can
 * carry the shape language, and the shipped default is the reference one.
 */
export const MATERIAL_REFERENCE = 'reference'
export const MATERIAL_HOST = 'host'
export const MATERIAL_RADII = [MATERIAL_REFERENCE, MATERIAL_HOST] as const
export const MATERIAL_SHADOWS_FLAT = 'flat'
export const MATERIAL_SHADOWS = [MATERIAL_REFERENCE, MATERIAL_SHADOWS_FLAT, MATERIAL_HOST] as const
export const MATERIAL_MOTIONS = [MATERIAL_REFERENCE, MATERIAL_HOST] as const
/** Who sets each type role: the host's own face, one of the skin's, or a family list the reader types. */
export const FONT_HOST = 'host'
export const FONT_FOLLOW = 'follow'
export const FONT_CUSTOM = 'custom'
/** A pet sound pick: a bundled tone, `off`, or the reader's own uploaded file for the event. */
export const PET_SOUND_OFF = 'off'
export const PET_SOUND_CUSTOM = 'custom'
export const PET_SOUND_CHOICES = [PET_SOUND_OFF, 'startup-chime', 'ring-chime', 'item-found', 'gem-collect', 'item-fanfare', 'victory-fanfare', 'secret-chime', 'error-buzz', 'chime', 'ding', PET_SOUND_CUSTOM] as const
export const FONT_UI_INTER = 'inter'
export const FONT_UI_HARMONY = 'harmony'
export const FONT_UI_GEIST = 'geist'
export const FONT_UI_FIXEL = 'fixel'
export const FONT_UI_ATKINSON = 'atkinson'
export const FONT_UI_ANTHROPIC = 'anthropic'
export const FONT_PROSE_NOTO = 'noto-serif'
export const FONT_PROSE_SOURCE = 'source-serif'
export const FONT_PROSE_LITERATA = 'literata'
export const FONT_PROSE_GARAMOND = 'eb-garamond'
export const FONT_PROSE_ANTHROPIC = 'anthropic-serif'
export const FONT_CODE_JETBRAINS = 'jetbrains'
export const FONT_CODE_GEIST = 'geist-mono'
export const FONT_CODE_FIRA = 'fira-code'
export const FONT_CODE_COMMIT = 'commit-mono'
export const FONT_CODE_ANTHROPIC = 'anthropic-mono'
export const FONT_UI_VALUES = [FONT_HOST, FONT_UI_HARMONY, FONT_UI_INTER, FONT_UI_GEIST, FONT_UI_FIXEL, FONT_UI_ATKINSON, FONT_UI_ANTHROPIC, FONT_CUSTOM] as const
export const FONT_PROSE_VALUES = [FONT_FOLLOW, FONT_PROSE_NOTO, FONT_PROSE_SOURCE, FONT_PROSE_LITERATA, FONT_PROSE_GARAMOND, FONT_PROSE_ANTHROPIC, FONT_CUSTOM] as const
export const FONT_CODE_VALUES = [FONT_HOST, FONT_CODE_JETBRAINS, FONT_CODE_GEIST, FONT_CODE_FIRA, FONT_CODE_COMMIT, FONT_CODE_ANTHROPIC, FONT_CUSTOM] as const
/** Longest accepted custom family list. */
export const FONT_LIST_MAX = 160

/** The mascot on the composer: the reader's Petdex package, or none. */
export const MASCOT_BRAND = 'brand'
export const MASCOT_OFF = 'off'
export const MASCOTS = [MASCOT_BRAND, MASCOT_OFF] as const
/** Where the mascot stands: the home page alone, or the home page and the conversation. */
export const MASCOT_SCOPE_HOME = 'home'
export const MASCOT_SCOPE_ALL = 'all'
export const MASCOT_SCOPES = [MASCOT_SCOPE_HOME, MASCOT_SCOPE_ALL] as const

/** Longest accepted pet id: a package directory name the official player can open. */
export const PET_ID_MAX = 63


/**
 * Where the window's wallpaper comes from: `off` leaves the window bare
 * (each palette's own canvas and the material layer's ambient light), `custom`
 * layers the reader's own image or video under the whole shell, `builtin`
 * selects a packaged file, and `gallery` selects an image from a local album.
 */
export const WALLPAPER_OFF = 'off'
export const WALLPAPER_CUSTOM = 'custom'
export const WALLPAPER_BUILTIN = 'builtin'
/** A canvas theme the skin paints itself; no file and no video decoder stand behind it. */
export const WALLPAPER_DYNAMIC = 'dynamic'
export const WALLPAPER_GALLERY = 'gallery'
export const WALLPAPER_SOURCES = [WALLPAPER_OFF, WALLPAPER_CUSTOM, WALLPAPER_BUILTIN, WALLPAPER_DYNAMIC, WALLPAPER_GALLERY] as const

/** The canvas wallpapers the dynamic source offers, in the picker's order. */
export const DYNAMIC_WALLPAPER_AURORA = 'aurora-drift'
export const DYNAMIC_WALLPAPER_NEBULA = 'nebula-flow'
export const DYNAMIC_WALLPAPER_LATTICE = 'lumen-lattice'
export const DYNAMIC_WALLPAPERS = [DYNAMIC_WALLPAPER_AURORA, DYNAMIC_WALLPAPER_NEBULA, DYNAMIC_WALLPAPER_LATTICE] as const

/**
 * How a wallpaper plays while it is a video: `static` holds its first frame,
 * `dynamic` lets it loop while the page is shown. Still images read it never.
 */
export const WALLPAPER_MOTION_STATIC = 'static'
export const WALLPAPER_MOTION_DYNAMIC = 'dynamic'
export const WALLPAPER_MOTIONS = [WALLPAPER_MOTION_STATIC, WALLPAPER_MOTION_DYNAMIC] as const

/** How much of the wallpaper shows through the canvas veil: 0 hides it under the canvas colour, 1 shows it bare. */
export const WALLPAPER_VISIBILITY_MIN = 0
export const WALLPAPER_VISIBILITY_MAX = 1
export const WALLPAPER_VISIBILITY_STEP = 0.05
/** The blur over the wallpaper, in CSS pixels; 0 leaves it sharp. */
export const WALLPAPER_BLUR_MIN = 0
export const WALLPAPER_BLUR_MAX = 20
export const WALLPAPER_BLUR_STEP = 1

/** The colour treatment baked into the wallpaper's bitmap copy. */
export const WALLPAPER_FILTER_NONE = 'none'
export const WALLPAPER_FILTER_WARM = 'warm'
export const WALLPAPER_FILTER_COOL = 'cool'
export const WALLPAPER_FILTER_MONO = 'mono'
export const WALLPAPER_FILTERS = [WALLPAPER_FILTER_NONE, WALLPAPER_FILTER_WARM, WALLPAPER_FILTER_COOL, WALLPAPER_FILTER_MONO] as const

/** The darkening at the edges of the wallpaper, as an amount from 0 to 1. */
export const WALLPAPER_VIGNETTE_MIN = 0
export const WALLPAPER_VIGNETTE_MAX = 1
export const WALLPAPER_VIGNETTE_STEP = 0.05
/** The grain over the wallpaper, as an amount from 0 to 1. */
export const WALLPAPER_GRAIN_MIN = 0
export const WALLPAPER_GRAIN_MAX = 1
export const WALLPAPER_GRAIN_STEP = 0.02

/**
 * The paper texture the canvas carries: `off` leaves the ground bare, the
 * other three are grain scales — rice paper (the texture the warm-paper
 * ground ships with), cotton paper's broader fibre and a fine grain. It is
 * independent of the wallpaper's film grain, which is baked into the
 * picture itself.
 */
export const PAPER_OFF = 'off'
export const PAPER_RICE = 'rice'
export const PAPER_COTTON = 'cotton'
export const PAPER_FINE = 'fine'
export const PAPER_TEXTURES = [PAPER_OFF, PAPER_RICE, PAPER_COTTON, PAPER_FINE] as const
/** How strongly the chosen paper tile reads, from half to one and a half times its shipped strength. */
export const PAPER_STRENGTH_MIN = 0.5
export const PAPER_STRENGTH_MAX = 1.5
export const PAPER_STRENGTH_STEP = 0.25

/** The leaf shadows' strength over the canvas, as an amount from 0 to 1. */
export const SUNLIGHT_STRENGTH_MIN = 0
export const SUNLIGHT_STRENGTH_MAX = 1
export const SUNLIGHT_STRENGTH_STEP = 0.05

/** The light time a sunlit shadow layer reads: a fixed time, or one picked each time it mounts. */
export const SUNLIGHT_TIME_NOON = 'noon'
export const SUNLIGHT_TIME_MORNING = 'morning'
export const SUNLIGHT_TIME_DUSK = 'dusk'
export const SUNLIGHT_TIME_RANDOM = 'random'
export const SUNLIGHT_TIMES = [SUNLIGHT_TIME_NOON, SUNLIGHT_TIME_MORNING, SUNLIGHT_TIME_DUSK, SUNLIGHT_TIME_RANDOM] as const

/**
 * The shell's surface opacity toward what stands behind the window, as a
 * percentage: 100 paints every fill as it always did, lower lets the acrylic
 * window's backdrop show through the canvas fills and scales a wallpaper's
 * veil with the same factor.
 */
export const BACKGROUND_OPACITY_MIN = 30
export const BACKGROUND_OPACITY_MAX = 100
export const BACKGROUND_OPACITY_STEP = 5
/* ---------- the table ---------- */

interface PrefSpecBase {
  /**
   * The shapes (or names) an earlier build stored, by the value as written:
   * each maps onto what it means under this declaration. A stored value that is
   * neither here nor acceptable under the declaration reads as the default.
   */
  readonly legacy?: Readonly<Record<string, unknown>>
}

interface BooleanSpec extends PrefSpecBase { readonly type: 'boolean', readonly default: boolean }
interface ChoiceSpec extends PrefSpecBase { readonly type: 'choice', readonly values: readonly string[], readonly default: string }
interface TextSpec extends PrefSpecBase { readonly type: 'text', readonly default: string, readonly max: number }
interface NumberSpec extends PrefSpecBase { readonly type: 'number', readonly default: number, readonly min: number, readonly max: number, readonly step: number }

interface ColorSpec extends PrefSpecBase { readonly type: 'color', readonly default: string }

/** One preference's declaration: its type, its default, and what its type adds to that. */
export type PrefSpec = BooleanSpec | ChoiceSpec | TextSpec | ColorSpec | NumberSpec

/**
 * One declaration per preference (D73). A `choice`'s values are the set a stored
 * value is held to; a `legacy` entry is a shape an earlier build wrote. The host
 * half's form carries the keys and the defaults and stays permissive about the
 * shapes, so an old value never keeps the package from starting.
 */
export const PREFS = {
  brandName: { type: 'text', default: '', max: BRAND_NAME_MAX },
  brandInk: { type: 'choice', values: BRAND_INKS, default: BRAND_INK_ORIGINAL },
  brandAccent: { type: 'color', default: '' },
  motion: { type: 'choice', values: MOTION_MODES, default: MOTION_SYSTEM },
  /** The material layer's corner scale: the reference theme's 4/8/12, or the host's own (D84). */
  materialRadius: { type: 'choice', values: MATERIAL_RADII, default: MATERIAL_REFERENCE },
  /** Its shadows: the reference theme's three levels, flat (levels off, elevation drawn as a stroke), or the host's. */
  materialShadow: { type: 'choice', values: MATERIAL_SHADOWS, default: MATERIAL_REFERENCE },
  /** Its durations: the reference theme's 150/200/250ms, or the host's. */
  materialMotion: { type: 'choice', values: MATERIAL_MOTIONS, default: MATERIAL_REFERENCE },
  /** The sidebar's liquid glass: a translucent tint, a blur and an inner hairline. */
  materialGlass: { type: 'boolean', default: true },
  /** The ambient light behind the whole shell: three soft radial washes. */
  materialAmbient: { type: 'boolean', default: false },
  /** The session must name a subagent model rather than inherit the parent route. */
  subagentModelChoice: { type: 'boolean', default: false },
  /** The composer's own entry for the routes one session delegates on. */
  subagentModelPicker: { type: 'boolean', default: true },
  /** The composer's prism rim: a pointer-following iridescent edge over the card. */
  prismRim: { type: 'boolean', default: true },
  /** The composer's caret glow: a smooth trailing bar at the text insertion point. */
  smoothCaret: { type: 'boolean', default: true },
  /**
   * Long-text interactions (D89): fold long sent user messages behind an
   * expand/collapse button, and turn a long plain-text paste into the host's
   * own quote node holding the full body.
   */
  longTextFolding: { type: 'boolean', default: true },
  /**
   * Conversation progress aggregation (D90): while a turn runs, keep only the
   * latest explanation and current action in view; the earlier record stays
   * behind one reveal button. Off by default, and the host's own three
   * presentation options are saved only when the reader applies the preset.
   */
  conversationProgress: { type: 'boolean', default: false },
  palette: { type: 'choice', values: PALETTES, default: PALETTE_EVERGARDEN },
  fontUi: { type: 'choice', values: FONT_UI_VALUES, default: FONT_UI_HARMONY },
  fontProse: { type: 'choice', values: FONT_PROSE_VALUES, default: FONT_PROSE_GARAMOND },
  fontCode: { type: 'choice', values: FONT_CODE_VALUES, default: FONT_CODE_ANTHROPIC },
  fontUiCustom: { type: 'text', default: '', max: FONT_LIST_MAX },
  fontProseCustom: { type: 'text', default: '', max: FONT_LIST_MAX },
  fontCodeCustom: { type: 'text', default: '', max: FONT_LIST_MAX },
  /** The mascot on the composer; the resolved one rides the document. */
  mascot: { type: 'choice', values: MASCOTS, default: MASCOT_BRAND },
  mascotScope: { type: 'choice', values: MASCOT_SCOPES, default: MASCOT_SCOPE_ALL },
  /** The chat pet, by package directory id; it follows neither the palette nor the brand (D80). */
  chatPet: { type: 'text', default: 'whaledou', max: PET_ID_MAX },
  /**
   * The sound the pet plays on each moment: a builtin id, `off`, or `custom`
   * naming the file the host half stores for the event (pet-sound contract).
   */
  petSoundAttention: { type: 'choice', values: PET_SOUND_CHOICES, default: PET_SOUND_OFF },
  petSoundError: { type: 'choice', values: PET_SOUND_CHOICES, default: PET_SOUND_OFF },
  petSoundSelect: { type: 'choice', values: PET_SOUND_CHOICES, default: PET_SOUND_OFF },
  petSoundStart: { type: 'choice', values: PET_SOUND_CHOICES, default: PET_SOUND_OFF },
  /**
   * The reader's own wallpaper: `custom` mounts the layer the host half's
   * wallpaper file serves under; `builtin` mounts one of the bundled set;
   * `off` takes it off again (live, D72). A fresh install shows the palette's
   * own ground: under evergarden that ground carries the paper grain (D87),
   * which a factory wallpaper would cover.
   */
  wallpaperSource: { type: 'choice', values: WALLPAPER_SOURCES, default: WALLPAPER_OFF },
  /** The bundled wallpaper's id while the source is `builtin`; a text field so the build can hold the set to the files it ships. */
  wallpaperBuiltinId: { type: 'text', default: 'cindy-whisper', max: 40 },
  /** The source picker remembers this album/file pair independently of the upload and bundled pick. */
  wallpaperGalleryId: { type: 'text', default: '', max: 512 },
  /** The canvas theme the `dynamic` source paints. */
  wallpaperDynamicId: { type: 'choice', values: DYNAMIC_WALLPAPERS, default: DYNAMIC_WALLPAPER_AURORA },
  /** Whether each dynamic wallpaper pass starts at a random phase, or at the fixed start. */
  wallpaperDynamicRandom: { type: 'boolean', default: false },
  /** Whether to publish the image wallpaper's sampled accent colour. */
  wallpaperAccent: { type: 'boolean', default: true },
  /** The colour treatment baked into an image wallpaper. */
  wallpaperFilter: { type: 'choice', values: WALLPAPER_FILTERS, default: WALLPAPER_FILTER_NONE },
  /** How strongly the wallpaper darkens toward its edges. */
  wallpaperVignette: { type: 'number', default: 0.35, min: WALLPAPER_VIGNETTE_MIN, max: WALLPAPER_VIGNETTE_MAX, step: WALLPAPER_VIGNETTE_STEP },
  /** How much grain the wallpaper carries. */
  wallpaperGrain: { type: 'number', default: 0.18, min: WALLPAPER_GRAIN_MIN, max: WALLPAPER_GRAIN_MAX, step: WALLPAPER_GRAIN_STEP },
  /** How much of it shows through the canvas veil; the value reaches the sheet as `--dsh-deepcraft-wallpaper-visibility`. */
  wallpaperVisibility: { type: 'number', default: 0.4, min: WALLPAPER_VISIBILITY_MIN, max: WALLPAPER_VISIBILITY_MAX, step: WALLPAPER_VISIBILITY_STEP },
  /** The blur over it, in CSS pixels; the value reaches the sheet as `--dsh-deepcraft-wallpaper-blur`. */
  wallpaperBlur: { type: 'number', default: 0, min: WALLPAPER_BLUR_MIN, max: WALLPAPER_BLUR_MAX, step: WALLPAPER_BLUR_STEP },
  /** A video wallpaper's play choice; a still image never reads it. */
  wallpaperMotion: { type: 'choice', values: WALLPAPER_MOTIONS, default: WALLPAPER_MOTION_STATIC },
  /** Low power: stills the video and drops the wallpaper's blur. */
  wallpaperLite: { type: 'boolean', default: false },
  /**
   * The shell's surface opacity as a percentage (BACKGROUND_OPACITY_*): the
   * canvas, the conversation column and the sidebar's glass scale toward
   * transparent so the window's acrylic backdrop shows through, and a
   * wallpaper's veil scales with the same factor. 100 leaves every fill the
   * paint it has always been. The value reaches the sheet as
   * `--dsh-deepcraft-background-opacity` and the attribute
   * `data-dsh-deepcraft-background-opacity`, both absent at 100.
   */
  backgroundOpacity: { type: 'number', default: 100, min: BACKGROUND_OPACITY_MIN, max: BACKGROUND_OPACITY_MAX, step: BACKGROUND_OPACITY_STEP },
  /** The sidebar's recent block: conversations touched in the last day, at the top (D85). */
  recentSessions: { type: 'boolean', default: true },
  /** The paper texture over the canvas; `rice` is the texture the ground has always carried. */
  paperTexture: { type: 'choice', values: PAPER_TEXTURES, default: PAPER_RICE },
  /** How strongly the chosen paper texture reads; the value reaches the sheet through its own soft and strong tile. */
  paperStrength: { type: 'number', default: 1, min: PAPER_STRENGTH_MIN, max: PAPER_STRENGTH_MAX, step: PAPER_STRENGTH_STEP },
  /** Sunlit leaf shadows drifting over the window, as a clear day's light through branches. */
  sunlight: { type: 'boolean', default: false },
  /** The light time that places the leaf shadows, or a random pick each time they mount. */
  sunlightTime: { type: 'choice', values: SUNLIGHT_TIMES, default: SUNLIGHT_TIME_NOON },
  /** How strongly the leaf shadows read; the value reaches the sheet as `--dsh-deepcraft-sunlight-strength`. */
  sunlightStrength: { type: 'number', default: 0.35, min: SUNLIGHT_STRENGTH_MIN, max: SUNLIGHT_STRENGTH_MAX, step: SUNLIGHT_STRENGTH_STEP },
} as const satisfies Record<string, PrefSpec>

/** One preference's key. */
export type PrefKey = keyof typeof PREFS

/**
 * The preferences a feature switch follows live (D72): flipping one installs or
 * tears down the feature that names it, without a reload. A preference outside
 * this list is read by its feature at the moment it acts.
 */
export const LIVE_PREFS = [
  'longTextFolding',
  'conversationProgress',
  'mascot',
  'prismRim',
  'smoothCaret',
  'subagentModelPicker',
  'wallpaperSource',
  'recentSessions',
  'sunlight',
] as const satisfies readonly PrefKey[]
/** A preference a feature switch follows live. */
export type LivePref = typeof LIVE_PREFS[number]

/** One preference's value type, from its declaration. */
type SpecValue<S> =
  S extends { readonly type: 'boolean' } ? boolean :
    S extends { readonly type: 'choice', readonly values: readonly (infer V)[] } ? V :
      S extends { readonly type: 'text' | 'color' } ? string :
        S extends { readonly type: 'number' } ? number :
          never

/**
 * The preference shape the browser half reads: one field per declaration above,
 * a choice field carrying its own values as a union, so a misspelt value fails
 * the type check. A boolean preference is on unless stored as an explicit
 * `false`.
 */
export type Prefs = { [K in PrefKey]: SpecValue<typeof PREFS[K]> }

/** Every preference's shipped default, from the table above. */
export const PREF_DEFAULTS = Object.freeze(Object.fromEntries(
  Object.entries(PREFS).map(([key, spec]) => [key, spec.default]),
)) as unknown as Prefs

/** A `#rrggbb` colour, which is all the custom accent accepts. */
const COLOR_RE = /^#[0-9a-f]{6}$/i

/** The values earlier builds stored for their brand choice; only the migration below reads them (D80). */
const LEGACY_BRAND_DEEPSEEK = 'deepseek'
const LEGACY_BRAND_OFF = 'off'

/**
 * The colour palette a stored configuration means (D80). A value this build
 * knows wins; the host's palette stands, and everything else — the retired
 * claude id, the old brand's answer, and every palette id from before the
 * evergarden consolidation — reads as the default.
 */
function migratePalette(section: Record<string, unknown>) {
  const raw = section.palette
  if (typeof raw === 'string' && (PALETTES as readonly string[]).includes(raw)) return raw
  return raw === PALETTE_HOST ? PALETTE_HOST : PALETTE_EVERGARDEN
}

/**
 * The chat pet a stored configuration means (D80). The current field wins; an
 * older build's per-theme field is read next, with that field's own default
 * when it holds nothing; a configuration that never chose a theme keeps the
 * shipped pet.
 */
function migrateChatPet(section: Record<string, unknown>) {
  const current = typeof section.chatPet === 'string' ? section.chatPet.trim() : ''
  if (current !== '') return current.slice(0, PET_ID_MAX)
  const history = section.brand !== undefined || section.palette !== undefined
    || section.chatPetClaude !== undefined || section.chatPetDeepseek !== undefined
  if (!history) return 'whaledou'
  const brand = section.brand
  const deepseek = brand === LEGACY_BRAND_DEEPSEEK || brand === LEGACY_BRAND_OFF
  const older = typeof section[deepseek ? 'chatPetDeepseek' : 'chatPetClaude'] === 'string'
    ? (section[deepseek ? 'chatPetDeepseek' : 'chatPetClaude'] as string).trim()
    : ''
  return (older || (deepseek ? 'whaledou' : 'crab-buddy')).slice(0, PET_ID_MAX)
}

/** One preference's value, clamped to its declaration; anything unreadable reads as the default. */
function clampPref(spec: PrefSpec, raw: unknown): unknown {
  const legacy = spec.legacy === undefined ? undefined : spec.legacy[String(raw)]
  if (legacy !== undefined) return legacy
  switch (spec.type) {
    case 'number': {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return spec.default
      const clamped = Math.min(spec.max, Math.max(spec.min, Math.round(raw / spec.step) * spec.step))
      return Math.round(clamped * 1000) / 1000
    }
    case 'boolean': return typeof raw === 'boolean' ? raw : spec.default
    case 'choice': return typeof raw === 'string' && spec.values.includes(raw) ? raw : spec.default
    case 'text': return typeof raw === 'string' ? raw.trim().slice(0, spec.max) : spec.default
    case 'color': return typeof raw === 'string' && COLOR_RE.test(raw) ? raw.toLowerCase() : spec.default
  }
}

/**
 * Clamp one host value into the preference shape, field by field off the table:
 * a boolean stays on unless stored as `false`, a choice outside its set reads as
 * its default, a text is trimmed to its limit, and a colour must be `#rrggbb`.
 */
export function clampPrefs(value: unknown): Prefs {
  const section: Record<string, unknown> = value !== null && typeof value === 'object' ? value as Record<string, unknown> : {}
  const out: Record<string, unknown> = {}
  for (const [key, spec] of Object.entries(PREFS) as [PrefKey, PrefSpec][]) out[key] = clampPref(spec, section[key])
  // These two read fields the table no longer declares: the older build's brand
  // and its per-theme pets (D80).
  out.palette = migratePalette(section)
  out.chatPet = migrateChatPet(section)
  // The old single typeface choice: `host` meant every role followed the host;
  // `claude` meant the Anthropic trio, which is no longer a table default.
  if (section.fontUi === undefined && section.fontProse === undefined && section.fontCode === undefined) {
    if (section.typeface === 'host') {
      out.fontUi = FONT_HOST
      out.fontProse = FONT_FOLLOW
      out.fontCode = FONT_HOST
    } else if (section.typeface === 'claude') {
      out.fontUi = FONT_UI_ANTHROPIC
      out.fontProse = FONT_PROSE_ANTHROPIC
      out.fontCode = FONT_CODE_ANTHROPIC
    }
  }
  return out as unknown as Prefs
}
