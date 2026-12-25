// Loads the repo's YAML at build time. Vite inlines each file as a string
// (?raw) and js-yaml parses it in the browser — no server, no fetch.
import yaml from 'js-yaml'
import targetsRaw from '../../data/targets.yml?raw'
import standingRaw from '../../data/standing.yml?raw'
import groceryRaw from '../../data/grocery.yml?raw'

const weekFiles = import.meta.glob('../../data/weeks/*.yml', {
  query: '?raw',
  import: 'default',
  eager: true,
})

export const targets = yaml.load(targetsRaw).targets
export const standing = yaml.load(standingRaw).standing
export const catalog = yaml.load(groceryRaw).catalog

// Newest week first.
export const weeks = Object.values(weekFiles)
  .map((raw) => yaml.load(raw))
  .sort((a, b) => String(b.week.id).localeCompare(String(a.week.id)))
