import { describe, expect, it } from 'vitest'
import { parseYaml } from './parse.js'
import { formatDay } from './dates.js'
import { getToday, pickWeek } from './today.js'

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h)

describe('getToday', () => {
  it('is never earlier than Dec 27 during the beta', () => {
    expect(getToday({ search: '', now: at(2026, 12, 24) })).toBe('2026-12-27')
  })
  it('uses the local date after that, including late at night', () => {
    expect(getToday({ search: '', now: at(2026, 12, 29, 23) })).toBe('2026-12-29')
  })
  it('takes a ?today= override and ignores a bad one', () => {
    expect(getToday({ search: '?today=2026-12-29', now: at(2027, 2, 1) })).toBe('2026-12-29')
    expect(getToday({ search: '?today=2026-02-31', now: at(2027, 2, 1) })).toBe('2027-02-01')
  })
})

describe('pickWeek', () => {
  const weeks = ['2027-01-10', '2026-12-27'].map((id) => ({ week: { id } }))
  const pick = (today) => { const p = pickWeek(weeks, today); return [p.week.week.id, p.when] }
  it('prefers the current week, then the next, then the last', () => {
    expect(pick('2027-01-02')).toEqual(['2026-12-27', 'current'])
    expect(pick('2027-01-03')).toEqual(['2027-01-10', 'upcoming'])
    expect(pick('2027-01-17')).toEqual(['2027-01-10', 'past'])
  })
  it('returns null with no weeks', () => expect(pickWeek([], '2026-12-27')).toBeNull())
})

it('keeps an unquoted YAML date as the same day', () => {
  expect(formatDay(parseYaml('date: 2026-12-27').date)).toBe('Sun 12/27')
})
