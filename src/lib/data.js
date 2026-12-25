// Loads the repo's YAML at build time. Vite inlines each file as a string
// (?raw) and it's parsed in the browser — no server, no fetch.
import { parseYaml } from './parse.js'
import targetsRaw from '../../data/targets.yml?raw'
import standingRaw from '../../data/standing.yml?raw'
import groceryRaw from '../../data/grocery.yml?raw'
import huelRaw from '../../data/huel.yml?raw'
import swapsRaw from '../../data/swaps.yml?raw'
import masterListRaw from '../../docs/grocery-list.md?raw'

const weekFiles = import.meta.glob('../../data/weeks/*.yml', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// The meals behind Fixed Meals. A glob, so the app still builds without the file.
const fallbackFiles = import.meta.glob('../../data/fallback-week.yml', { query: '?raw', import: 'default', eager: true })
export const fallbackWeek = Object.values(fallbackFiles).map(parseYaml)[0] ?? null

export const targets = parseYaml(targetsRaw).targets
export const standing = parseYaml(standingRaw).standing
export const catalog = parseYaml(groceryRaw).catalog
export const huel = parseYaml(huelRaw).huel
export const swaps = parseYaml(swapsRaw).swaps
export const masterList = masterListRaw // Markdown

// Newest week first.
export const weeks = Object.values(weekFiles)
  .map(parseYaml)
  .filter((w) => w?.week?.id)
  .sort((a, b) => b.week.id.localeCompare(a.week.id))
