import yaml from 'js-yaml'

// CORE_SCHEMA has no timestamp type, so `date: 2026-12-27` stays the string
// "2026-12-27" instead of becoming a UTC Date that displays a day early.
export const parseYaml = (raw) => yaml.load(raw, { schema: yaml.CORE_SCHEMA })
