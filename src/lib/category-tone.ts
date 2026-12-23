// Categories about company, food, culture and play get the sunshine tone; the rest (sport, outdoors, learning) the sea tone.
const SUNNY = new Set([
  'SOCIAL',
  'FOOD_AND_DRINK',
  'MUSIC',
  'DANCE',
  'CULTURE_AND_ART',
  'GAMES_AND_ENTERTAINMENT',
  'GAMING_AND_ESPORTS',
  'CITY_AND_SEASONAL_EVENTS',
  'PHOTOGRAPHY_AND_FILM',
  'LITERATURE',
  'HOBBIES_AND_CRAFTS',
]);

/** The tone of a category's tile: sunshine or sea (teal), so lists read warmer than a single tint. */
export function categoryTone(categoryId: string | undefined): 'sun' | 'sea' {
  return categoryId && SUNNY.has(categoryId) ? 'sun' : 'sea';
}
