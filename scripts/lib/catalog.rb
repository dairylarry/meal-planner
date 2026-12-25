# frozen_string_literal: true
#
# Grocery catalog lookup, shared by shopping.rb and validate.rb.
# Matches an ingredient `item` to a catalog id by `name` or `aka`
# (case-insensitive), or by a brand's generic `substitute.item`. An unmatched
# "a/b" item is split and each half matched.

require "yaml"
require "date"

class Catalog
  attr_reader :items, :unmatched

  def initialize(path)
    @items = YAML.safe_load(File.read(path), permitted_classes: [Date, Symbol], aliases: true).fetch("catalog")
    @index = {}
    # A brand's generic substitute (substitute.item, e.g. "2% cottage cheese")
    # also resolves to that entry, so a week can name the generic. Indexed first,
    # so a real name or aka always wins if the two ever collide.
    @items.each do |id, c|
      sub = c.dig("substitute", "item")
      @index[sub.downcase.strip] = id if sub
    end
    @items.each do |id, c|
      ([c["name"]] + Array(c["aka"])).compact.each { |n| @index[n.downcase.strip] = id }
    end
    @unmatched = []
  end

  def [](id) = @items[id]

  # Returns the catalog ids an item resolves to ([] if none). With track: true,
  # anything that doesn't resolve is recorded in #unmatched.
  def resolve(item, track: true)
    key = item.to_s.downcase.strip
    return [@index[key]] if @index[key]

    if item.to_s.include?("/")
      parts = item.to_s.split("/").map(&:strip)
      ids = parts.map { |p| @index[p.downcase] }.compact
      parts.each { |p| @unmatched << p unless @index[p.downcase] } if track
      return ids unless ids.empty?
    end
    @unmatched << item.to_s if track
    []
  end
end
