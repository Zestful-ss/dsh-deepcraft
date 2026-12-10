import { HARMONYOS_FACES } from './fonts-harmonyos'

/**
 * The font face catalogue the build reads to write the `@font-face`
 * registrations: every face the package ships. It stands beside the font
 * files themselves rather than in packages/client/src because nothing in the
 * browser bundle consumes it — the runtime reads only the role stacks
 * (packages/client/src/theme/fonts.ts), and a data table inside the bundle's
 * reach would be parsed and held by every page load for nothing (esbuild's
 * single-file output does not shake an unused export off a module whose other
 * exports ship). The build loads this module through scripts/shared/ts-module.cjs.
 */

/** One bundled face. `weight` is a CSS range on a variable file or one weight on a static cut. */
export interface FontFaceSpec {
  family: string
  file: string
  weight: string
  style?: 'normal' | 'italic'
  format?: 'truetype' | 'truetype-variations' | 'woff2'
  /** The codepoints this slice covers; emitted as the @font-face `unicode-range` when set. */
  unicodeRange?: string
}

/** The families every file in the package is registered under. */
export const FONT_FACES: readonly FontFaceSpec[] = [
  { family: 'Anthropic Sans Web Text', file: 'AnthropicSansWebText.ttf', weight: '400', format: 'truetype' },
  { family: 'Anthropic Serif Web Text', file: 'AnthropicSerifWebText.ttf', weight: '400', format: 'truetype' },
  { family: 'Anthropic Mono Web', file: 'AnthropicMonoWeb.ttf', weight: '400', format: 'truetype' },
  { family: 'DeepCraft Inter', file: 'InterVariable.woff2', weight: '100 900' },
  { family: 'DeepCraft Noto Serif', file: 'NotoSerifVariable.woff2', weight: '100 900' },
  { family: 'JetBrains Mono', file: 'JetBrainsMonoVariable.ttf', weight: '100 800', format: 'truetype-variations' },
  { family: 'JetBrains Mono', file: 'JetBrainsMonoItalicVariable.ttf', weight: '100 800', style: 'italic', format: 'truetype-variations' },
  { family: 'DeepCraft Geist Sans', file: 'GeistSansVariable.woff2', weight: '100 900' },
  { family: 'DeepCraft Fixel Text', file: 'FixelText-Regular.woff2', weight: '400' },
  { family: 'DeepCraft Fixel Text', file: 'FixelText-Medium.woff2', weight: '500' },
  { family: 'DeepCraft Fixel Text', file: 'FixelText-SemiBold.woff2', weight: '600' },
  { family: 'DeepCraft Atkinson Hyperlegible', file: 'AtkinsonHyperlegibleNextVariable.woff2', weight: '200 800' },
  { family: 'DeepCraft Source Serif 4', file: 'SourceSerif4Variable.woff2', weight: '200 900' },
  { family: 'DeepCraft Source Serif 4', file: 'SourceSerif4Variable-Italic.woff2', weight: '200 900', style: 'italic' },
  { family: 'DeepCraft Literata', file: 'LiterataVariable.woff2', weight: '200 900' },
  { family: 'DeepCraft Literata', file: 'LiterataVariable-Italic.woff2', weight: '200 900', style: 'italic' },
  { family: 'DeepCraft EB Garamond', file: 'EBGaramondVariable.woff2', weight: '400 800' },
  { family: 'DeepCraft EB Garamond', file: 'EBGaramondVariable-Italic.woff2', weight: '400 800', style: 'italic' },
  { family: 'DeepCraft Geist Mono', file: 'GeistMonoVariable.woff2', weight: '100 900' },
  { family: 'DeepCraft Geist Mono', file: 'GeistMonoVariable-Italic.woff2', weight: '100 900', style: 'italic' },
  { family: 'DeepCraft Fira Code', file: 'FiraCodeVariable.woff2', weight: '300 700' },
  { family: 'DeepCraft Commit Mono', file: 'CommitMono-Regular.woff2', weight: '400' },
  { family: 'DeepCraft Commit Mono', file: 'CommitMono-Italic.woff2', weight: '400', style: 'italic' },
  // HarmonyOS Sans SC ships as 82 unicode-range slices per weight; the CJK UI
  // stack below is the only role that names the family, so only it pays for
  // the slices (they download per range, on demand).
  ...HARMONYOS_FACES,
]
