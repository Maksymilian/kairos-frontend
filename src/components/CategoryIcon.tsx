import {
  BookOpen,
  Briefcase,
  Camera,
  Car,
  Compass,
  Cpu,
  Dice5,
  Dumbbell,
  Flower2,
  Footprints,
  Gamepad2,
  GraduationCap,
  HandHeart,
  Languages,
  Music,
  Palette,
  PartyPopper,
  PawPrint,
  Scissors,
  Sparkles,
  Sunrise,
  Trees,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';

// One Lucide icon per category of the Activity Catalog.
const CATEGORY_ICONS: Readonly<Record<string, LucideIcon>> = {
  SPORT: Dumbbell,
  CULTURE_AND_ART: Palette,
  MUSIC: Music,
  GAMES_AND_ENTERTAINMENT: Dice5,
  GAMING_AND_ESPORTS: Gamepad2,
  SOCIAL: Users,
  FOOD_AND_DRINK: UtensilsCrossed,
  OUTDOOR_AND_RECREATION: Trees,
  TECHNOLOGY_AND_IT: Cpu,
  BUSINESS_AND_NETWORKING: Briefcase,
  EDUCATION_AND_SCIENCE: GraduationCap,
  LANGUAGES: Languages,
  DANCE: Footprints,
  HOBBIES_AND_CRAFTS: Scissors,
  PHOTOGRAPHY_AND_FILM: Camera,
  HEALTH_AND_RELAXATION: Flower2,
  TRAVEL_AND_SIGHTSEEING: Compass,
  PETS_AND_ANIMALS: PawPrint,
  VOLUNTEERING_AND_ECOLOGY: HandHeart,
  LITERATURE: BookOpen,
  MOTORING: Car,
  CITY_AND_SEASONAL_EVENTS: PartyPopper,
  RELIGION_AND_SPIRITUALITY: Sunrise,
};

/** The icon of a category (decorative: the category's name is always shown or given as a label next to it). */
export function CategoryIcon({ categoryId, size = 18 }: { categoryId: string | undefined; size?: number }) {
  const Icon = (categoryId && CATEGORY_ICONS[categoryId]) || Sparkles;
  return <Icon size={size} strokeWidth={2} aria-hidden="true" focusable="false" />;
}
