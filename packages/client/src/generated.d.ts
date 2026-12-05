/**
 * The module scripts/build.mjs generates while bundling (D36): build output
 * the source imports by name instead of reading it from text placeholders.
 */
declare module 'virtual:dsh-deepcraft/generated' {
  /** The skin's stylesheet: the generated token sheet and the src/ stylesheets in order, the composer gate stamped (D9). */
  export const STYLESHEET: string
  /** The @font-face sheet's hashed address on the asset route (scripts/shared/design-tokens.mjs fontFacesSheet); the page links it rather than carrying it in this bundle. */
  export const FONT_FACES_URL: string
  /** The deferred features' own sheets, by feature id, as hashed addresses on the asset route (D72); the entry links one when the feature installs and unlinks it with the feature's teardown. */
  export const FEATURE_SHEETS: Record<string, string>
  /** Vendor lockup markup by brand id (packages/assets/src/icons/combine/). */
  export const COMBINE_SVGS: Record<string, string>
  /** The vendor's own word each lockup draws, by brand id. */
  export const COMBINE_WORDS: Record<string, string>
  /** A hash of the bundle, written in after bundling (D3). */
  export const BUILD_ID: string
  /** The version of the package this bundle was built from; the account Remote wants a client build version. */
  export const CLIENT_VERSION: string
  /** The motion tokens, by token name (packages/client/src/theme/tokens.json, D9); read through shared/motion.ts. */
  export const MOTION: Record<string, string>
  /** The bundled wallpapers the settings page offers, by their ids (packages/assets/src/wallpapers/, D72). */
  export const WALLPAPERS: Record<string, { url: string, video: boolean }>

  /** The palette cards' swatch colours, by palette id and theme (theme/tokens.json, D80); every colour a literal, so a card paints the palette it offers rather than the one in force. */
  export const PALETTE_SWATCHES: Record<string, { light: PaletteSwatchTheme, dark: PaletteSwatchTheme }>

  /** One theme of one palette card: the canvas fill, the sample text ink, and the colour dots. */
  export interface PaletteSwatchTheme {
    canvas: string
    ink: string
    dots: string[]
  }

  /** The bundled still-sprite mascots the chat pet choice offers, by their ids (packages/assets/src/mascot/). */
  export const PET_SPRITES: Record<string, string>
}

/**
 * The modules the feature chunks share with the bundle (D72), by the id each
 * chunk asks for: a source module's repository path, or a host package's name.
 */
declare module 'virtual:dsh-deepcraft/chunk-modules' {
  export const CHUNK_MODULES: Record<string, unknown>
}

/** The feature registry scripts/build.mjs generates from the manifests (D72), in install order. */
declare module 'virtual:dsh-deepcraft/features' {
  export const FEATURES: import('./core/feature').Feature[]
}

/**
 * The row controls scripts/build.mjs collects from the features' own settings
 * modules (D72), by feature id and the name the manifest's row gives them.
 */
declare module 'virtual:dsh-deepcraft/settings-controls' {
  export const ROW_CONTROLS: Record<string, import('./core/feature').SettingsRowControls>
}
