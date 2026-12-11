/** Initial taxonomy (PRD §9). Admins can rename/hide/reorder later without code changes. */
export const INITIAL_CATEGORIES = [
  'Action', 'Adventure', 'Arcade', 'Puzzle', 'Racing', 'Sports', 'Shooting', 'Strategy', 'Simulation', 'Casual', 'Hyper Casual',
  'Board Games', 'Card Games', 'Chess', 'Checkers', 'Mahjong', 'Solitaire', 'Match 3', 'Bubble Shooter', 'Word Games', 'Number Games',
  'Math Games', 'Brain Games', 'Educational', 'Kids', 'Family', 'Cooking', 'Dress Up', 'Fashion', 'Makeup', 'Drawing', 'Coloring',
  'Music', 'Rhythm', 'Platformer', 'Endless Runner', 'Fighting', 'Battle Royale', 'Survival', 'Horror', 'Zombie', 'Tower Defense',
  'RPG', 'Idle', 'Clicker', 'Tycoon', 'Management', 'Farming', 'Fishing', 'Animal', 'Pet', 'Car', 'Motorcycle', 'Truck', 'Bus',
  'Parking', 'Drift', 'Flying', 'Space', 'Football', 'Basketball', 'Tennis', 'Golf', 'Billiards', 'Bowling', 'Boxing', 'Stickman',
  'Physics', 'Escape', 'Detective', 'Mystery', 'Hidden Objects', 'Memory', 'Sandbox', 'Building', 'Crafting', 'Open World',
  'Multiplayer', 'Two Player', 'Local Multiplayer', 'Online Multiplayer', 'Co-op', '.io Games', '2D Games', '3D Games',
  'HTML5 Games', 'WebGL Games', 'Retro Games', 'Classic Games', 'Seasonal Games',
];

export function slugify(name: string): string {
  return name.toLowerCase().replace(/^\./, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
