import { CategoryId, EntityDef } from '../types/world';
import { AQUATIC, BIRDS, MAMMALS } from './catalogPart1';
import { INSECTS_REPTILES, MYTHICAL, PLANTS } from './catalogPart2';
import { BUILDINGS, OBJECTS, SKY_NATURE, TRANSPORT } from './catalogPart3';

export const CATALOG: EntityDef[] = [
  ...MAMMALS,
  ...BIRDS,
  ...AQUATIC,
  ...INSECTS_REPTILES,
  ...MYTHICAL,
  ...PLANTS,
  ...SKY_NATURE,
  ...BUILDINGS,
  ...TRANSPORT,
  ...OBJECTS,
];

export const CATALOG_BY_ID: Map<number, EntityDef> = new Map(
  CATALOG.map((item) => [item.id, item])
);

export const CATEGORY_META: { id: CategoryId; label: string; range: string }[] = [
  { id: 'mammals', label: 'Sutemizuvchilar', range: '1–50' },
  { id: 'birds', label: 'Qushlar', range: '51–100' },
  { id: 'aquatic', label: 'Suv jonzotlari', range: '101–150' },
  { id: 'insects_reptiles', label: 'Hasharot va sudraluvchilar', range: '151–200' },
  { id: 'mythical', label: 'Afsonaviy jonzotlar', range: '201–250' },
  { id: 'plants', label: 'O‘simliklar', range: '251–300' },
  { id: 'sky_nature', label: 'Osmon va tabiat', range: '301–350' },
  { id: 'buildings', label: 'Binolar va inshootlar', range: '351–400' },
  { id: 'transport', label: 'Transport', range: '401–450' },
  { id: 'objects', label: 'Buyumlar', range: '451–500' },
];
