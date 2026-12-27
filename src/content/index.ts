import type { Library } from '../engine/words';
import type { Pair, Word } from '../engine/types';
import daily from './words/daily.json';
import family from './words/family.json';
import hajj from './words/hajj.json';
import manners from './words/manners.json';
import objects from './words/objects.json';
import places from './words/places.json';
import prophets from './words/prophets.json';
import quran from './words/quran.json';
import ramadan from './words/ramadan.json';
import salah from './words/salah.json';
import seerah from './words/seerah.json';
import stories from './words/stories.json';
import pairs from './pairs.json';

const files = { prophets, places, salah, ramadan, hajj, quran, objects, seerah, manners, family, daily, stories };
/** Category order, and the colour of each tile. The key is also the name of its picture in ui/art.ts. */
const LOOK: [keyof typeof files, string][] = [['family', '#FF6B6B'], ['ramadan', '#FFD447'], ['salah', '#16C79A'], ['prophets', '#53B8FF'], ['places', '#FF9F45'], ['hajj', '#FFF9EF'], ['quran', '#3FD9D0'], ['manners', '#FF9BC2'], ['daily', '#B79BFF'], ['seerah', '#FF9F45'], ['objects', '#53B8FF'], ['stories', '#16C79A']];
export const CATEGORIES = LOOK.map(([key, colour]) => ({ key: key as string, name: files[key][0].category, colour }));
export const LIBRARY: Library = { words: LOOK.flatMap(([k]) => files[k] as Word[]), pairs: pairs as Pair[] };
