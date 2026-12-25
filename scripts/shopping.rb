#!/usr/bin/env ruby
# frozen_string_literal: true
#
# shopping.rb — DERIVES the shopping list, the dated pickups, and the freeze /
# thaw reminders from a meal-plan week file. Never authored. Joins the week's
# ingredients against data/grocery.yml + add-on recipes in data/standing.yml.
#
#   ruby scripts/shopping.rb <week.yml>
#   ruby scripts/shopping.rb <week.yml> --from 2026-12-29   # start late: skip meals before this date
#   ruby scripts/shopping.rb <week.yml> --supermarket-only  # reroute Chinatown via supermarket_alt
#
# WHAT to buy:
#   - A batch cook buys its cook_ingredients ONCE plus per-portion fresh extras
#     x portions. --from scales both by the portions still eaten.
#   - Leftovers add nothing but their own fresh `sides`. A carb_from meal's rice
#     was bought with its batch.
#   - add_ons (soup) pull their ingredients from standing.recipes, per occurrence.
#   - on_hand pantry is never bought. A cadence:monthly staple the week USES is
#     on the main trip like any item, tagged [restock if low] [for this week]. One
#     it doesn't use is under "Restock if low", except a `main_list` staple (brown rice,
#     salmon, shrimp, frozen berries, Fairlife): that one is ALWAYS on the main
#     trip, as one pack tagged [restock if low], "not used this week". Only on hand
#     (ingredient-level on_hand), a staple is under ALREADY HAVE alone.
#   - A catalog `topper` item (anything that goes in a shake, frozen fruit included) is
#     ALWAYS listed. If the week uses it, it is an ordinary line. If not, it is
#     tagged [topper]: one pack on the main trip, skipped if one is already on
#     hand, so a shake always has its topper. Monthly toppers stay under
#     "Restock if low", tagged only when the week does not use them.
#   - Supplements (catalog category: supplement: fish oil, Metamucil) are never
#     listed; he buys them separately.
#   - open_slot meals (eaten out / options) are not shopped.
#   - An ingredient line marked `on_hand: true` (already in the freezer or
#     pantry, for this plan only) is not bought: it is listed under ALREADY HAVE
#     with its amount and meal. It still counts toward weekly caps, never gets a
#     spare topper pack, and on-hand frozen protein still gets its thaw reminder.
# WHEN to buy (from each use's date and the catalog's perishable_days):
#   - MAIN TRIP on the shop day (week start, or --from) for everything that keeps.
#   - PICKUPS: a Chinatown item, or a non-freezable supermarket item, eaten past
#     its perishable_days gets a dated pickup on the first day it's needed; that
#     pickup covers any later use within its life (Chinatown meat: day of, and
#     the next day's meal on the same trip).
#   - FREEZE & THAW: a freezable supermarket item eaten past its fridge life is
#     bought on the main trip, frozen on arrival, and moved to the fridge the
#     night before. Items sold frozen (sold_frozen) get a thaw reminder, unless
#     the catalog says thaw_reminder: false (salmon, shrimp: ~10 min in cold water).
# Shelf detail: under any item whose catalog entry has products (per-store brand),
# spec_match or a substitute, one indented line says what to look for and what
# to grab if it's out. Items without any print nothing extra.
# Units: meat sold by weight -> oz; aromatics -> grams only; other by-weight
# produce -> grams; packaged items -> pack count with the grams needed; items sold
# by the each but written in grams -> a count, via the catalog's pack.each_grams.
# Exit 1 on: an ingredient not in the catalog. For a live week also: a
# whole-pack item (pack.whole) bought in a fraction of packs, or a weekly_cap
# exceeded.

require "yaml"
require "date"
require "set"
require_relative "lib/catalog"

ROOT = File.expand_path("..", __dir__)
def load_yaml(path) = YAML.safe_load(File.read(path), permitted_classes: [Date, Symbol], aliases: true)

# ---- args ----------------------------------------------------------------
args = ARGV.dup
from_arg = (i = args.index("--from")) ? args.slice!(i, 2).last : nil
SUPERMARKET_ONLY = !args.delete("--supermarket-only").nil?
week_path = args.first or abort "usage: shopping.rb <week.yml> [--from DATE] [--supermarket-only]"

CAT      = Catalog.new(File.join(ROOT, "data/grocery.yml"))
RECIPES  = load_yaml(File.join(ROOT, "data/standing.yml")).dig("standing", "recipes") || {}
week     = load_yaml(week_path)
LIVE     = week.dig("week", "status") == "live"
START    = Date.parse(week.dig("week", "id").to_s)
FROM     = from_arg ? Date.parse(from_arg) : nil
SHOP_DAY = FROM || START

def included?(date) = FROM.nil? || date >= FROM
def fmt(date) = date.strftime("%a %-m/%-d")

# ---- uses: every ingredient, tagged with the day it's eaten ---------------
COUNT_UNITS = %w[ea egg can slice head bunch clove dozen piece pouch].freeze
USES = Hash.new { |h, k| h[k] = [] } # id -> [{ date:, grams:, count:, where: }]
HAVE = Hash.new { |h, k| h[k] = [] } # same, for ingredient lines marked on_hand: true

def add_ingredient(ing, mult, date, where)
  ids = CAT.resolve(ing["item"])
  ids.each do |id|
    next if CAT[id]["on_hand"] || CAT[id]["category"] == "supplement" # supplements are bought separately
    u = { date: date, grams: 0.0, count: 0.0, where: where }
    u[:grams] = ing["grams"].to_f * mult if ing["grams"] && ids.size == 1
    u[:count] = ing["amount"].to_f * mult if ing["amount"].is_a?(Numeric) && COUNT_UNITS.include?(ing["unit"].to_s)
    (ing["on_hand"] ? HAVE : USES)[id] << u
  end
end

# ---- pass 1: batch declarations --------------------------------------------
batches = {}
week["days"].each do |day|
  day["meals"].each do |meal|
    where = "#{fmt(day["date"])} #{meal["slot"]}"
    if meal["batch"]
      id = meal["batch"]["id"]
      dish = Array(meal["dishes"]).find { |d| d["cook"] }
      cook_ings = dish ? Array(dish.dig("cook", "cook_ingredients")) : []
      cook_ids = cook_ings.flat_map { |ci| CAT.resolve(ci["item"]) }.to_set
      extras = Array(dish && dish["ingredients"]).reject { |ing| CAT.resolve(ing["item"]).any? { |x| cook_ids.include?(x) } }
      b = (batches[id] ||= { eaters: [], cook_ids: Set.new })
      b.merge!(portions: meal["batch"]["portions"], cook_date: day["date"], cook_ings: cook_ings, extras: extras, cook_ids: cook_ids)
      b[:eaters] << [day["date"], where]
    elsif meal["batch_ref"]
      (batches[meal["batch_ref"]] ||= { eaters: [], cook_ids: Set.new })[:eaters] << [day["date"], where]
    end
  end
end

# ---- pass 2a: batches --------------------------------------------------------
batches.each do |id, b|
  portions = b[:portions] or next # no cook meal in this (partial) file
  eaters = b[:eaters].sort_by(&:first)
  if FROM
    eaters = eaters.select { |d, _| included?(d) }
    next if eaters.empty?
    cook_frac = eaters.size.to_f / portions
  else
    # Full week buys the WHOLE batch; a partial file may show fewer eaters than portions.
    eaters += [[b[:cook_date], "batch #{id} spare portion"]] * [portions - eaters.size, 0].max
    cook_frac = 1.0
  end
  cook_day = included?(b[:cook_date]) ? b[:cook_date] : eaters.first.first
  b[:cook_ings].each { |ing| add_ingredient(ing, cook_frac, cook_day, "batch #{id} cook #{fmt(cook_day)}") }
  eaters.first(portions).each { |d, w| b[:extras].each { |ing| add_ingredient(ing, 1, d, w) } }
end

# ---- pass 2b: non-batch meals + all add_ons --------------------------------
week["days"].each do |day|
  next unless included?(day["date"])
  day["meals"].each do |meal|
    where = "#{fmt(day["date"])} #{meal["slot"]}"
    Array(meal["add_ons"]).each do |aid|
      Array(RECIPES.dig(aid, "ingredients")).each { |ing| add_ingredient(ing, 1, day["date"], "#{where} (#{aid})") }
    end
    case meal["kind"]
    when "standard"
      # carb_from: the batch already bought this meal's rice — skip that carb.
      spare = (meal["carb_from"] && batches.dig(meal["carb_from"], :cook_ids)) || Set.new
      Array(meal["dishes"]).each do |d|
        Array(d["ingredients"]).each do |ing|
          next if ing["role"] == "carb" && CAT.resolve(ing["item"], track: false).any? { |x| spare.include?(x) }
          add_ingredient(ing, 1, day["date"], where)
        end
      end
    when "batch_cook", "batch_leftover"
      # the batch itself is bought in pass 2a; a fresh side is bought for this day
      Array(meal["sides"]).each { |d| Array(d["ingredients"]).each { |ing| add_ingredient(ing, 1, day["date"], "#{where} (side)") } }
    when "snack"
      Array(meal["ingredients"]).each { |ing| add_ingredient(ing, 1, day["date"], where) }
      # batch_cook / batch_leftover: bought via the batch; open_slot: eaten out
    end
  end
end

# ---- when: main trip, pickups, freeze & thaw --------------------------------
main    = Hash.new { |h, k| h[k] = [] } # id -> uses bought on the main trip
pickups = Hash.new { |h, k| h[k] = [] } # date -> [{ id:, uses: }]
thaw    = []                            # [{ id:, use:, freeze: }]

USES.each do |id, uses|
  c = CAT[id]
  uses = uses.sort_by { |u| u[:date] }
  life = c["perishable_days"]
  if c["sold_frozen"]
    main[id].concat(uses)
    uses.each { |u| thaw << { id: id, use: u, freeze: false } } unless c["thaw_reminder"] == false
    next
  end
  late, fresh = uses.partition { |u| life && (u[:date] - SHOP_DAY).to_i > life }
  main[id].concat(fresh)
  next if late.empty?
  if c["freezable"] && c["store"] != "chinatown"
    main[id].concat(late)
    late.each { |u| thaw << { id: id, use: u, freeze: true } } unless c["thaw_reminder"] == false
  else
    until late.empty?
      day = late.first[:date]
      group, late = late.partition { |u| (u[:date] - day).to_i <= life }
      pickups[day] << { id: id, uses: group }
    end
  end
end

# On-hand protein is in the freezer: it gets the usual night-before thaw reminder
# (not the freeze-on-arrival one). Pantry items and thaw_reminder: false get none.
HAVE.each do |id, uses|
  c = CAT[id]
  next unless c["category"] == "protein" && (c["freezable"] || c["sold_frozen"]) && c["thaw_reminder"] != false
  uses.each { |u| thaw << { id: id, use: u, freeze: false } }
end

# ---- render helpers -----------------------------------------------------------
OZ = 28.3495
def rec_of(uses) = { grams: uses.sum { |u| u[:grams] }, count: uses.sum { |u| u[:count] } }

def render_qty(id, rec)
  c = CAT[id]; pack = c["pack"] || {}
  g, n = rec[:grams], rec[:count]
  if c["category"] == "aromatic"          # unitless: grab a knob/bunch/head, g says how much
    g > 0 ? "#{g.round} g" : "as needed"
  elsif pack["by"] == "weight" && g > 0   # meat in oz (pack sizes vary); other by-weight in g
    c["category"] == "protein" ? "#{(g / OZ).round} oz  (#{g.round} g)" : "#{g.round} g"
  elsif pack["grams"] && g > 0 then "#{(g / pack['grams']).ceil} × #{pack['unit']}  (#{g.round} g needed)"
  elsif pack["count"] && n > 0 then "#{(n / pack['count'].to_f).ceil} × #{pack['unit']}  (#{n.ceil} needed)"
  elsif pack["unit"] == "ea" && n > 0 then n.ceil.to_s
  elsif pack["unit"] == "ea" && g > 0 && pack["each_grams"] then "#{(g / pack['each_grams']).ceil}  (#{g.round} g needed)"
  elsif %w[head bunch].include?(pack["unit"]) then "1 × #{pack['unit']}"
  elsif g > 0 then "#{g.round} g"
  elsif n > 0 then "#{n.to_i} × #{pack['unit'] || 'ea'}"
  else "as needed"
  end
end

def weight(g) = "#{(g / OZ).round} oz (#{g.round} g)"

# store after --supermarket-only, plus a note when rerouted
# One line of shelf detail from the catalog: per-store brand, the spec to match,
# and the substitute if the brand is out. nil when the entry has none of these.
STORE_NAMES = { "wegmans" => "Wegmans", "whole_foods" => "Whole Foods", "any" => nil }.freeze
def detail_line(id)
  c = CAT[id]; parts = []
  if (pr = c["products"]).is_a?(Hash)
    parts << pr.map { |k, v| (lbl = STORE_NAMES.fetch(k) { k.tr("_", " ").capitalize }) ? "#{lbl}: #{v}" : v }.join(" · ")
  end
  parts << c["spec_match"] if c["spec_match"]
  parts << "if out: #{c.dig('substitute', 'item')}" if c.dig("substitute", "item")
  parts.empty? ? nil : parts.join(" · ")
end

def placement(id)
  c = CAT[id]
  return [c["store"], nil] unless SUPERMARKET_ONLY && c["store"] == "chinatown"
  (alt = c["supermarket_alt"]) ? ["supermarket", "swap → #{alt['item']}"] : ["chinatown", "⚠ Chinatown only — no supermarket swap"]
end

CAT_ORDER   = %w[protein carb veg fruit aromatic fat other pantry supplement].freeze
STORE_ORDER = %w[supermarket chinatown japanese online].freeze
STORE_LABEL = { "supermarket" => "SUPERMARKET (Wegmans / Whole Foods)", "chinatown" => "CHINATOWN (closes ~7pm)",
                "japanese" => "JAPANESE MARKET", "online" => "ONLINE (by the case)" }.freeze

# ---- rule checks (whole packs, weekly caps) ---------------------------------
issues = []
advice = [] # printed, never fails: e.g. produce bought whole but planned in part
USES.each do |id, uses|
  c = CAT[id]; pack = c["pack"] || {}
  if !FROM && pack["whole"] && pack["grams"]
    g = uses.sum { |u| u[:grams] }
    n = g / pack["grams"]
    if g.positive? && (n - n.round).abs > 0.05
      issues << "#{c['name']}: #{g.round} g is #{n.round(2)} × #{pack['unit']}. Size it to whole packs (#{pack['grams']} or #{pack['grams'] * 2} g), and adjust the portion and snack to absorb it."
    end
  end
  if !FROM && pack["whole"] && pack["each_grams"]
    g = uses.sum { |u| u[:grams] }
    n = g / pack["each_grams"]
    if g.positive? && (n.round.zero? || (n - n.round).abs > 0.25)
      advice << "#{c['name']}: #{g.round} g is about #{n.round(2)} of one (~#{pack['each_grams']} g each). Plan whole ones: one per serving, or one split across two meals."
    end
  end
  cap = c["weekly_cap"]
  count = uses.sum { |u| u[:count] } + HAVE.fetch(id, []).sum { |u| u[:count] }
  issues << "#{c['name']}: #{count.to_i} this week, over the weekly cap of #{cap}" if cap && count > cap
end

# ---- output -------------------------------------------------------------------
puts "=" * 72
puts "SHOPPING LIST — derived from #{File.basename(week_path)}"
puts "  --from #{FROM}  (meals before this date skipped)" if FROM
puts "  --supermarket-only  (Chinatown rerouted to supermarket)" if SUPERMARKET_ONLY
puts "=" * 72

buy = Hash.new { |h, k| h[k] = [] }
main.each do |id, uses|
  next if uses.empty?
  store, note = placement(id)
  buy[store] << { cat: CAT[id]["category"], name: CAT[id]["name"], qty: render_qty(id, rec_of(uses)), note: note, detail: detail_line(id), restock: CAT[id]["cadence"] == "monthly", this_week: CAT[id]["cadence"] == "monthly" }
end
# main_list staples the week doesn't use: one pack on the main trip anyway.
CAT.items.each do |id, c|
  next unless c["main_list"] && !c["on_hand"]
  next if main[id].any? || HAVE.key?(id) || pickups.values.flatten.any? { |p| p[:id] == id }
  store, note = placement(id)
  unit = c.dig("pack", "unit")
  buy[store] << { cat: c["category"], name: c["name"], qty: unit ? "1 × #{unit}" : "1", note: ["not used this week", note].compact.join("; "), detail: detail_line(id), restock: true }
end
# Toppers the week doesn't buy: one pack each, so a shake always has its topper.
CAT.items.each do |id, c|
  next unless c["topper"] && !c["on_hand"] && c["cadence"] != "monthly"
  next if main[id].any? || HAVE.key?(id) || pickups.values.flatten.any? { |p| p[:id] == id }
  store, note = placement(id)
  unit = c.dig("pack", "unit")
  buy[store] << { cat: c["category"], name: c["name"], qty: unit ? "1 × #{unit}" : "1", note: ["not in the plan; skip if you have one", note].compact.join("; "), detail: detail_line(id), topper: c["topper"] }
end

puts
puts "MAIN TRIP — #{fmt(SHOP_DAY)} (everything that keeps)"
STORE_ORDER.each do |store|
  items = buy[store]
  next if items.empty?
  puts
  puts STORE_LABEL[store]
  last_cat = nil
  items.sort_by { |i| [CAT_ORDER.index(i[:cat]) || 99, i[:name]] }.each do |i|
    (puts "  #{i[:cat].upcase}"; last_cat = i[:cat]) if i[:cat] != last_cat
    line = "    [ ] #{i[:name].ljust(34)} #{i[:qty]}"
    line += "   [restock if low]" if i[:restock]
    line += "   [for this week]" if i[:this_week]
    line += "   [topper]" if i[:topper] && !i[:restock]
    line += "   — #{i[:note]}" if i[:note]
    puts line
    puts "          #{i[:detail]}" if i[:detail]
  end
end

unless pickups.empty?
  puts
  puts "PICKUPS — bought close to when they're eaten (catalog perishable_days)"
  pickups.keys.sort.each do |day|
    pickups[day].group_by { |p| placement(p[:id]).first }.sort_by { |s, _| STORE_ORDER.index(s) || 99 }.each do |store, group|
      puts "  #{fmt(day)} · #{store.upcase}"
      group.each do |p|
        c = CAT[p[:id]]
        line = "    [ ] #{c['name'].ljust(34)} #{render_qty(p[:id], rec_of(p[:uses]))}   — for #{p[:uses].map { |u| u[:where] }.uniq.join(', ')}"
        line += "; or swap to a longer-keeping green (napa, Taiwan cabbage) and buy it on the main trip" if c["category"] == "veg" && c["store"] == "chinatown"
        puts line
        puts "          #{detail_line(p[:id])}" if detail_line(p[:id])
      end
    end
  end
end

unless thaw.empty?
  puts
  puts "FREEZE & THAW"
  thaw.sort_by { |t| t[:use][:date] }.each do |t|
    c = CAT[t[:id]]; u = t[:use]
    offset = (u[:date] - SHOP_DAY).to_i
    if offset.zero?
      puts "    [ ] #{fmt(u[:date])}: quick-thaw #{c['name']} #{weight(u[:grams])} sealed in cold water, about 10 min — for #{u[:where]}"
    else
      freeze = t[:freeze] ? " (set this #{weight(u[:grams])} aside and freeze it on arrival #{fmt(SHOP_DAY)})" : ""
      puts "    [ ] #{fmt(u[:date] - 1)} night: move #{c['name']} #{weight(u[:grams])} freezer → fridge#{freeze} — for #{u[:where]}"
    end
  end
end

unless HAVE.empty?
  puts
  puts "ALREADY HAVE — check the freezer or pantry (marked on hand in the plan; not bought)"
  HAVE.sort_by { |id, _| CAT[id]["name"] }.each do |id, uses|
    puts "    [ ] #{CAT[id]['name'].ljust(34)} #{render_qty(id, rec_of(uses))}   — for #{uses.sort_by { |u| u[:date] }.map { |u| u[:where] }.uniq.join(', ')}"
  end
end

restock = CAT.items.select { |id, c| c["cadence"] == "monthly" && !c["on_hand"] && c["category"] != "supplement" && !c["main_list"] && !USES.key?(id) && !HAVE.key?(id) }
unless restock.empty?
  puts
  puts "Restock if low (bulk & monthly)"
  restock.sort_by { |_, c| [STORE_ORDER.index(c["store"]) || 99, c["name"]] }.each do |id, c|
    line = "    [ ] #{c['name'].ljust(34)} #{c['store']}"
    line += "   [topper]" if c["topper"]
    puts line
  end
end

# Completeness against the master list: catalog items this week doesn't buy.
unused = CAT.items.reject { |id, c| c["on_hand"] || c["category"] == "supplement" || c["cadence"] == "monthly" || c["topper"] || USES.key?(id) || HAVE.key?(id) }.map { |_, c| c["name"] }.sort
unless unused.empty?
  puts
  puts "NOT USED THIS WEEK (#{unused.size}): #{unused.join(', ')}"
end

fail = false
unless advice.empty?
  puts
  puts "NOTES (not a failure):"
  advice.each { |x| puts "    - #{x}" }
end
unless issues.empty?
  puts
  puts "⚠ RULE CHECKS#{LIVE ? '' : ' (beta week: reported, not failed)'}:"
  issues.each { |x| puts "    - #{x}" }
  fail ||= LIVE
end
unless CAT.unmatched.empty?
  puts
  puts "⚠ UNMATCHED ITEMS (not in data/grocery.yml — add them to the catalog):"
  CAT.unmatched.uniq.sort.each { |u| puts "    - #{u}" }
  fail = true
end
puts
exit(fail ? 1 : 0)
