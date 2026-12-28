import { Apple, Beef, Beer, CakeSlice, Coffee, CupSoda, EggFried, Fish, Flame, Sandwich, Martini, Pizza, Salad, Star, Utensils, UtensilsCrossed, type LucideProps } from 'lucide-react';

const MAP: Record<string, React.ComponentType<LucideProps>> = {
  'egg-fried': EggFried, utensils: Utensils, salad: Salad, pizza: Pizza, hamburger: Sandwich, fish: Fish, flame: Flame,
  'utensils-crossed': UtensilsCrossed, 'cake-slice': CakeSlice, beer: Beer, martini: Martini, 'cup-soda': CupSoda, coffee: Coffee, apple: Apple, beef: Beef, star: Star,
};
export function CategoryIcon({ name, size = 16, className }: { name: string | null | undefined; size?: number; className?: string }) {
  const Cmp = (name && MAP[name]) || Utensils;
  return <Cmp size={size} className={className} aria-hidden />;
}
