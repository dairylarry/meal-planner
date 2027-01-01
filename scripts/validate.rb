#!/usr/bin/env ruby
# validate.rb — the correctness GATE for a leaf-only week file.
# Derives every total the generator no longer writes (day totals, week average,
# batch accounting, AND each leftover's macros), checks the target bands, and
# verifies structure, references and the ingredient contract. Exit 1 on any
# hard failure.
#
# Usage: ruby scripts/validate.rb data/weeks/<sunday>.yml
#
# Strictness follows week.status:
#   live -> structural gaps (missing day or slot, unknown macro, batch feeds !=
#           portions, carb servings off) are FAILs.
#   beta -> the same findings are NOTICES, so a partial sample still reads.
# Always FAIL regardless of status: bad references, a non-Sunday week, a day
# outside the week, two snacks, a batch eaten past its 3-day window, a
# breakfast that isn't a standing breakfast, missing grams.
#
# Swap-only items (catalog swap_only: true, e.g. quinoa) FAIL anywhere in a day's
# meals: they're carb swaps he picks himself, never planned.
#
# Veg sides (fallback only): `veg_sides: { standard, note_md, items }`. A meal with
# veg_side: true is eaten with one side, so the day totals add veg_sides.standard.
#
# Extras (fallback only): a top-level `extras:` list of standalone meals not on a
# day. Checked like a meal (slot, kind standard or snack, macros, steps, grams,
# catalog items, unique title per slot), never counted in day totals.
#
# Shape (follows status): every dish and side has a non-empty `steps` list; rice
# (catalog items with cooked_yield) says basis: dry or cooked; days
# carry only date, lifting, office, holiday, meals.
#
# Huel swap (not the fallback): every standard or batch-cook lunch and dinner
# names `alt: { source: huel, topper }`; missing follows status, and a topper
# other than the closest (calories first, protein no more than 10 g under) is a
# notice. Every huel.yml option's ingredients resolve in the catalog.
#
# Starch: every standard or batch-cook lunch and dinner has a role: carb
# ingredient (Huel meals exempt); follows status, and always fails on an extra.
#
# Dairy (catalog items with dairy: true): the same dairy twice in a day and a
# week more than 10% over targets.dairy_g.week follow status, and so does a day
# outside day_min–day_max (not checked on the fallback); a week over the cap, or
# one meal over meal_max, is a notice.
#
# How macros compose for a meal:
#   own macros  +  Σ add_ons (resolved from standing.recipes)  +  (day: supplements)
# where "own macros" is:
#   open_slot        -> the slot `target`
#   batch_leftover   -> the batch per-portion = its cook meal's `macros`
#   otherwise        -> the meal's own `macros`
# plus, on batch meals only, `sides_macros` for any fresh `sides`.
#
# Spare batch starch: a meal with `carb_from: <batch id>` eats one of that batch's
# carb servings: rice, or sweet potato cooked with it (its own macros include it). Carb servings used =
# the batch's eaters + its carb_from meals, and must equal `carb_servings`.

require 'yaml'
require 'date'
require_relative 'lib/catalog'

ROOT = File.expand_path('..', __dir__)
WEEK = ARGV[0] or abort 'usage: ruby scripts/validate.rb data/weeks/<sunday>.yml'

load = ->(f) { YAML.safe_load(File.read(f), permitted_classes: [Date, Symbol], aliases: true) }

fails = []   # hard failures -> exit 1
notes = []   # soft flags -> reported, exit 0

begin
  targets  = load.(File.join(ROOT, 'data/targets.yml'))['targets']
  standing = load.(File.join(ROOT, 'data/standing.yml'))['standing']
  huel     = load.(File.join(ROOT, 'data/huel.yml'))['huel']
  wk       = load.(WEEK)
rescue => e
  puts "PARSE FAIL: #{e.message}"
  exit 1
end

LIVE    = wk.dig('week', 'status') == 'live'
FALLBACK = wk.key?('veg_sides') || wk.key?('extras')   # the fixed-meals menu, not a dated week
hard    = ->(msg) { (LIVE ? fails : notes) << msg }
RECIPES = standing['recipes'] || {}
OFFICE  = standing.dig('eating_out', 'places') || {}   # open-slot `ref`s resolve here
CAT     = Catalog.new(File.join(ROOT, 'data/grocery.yml'))
DAIRY   = targets['dairy_g'] || {}
SUPP    = (standing['supplements'] || {})['macros'] || {}
HUEL    = (huel && huel['toppers']) || {}
MK      = %w[calories protein_g fat_g carbs_g fiber_g]
SLOTS   = %w[breakfast lunch snack dinner]
KINDS   = %w[standard snack batch_cook batch_leftover open_slot]
BREAKFASTS = RECIPES.select { |_, r| r['type'] == 'breakfast' }.keys
topper_ok = ->(t) { t.nil? || t == 'none' || HUEL.key?(t) } # nil / 'none' = Huel base alone

# The Huel swap closest to a meal: calories first, among options whose protein is
# no more than 10 g under the meal's own (the most protein if none are). Options
# are the base alone ('none') and each topper's total, all with the fruit. At
# dinner, toppers marked caffeine: true (Boba) aren't offered.
HUEL_OPTS = ([['none', huel && huel.dig('base', 'macros')]] + HUEL.map { |id, t| [id, t['total']] }).select { |_, m| m }
CAFFEINE = HUEL.select { |_, t| t['caffeine'] }.keys
closest_huel = lambda do |mac, slot = nil|
  opts = slot == 'dinner' ? HUEL_OPTS.reject { |id, _| CAFFEINE.include?(id) } : HUEL_OPTS
  p = mac['protein_g'].to_f; k = mac['calories'].to_f
  ok = opts.select { |_, t| t['protein_g'].to_f >= p - 10 }
  ok.empty? ? opts.max_by { |_, t| t['protein_g'].to_f } : ok.min_by { |_, t| [(t['calories'].to_f - k).abs, -t['protein_g'].to_f] }
end
# Every Huel option's ingredients resolve in the catalog (the app lists them).
(huel ? [['plain', huel['plain']], ['base', huel['base']]] + HUEL.to_a : []).each do |id, o|
  Array(o && o['ingredients']).each do |ing|
    fails << "huel.yml #{id}: '#{ing['item']}' is not in data/grocery.yml" if CAT.resolve(ing['item'], track: false).empty?
  end
end

# add a macro hash into an accumulator; nil in a MEAL means "unknown" and poisons
# that macro's completeness so a band check won't run on a half-known number.
def add(acc, known, m, meal_source: true)
  return unless m
  MK.each do |k|
    v = m[k]
    if v.nil?
      known[k] = false if meal_source
    else
      acc[k] = (acc[k] || 0) + v
    end
  end
end

days = wk['days'] || []

# ---- week structure ---------------------------------------------------------
wid   = wk.dig('week', 'id')
start = (Date.parse(wid.to_s) rescue nil)
dates = days.map { |d| d['date'] }
if start.nil?
  fails << "week.id #{wid.inspect} is not a date"
else
  fails << "week.id #{start} is a #{start.strftime('%A')}, not a Sunday" unless start.sunday?
  expected = (0..6).map { |i| start + i }
  (expected - dates).each { |d| hard.("#{d}: day missing (a week is Sunday–Saturday, all 7 days)") }
  (dates - expected).each { |d| fails << "#{d}: outside the week #{start}–#{start + 6}" }
end
dups = dates.tally.select { |_, n| n > 1 }.keys
fails << "duplicate day(s): #{dups.join(', ')}" unless dups.empty?
notes << 'days are not in date order' unless dates.all? { |d| d.is_a?(Date) } && dates == dates.sort

# Every cooked or assembled lunch and dinner carries a starch (an ingredient with
# role: carb), even a light one. Leftovers follow their batch and open slots are
# judged at eat time, so neither is checked; Huel carries its own carbs.
CARB_MSG = 'no starch; every lunch and dinner has at least a light carb (e.g. 150 g kabocha)'
needs_carb = lambda do |m|
  next false unless %w[lunch dinner].include?(m['slot']) && %w[standard batch_cook].include?(m['kind'])
  ings = (m['dishes'] || []).flat_map { |d| d['ingredients'] || [] } + (m['ingredients'] || [])
  ings.none? { |i| i['role'] == 'carb' } && ings.none? { |i| CAT.resolve(i['item'], track: false).include?('huel-black') }
end

# ---- extras: menu meals not assigned to a day (the fallback's Fixed Meals) ---
# Same shape as a day meal, checked the same way, but standalone only (standard
# or snack) and outside the day totals; shopping.rb reads days only.
extras = wk['extras'] || []
fails << 'extras must be a list of meals' unless extras.is_a?(Array)
titles = Hash.new { |h, k| h[k] = {} } # slot -> title -> the meal's content
days.each { |d| (d['meals'] || []).each { |m| titles[m['slot']][m['title']] ||= m.reject { |k, _| k == 'slot' } } }
Array(extras).each_with_index do |m, i|
  where = "extras[#{i}] #{m['title'].inspect}"
  fails << "#{where}: slot '#{m['slot']}' is not one of #{SLOTS.join(', ')}" unless SLOTS.include?(m['slot'])
  fails << "#{where}: kind must be standard or snack (extras stand alone)" unless %w[standard snack].include?(m['kind'])
  %w[batch batch_ref carb_from from target options sides].each { |k| fails << "#{where}: '#{k}' isn't allowed on an extra" if m.key?(k) }
  fails << "#{where}: no title" if m['title'].to_s.strip.empty?
  fails << "#{where}: title already used in #{m['slot']} (titles name one meal)" if titles[m['slot']].key?(m['title'])
  titles[m['slot']][m['title']] = m
  mac = m['macros'] || {}
  miss = MK.reject { |k| mac[k].is_a?(Numeric) }
  fails << "#{where}: macros missing #{miss.join(', ')}" unless miss.empty?
  (m['add_ons'] || []).each { |a| fails << "#{where}: add_on '#{a}' not in standing.recipes" unless RECIPES.key?(a) }
  if (alt = m['alt']).is_a?(Hash) && alt['source'] == 'huel'
    fails << "#{where}: alt huel topper '#{alt['topper']}' not in huel.yml" unless topper_ok.(alt['topper'])
  end
  dishes = m['dishes'] || []
  if m['slot'] == 'breakfast'
    dishes.each { |d| fails << "#{where}: breakfast dish '#{d['id']}' is not a standing breakfast" unless BREAKFASTS.include?(d['id']) }
  end
  dishes.each { |d| fails << "#{where}: dish '#{d['id']}' has no steps" if Array(d['steps']).empty? }
  ings = dishes.flat_map { |d| d['ingredients'] || [] } + (m['ingredients'] || [])
  fails << "#{where}: no ingredients" if ings.empty?
  fails << "#{where}: #{CARB_MSG}" if needs_carb.(m)
  ings.each do |ing|
    ids = CAT.resolve(ing['item'], track: false)
    fails << "#{where}: '#{ing['item']}' is not in data/grocery.yml" if ids.empty?
    ids.select { |id| (CAT[id] || {})['swap_only'] }.each { |id| fails << "#{where}: '#{ing['item']}' is swap-only (#{CAT[id]['name']}); he picks it himself, never plan it" }
    if ids.any? { |id| (CAT[id] || {})['cooked_yield'] } && !%w[dry cooked].include?(ing['basis'])
      fails << "#{where}: '#{ing['item']}' needs basis: dry or cooked (rice weighs ~3x more cooked)"
    end
    fails << "#{where}: '#{ing['item']}' (role #{ing['role']}) has no grams" if %w[protein carb fat].include?(ing['role']) && ing['grams'].nil?
  end
end
puts "EXTRAS: #{extras.size} (#{extras.map { |m| "#{m['slot']}: #{m['title']}" }.join('; ')})" unless Array(extras).empty?

# ---- veg sides: the fallback's pick-one vegetable sides -----------------------
# A meal with veg_side: true is eaten with one side; the gate counts
# veg_sides.standard for it in the day totals (the meal's own macros exclude it).
vs = wk['veg_sides']
VEG_STD = vs.is_a?(Hash) ? vs['standard'] : nil
if days.any? { |d| (d['meals'] || []).any? { |m| m['veg_side'] } } || Array(wk['extras']).any? { |m| m['veg_side'] }
  miss = MK.reject { |k| (VEG_STD || {})[k].is_a?(Numeric) }
  fails << "veg_side meals need veg_sides.standard with all five macros (missing #{miss.join(', ')})" unless miss.empty?
end
if vs
  seen_ids = {}
  Array(vs['items']).each_with_index do |v, i|
    where = "veg_sides[#{i}] #{v['title'].inspect}"
    fails << "#{where}: no id" if v['id'].to_s.empty?
    fails << "#{where}: id #{v['id']} repeated" if seen_ids[v['id']]
    seen_ids[v['id']] = true
    mac = v['macros'] || {}
    miss = MK.reject { |k| mac[k].is_a?(Numeric) }
    fails << "#{where}: macros missing #{miss.join(', ')}" unless miss.empty?
    fails << "#{where}: no steps" if Array(v['steps']).empty?
    ings = Array(v['ingredients'])
    fails << "#{where}: no ingredients" if ings.empty?
    ings.each do |ing|
      ids = CAT.resolve(ing['item'], track: false)
      fails << "#{where}: '#{ing['item']}' is not in data/grocery.yml" if ids.empty?
      fails << "#{where}: '#{ing['item']}' has no grams" if ing['grams'].nil?
    end
  end
  puts "VEG SIDES: #{Array(vs['items']).size}"
end

# ---- pass 1: collect batch declarations + their per-portion macros ----------
batch_decl = {}       # id -> {cook_date, portions, carb_servings, dish}
batch_portion = {}    # id -> per-portion macro hash (the cook meal's macros)
batch_ings = {}       # id -> one portion's ingredients (for leftovers' dairy)
days.each do |day|
  (day['meals'] || []).each do |m|
    next unless (b = m['batch'])
    fails << "batch #{b['id']} declared twice" if batch_decl.key?(b['id'])
    batch_decl[b['id']] = { cook_date: day['date'], portions: b['portions'],
                            carb_servings: b['carb_servings'],
                            dish: (m['dishes']&.first || {})['id'] }
    batch_portion[b['id']] = m['macros']
    batch_ings[b['id']] = (m['dishes'] || []).flat_map { |d| d['ingredients'] || [] }
  end
end

# a meal's own (pre-add-on) macros
own_macros = lambda do |m|
  return m['target']                   if m['kind'] == 'open_slot'
  return m['macros']                   if m['macros']
  return batch_portion[m['batch_ref']] if m['batch_ref']
  nil
end

# ---- pass 2: integrity + derived day totals + band checks -------------------
puts "WEEK #{wid}  (status: #{wk.dig('week', 'status')}#{LIVE ? '' : ' — structural gaps reported as notices'})"
band = ->(h) { h['max'] ? "#{h['min']}–#{h['max']}" : "#{h['min']}+" }
puts "target: #{targets['calories']} kcal · protein #{band.(targets['protein_g'])} · fat floor #{targets.dig('fat_g', 'floor')} · fiber #{band.(targets['fiber_g'])}"
puts

batch_eats  = Hash.new { |h, k| h[k] = [] }
batch_carbs = Hash.new { |h, k| h[k] = [] }
day_totals  = []
dairy_days  = {}   # date -> grams

# dairy grams in one meal, by catalog id (leftovers follow their batch's portion)
meal_dairy = lambda do |m|
  ings = m['batch_ref'] ? (batch_ings[m['batch_ref']] || []) :
         (m['dishes'] || []).flat_map { |d| d['ingredients'] || [] } + (m['ingredients'] || [])
  ings += (m['sides'] || []).flat_map { |d| d['ingredients'] || [] }
  ings.each_with_object(Hash.new(0)) do |ing, acc|
    CAT.resolve(ing['item'], track: false).each { |id| acc[id] += ing['grams'].to_f if (CAT[id] || {})['dairy'] }
  end
end

days.each do |day|
  date = day['date']; meals = day['meals'] || []
  slots = meals.map { |m| m['slot'] }

  (slots - SLOTS).uniq.each { |s| fails << "#{date}: unknown slot '#{s}'" }
  extra = day.keys - %w[date lifting office holiday meals]
  hard.("#{date}: unexpected day field(s) #{extra.join(', ')}; days carry date, lifting, office, holiday, meals") unless extra.empty?
  missing = SLOTS - slots
  hard.("#{date}: missing slot(s) #{missing.join(', ')}") unless missing.empty?
  slots.tally.each { |s, n| fails << "#{date}: #{n} #{s} meals (one of each a day)" if n > 1 && SLOTS.include?(s) }
  # dairy: never the same one twice in a day; no meal over meal_max
  seen = Hash.new { |h, k| h[k] = [] }
  day_dairy = 0
  meals.each do |m|
    next if m['kind'] == 'open_slot'
    md = meal_dairy.(m)
    md.each_key { |id| seen[id] << m['slot'] }
    day_dairy += md.values.sum
    if DAIRY['meal_max'] && md.values.sum > DAIRY['meal_max']
      notes << "#{date} #{m['slot']}: #{md.values.sum.round} g dairy in one meal (over #{DAIRY['meal_max']}); fix the main instead"
    end
  end
  seen.each { |id, s| hard.("#{date}: #{CAT[id]['name']} at #{s.join(' and ')}; never the same dairy twice in a day") if s.size > 1 }
  # keep dairy even across days (it moves sodium, and so water weight). Not the
  # fallback: its days are sample combinations, not a week he eats in order.
  if !FALLBACK && DAIRY['day_min'] && DAIRY['day_max'] && !(DAIRY['day_min']..DAIRY['day_max']).cover?(day_dairy)
    hard.("#{date}: #{day_dairy.round} g dairy, outside #{DAIRY['day_min']}–#{DAIRY['day_max']} g; keep dairy even across days")
  end
  dairy_days[date] = day_dairy
  meals.each { |m| hard.("#{date} #{m['slot']}: #{CARB_MSG}") if needs_carb.(m) }

  ordered = slots.select { |s| SLOTS.include?(s) }
  notes << "#{date}: slots out of order (#{ordered.join(' → ')}); write breakfast, lunch, snack, dinner" unless ordered == ordered.sort_by { |s| SLOTS.index(s) }

  meals.each do |m|
    where = "#{date} #{m['slot']}"
    fails << "#{where}: unknown kind '#{m['kind']}'" unless KINDS.include?(m['kind'])

    batch_eats[m['batch']['id']] << { 'date' => date, 'slot' => m['slot'] } if m['batch']
    batch_eats[m['batch_ref']]   << { 'date' => date, 'slot' => m['slot'] } if m['batch_ref']
    if (cf = m['carb_from'])
      fails << "#{where}: carb_from on a batch meal (its rice is already counted)" if m['batch'] || m['batch_ref']
      batch_carbs[cf] << { 'date' => date, 'slot' => m['slot'] }
    end

    (m['add_ons'] || []).each do |a|
      fails << "#{where}: add_on '#{a}' not in standing.recipes" unless RECIPES.key?(a)
    end

    if (alt = m['alt']).is_a?(Hash) && alt['source'] == 'huel'
      fails << "#{where}: alt huel topper '#{alt['topper']}' not in huel.yml" unless topper_ok.(alt['topper'])
    end
    # A generated week names the closest Huel swap on every cooked lunch and dinner
    # (the fallback keeps its standing Fairlife swap). Missing follows status; a
    # different topper is a notice, so a deliberate pick still goes through.
    is_huel = ((m['dishes'] || []).flat_map { |d| d['ingredients'] || [] } + (m['ingredients'] || [])).any? { |i| CAT.resolve(i['item'], track: false).include?('huel-black') }
    if !FALLBACK && !is_huel && %w[lunch dinner].include?(m['slot']) && %w[standard batch_cook].include?(m['kind']) && m['macros'] && !HUEL_OPTS.empty?
      best, bm = closest_huel.(m['macros'], m['slot'])
      landing = "#{bm['calories']} kcal / #{bm['protein_g']} g"
      if !(alt.is_a?(Hash) && alt['source'] == 'huel')
        hard.("#{where}: no Huel swap; add alt: { source: huel, topper: #{best} } (closest: #{landing})")
      elsif (alt['topper'] || 'none') != best
        notes << "#{where}: Huel swap '#{alt['topper'] || 'none'}' isn't the closest; '#{best}' lands at #{landing} (calories first, protein no more than 10 g under)"
      end
    end
    (m['options'] || []).each do |opt|
      fails << "#{where}: option ref '#{opt['ref']}' not in standing.eating_out.places" if opt['ref'] && !OFFICE.key?(opt['ref'])
      next unless opt['source'] == 'huel'
      fails << "#{where}: option '#{opt['id']}' huel topper '#{opt['topper']}' not in huel.yml" unless topper_ok.(opt['topper'])
    end

    if (fr = m['from'])
      hit = days.any? { |d| d['date'] == fr['date'] && (d['meals'] || []).any? { |x| x['slot'] == fr['slot'] } }
      fails << "#{where}: from #{fr.inspect} has no matching meal" unless hit
    end

    if m['batch_ref'] && batch_portion[m['batch_ref']].nil?
      fails << "#{where}: batch_ref #{m['batch_ref']} has no declared cook meal / per-portion macros"
    end

    # macros: non-batch, non-open meals and batch cooks must carry their own
    if %w[standard snack batch_cook].include?(m['kind']) && m['macros'].nil?
      fails << "#{where}: kind #{m['kind']} has no macros"
    end

    # sides: batch meals only, and they carry their own macros
    unless (m['sides'] || []).empty?
      fails << "#{where}: sides are only for batch meals; a #{m['kind']} meal lists every dish under dishes" unless %w[batch_cook batch_leftover].include?(m['kind'])
      fails << "#{where}: sides without sides_macros" if m['sides_macros'].nil?
    end

    # breakfasts come only from the standing breakfasts
    if m['slot'] == 'breakfast'
      (m['dishes'] || []).each do |d|
        fails << "#{where}: breakfast dish '#{d['id']}' is not a standing breakfast (#{BREAKFASTS.join(', ')})" unless BREAKFASTS.include?(d['id'])
      end
    end

    # An open slot counts at its target, so it needs one. Huel is offered on every
    # meal by the app, so no alt or Huel option is required anywhere.
    fails << "#{where}: open_slot has no target" if m['kind'] == 'open_slot' && m['target'].nil?

    dishes = (m['dishes'] || []) + (m['sides'] || [])
    dishes.each { |d| hard.("#{where}: dish '#{d['id']}' has no steps") if Array(d['steps']).empty? }
    ings = dishes.flat_map { |d| (d['ingredients'] || []) + ((d['cook'] || {})['cook_ingredients'] || []) } + (m['ingredients'] || [])
    # rice cooker batch sizes: a cook_ingredient whose catalog entry lists batch_g must match one (within 3%)
    dishes.flat_map { |d| (d['cook'] || {})['cook_ingredients'] || [] }.each do |ci|
      sizes = CAT.resolve(ci['item'], track: false).map { |id| (CAT[id] || {})['batch_g'] }.compact.first
      next unless sizes && ci['grams']
      unless sizes.any? { |g| (ci['grams'] - g).abs <= g * 0.03 }
        hard.("#{where}: '#{ci['item']}' batch is #{ci['grams']} g dry; the cooker does #{sizes.join(' or ')} g")
      end
    end
    ings.each do |ing|
      CAT.resolve(ing['item'], track: false).select { |id| (CAT[id] || {})['swap_only'] }.each do |id|
        fails << "#{where}: '#{ing['item']}' is swap-only (#{CAT[id]['name']}); he picks it himself, never plan it"
      end
      if CAT.resolve(ing['item'], track: false).any? { |id| (CAT[id] || {})['cooked_yield'] } && !%w[dry cooked].include?(ing['basis'])
        hard.("#{where}: '#{ing['item']}' needs basis: dry or cooked (rice weighs ~3x more cooked)")
      end
      if %w[protein carb fat].include?(ing['role']) && ing['grams'].nil?
        fails << "#{where}: '#{ing['item']}' (role #{ing['role']}) has no grams"
      end
    end
  end

  next unless missing.empty?

  acc = {}; known = Hash.new(true)
  meals.each do |m|
    add(acc, known, own_macros.(m), meal_source: true)
    add(acc, known, m['sides_macros'], meal_source: true) unless (m['sides'] || []).empty?
    (m['add_ons'] || []).each { |a| add(acc, known, (RECIPES[a] || {})['macros'], meal_source: false) }
    add(acc, known, VEG_STD, meal_source: false) if m['veg_side'] && VEG_STD
  end
  add(acc, known, SUPP, meal_source: false)

  unknown = MK.reject { |k| known[k] }
  hard.("#{date}: incomplete macros (#{unknown.join(', ')} unknown); every meal carries all five") unless unknown.empty?

  line = []
  cal = acc['calories'] && acc['calories'].round(1) # float sums print as 2318.3999999999996 otherwise
  if known['calories']
    off = ((cal - targets['calories']).to_f / targets['calories'] * 100).round(1)
    if off.abs > 10 then fails << "#{date}: calories #{cal} is #{off}% off target (>±10%)"
    elsif off.abs > 2.5 then notes << "#{date}: calories #{cal} is #{off}% off target" end
    line << "cal #{cal} (#{'%+.1f' % off}%)"
  else
    line << "cal #{cal}+? (incomplete)"
  end

  if known['protein_g']
    p = acc['protein_g']; pmin = targets.dig('protein_g', 'min'); pmax = targets.dig('protein_g', 'max')
    fails << "#{date}: protein #{p} under floor #{pmin}" if p < pmin
    notes << "#{date}: protein #{p} over #{pmax}" if pmax && p > pmax
    line << "P #{p.round(1)}"
  else
    line << "P #{(acc['protein_g'] || 0).round(1)}+?"
  end

  if known['fat_g']
    line << "F #{acc['fat_g'].round(1)}"
    fails << "#{date}: fat #{acc['fat_g']} under floor #{targets.dig('fat_g', 'floor')}" if acc['fat_g'] < targets.dig('fat_g', 'floor')
  else
    line << "F #{(acc['fat_g'] || 0).round(1)}+?"
  end

  [['carbs_g', 'C'], ['fiber_g', 'fib']].each do |k, lbl|
    line << (known[k] ? "#{lbl} #{acc[k].round(1)}" : "#{lbl} #{(acc[k] || 0).round(1)}+?")
  end
  if known['fiber_g']
    fmin = targets.dig('fiber_g', 'min'); fmax = targets.dig('fiber_g', 'max')
    notes << "#{date}: fiber #{acc['fiber_g'].round(1)} under the #{fmin} g floor" if acc['fiber_g'] < fmin
    notes << "#{date}: fiber #{acc['fiber_g'].round(1)} over #{fmax}" if fmax && acc['fiber_g'] > fmax
    flag = targets.dig('fiber_g', 'flag_above')
    notes << "#{date}: fiber #{acc['fiber_g'].round(1)} is a lot for one day (over ~#{flag} g); fine if intended" if flag && acc['fiber_g'] > flag
  end

  day_totals << { acc: acc, known: known }
  puts "#{date}  #{line.join('  ·  ')}"
end

# ---- week average (full days only) ------------------------------------------
unless day_totals.empty?
  n = day_totals.size
  avg = MK.map do |k|
    vals = day_totals.map { |t| t[:acc][k] || 0 }
    complete = day_totals.all? { |t| t[:known][k] }
    [k, (vals.sum.to_f / n).round(1), complete]
  end.to_h { |k, v, c| [k, [v, c]] }
  fmt = ->(k, lbl) { v, c = avg[k]; "#{lbl} #{v}#{c ? '' : '+?'}" }
  puts
  puts "WEEK AVG (#{n} full day#{n == 1 ? '' : 's'}): #{fmt.('calories', 'cal')}  ·  #{fmt.('protein_g', 'P')}  ·  #{fmt.('fat_g', 'F')}  ·  #{fmt.('carbs_g', 'C')}  ·  #{fmt.('fiber_g', 'fib')}"
  cal_avg, cal_ok = avg['calories']
  if cal_ok
    off = ((cal_avg - targets['calories']) / targets['calories'] * 100).round(1)
    notes << "week average #{cal_avg} kcal is #{off}% under target: the deficit is steeper than intended" if off < -2.5
  end
end

# ---- dairy (week) ---------------------------------------------------------------
unless dairy_days.empty?
  wk_dairy = dairy_days.values.sum
  cap = DAIRY['week']
  puts "DAIRY: #{wk_dairy.round} g over #{dairy_days.size} day(s)#{cap ? " (cap ~#{cap})" : ''}  ·  " +
       dairy_days.map { |d, g| "#{d.strftime('%a')} #{g.round}" }.join('  ')
  if cap && wk_dairy > cap * 1.1
    hard.("week dairy #{wk_dairy.round} g is more than 10% over the ~#{cap} g cap")
  elsif cap && wk_dairy > cap
    notes << "week dairy #{wk_dairy.round} g is over the ~#{cap} g cap"
  end
end

# ---- batches ----------------------------------------------------------------
puts
puts 'BATCHES (derived):'
batch_decl.each do |id, b|
  eats  = batch_eats[id].sort_by { |e| e['date'].to_s }
  carbs = batch_carbs[id].sort_by { |e| e['date'].to_s }
  all   = eats + carbs
  last  = all.map { |e| e['date'] }.max
  span  = last && b[:cook_date] ? (last - b[:cook_date]).to_i : nil

  hard.("batch #{id}: #{b[:portions]} portions is outside 3–4") unless (3..4).cover?(b[:portions].to_i)
  hard.("batch #{id}: feeds #{eats.size} meal(s) but declares #{b[:portions]} portions") if eats.size != b[:portions]
  if b[:carb_servings]
    used = eats.size + carbs.size
    hard.("batch #{id}: #{used} carb serving(s) used of #{b[:carb_servings]} cooked") if used != b[:carb_servings]
  end
  if span && span > 3
    fails << "batch #{id}: last eaten day #{span} after the cook (#{last}); past the 3-day window"
  elsif span == 3
    notes << "batch #{id}: last portion lands on day 3 (#{last}), zero slack; name it as the thing to eat first"
  end

  used_c = b[:carb_servings] ? "  ·  carb servings #{eats.size + carbs.size}/#{b[:carb_servings]}" : ''
  feeds  = (eats.map { |e| "#{e['date']} #{e['slot']}" } + carbs.map { |e| "#{e['date']} #{e['slot']} (spare carb)" }).join(', ')
  puts "  batch #{id} (#{b[:dish]}): cook #{b[:cook_date]}, feeds #{eats.size}/#{b[:portions]}#{used_c}, day span #{span} -> #{feeds}"
end
undeclared = (batch_eats.keys + batch_carbs.keys).uniq - batch_decl.keys
fails << "batch_ref/carb_from #{undeclared.inspect} used but never declared on a cook meal" unless undeclared.empty?

puts
unless notes.empty?
  puts "NOTICES (#{notes.size}):"; notes.each { |x| puts "  - #{x}" }; puts
end
if fails.empty?
  puts 'GATE: PASS'; exit 0
else
  puts "GATE: FAIL (#{fails.size})"; fails.each { |f| puts "  - #{f}" }; exit 1
end
