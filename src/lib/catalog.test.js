import { expect, it } from 'vitest'
import { createCatalog } from './catalog.js'

it('matches a name, an aka, a generic substitute, and a split "a/b"', () => {
  const c = createCatalog({
    brand: { name: 'Brand X', aka: ['x'], substitute: { item: 'plain thing' } },
    other: { name: 'Other', substitute: { item: 'x' } }, // collides with Brand X's aka
  })
  expect(c.resolve(' PLAIN thing')).toEqual(['brand'])
  expect(c.resolve('x')).toEqual(['brand']) // a real aka beats a generic
  expect(c.resolve('x / other')).toEqual(['brand', 'other'])
  expect(c.resolve('nope')).toEqual([])
  expect([...c.unmatched]).toEqual(['nope'])
})
