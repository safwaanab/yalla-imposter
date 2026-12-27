// Original artwork, drawn for this app. SVG markup only; see ui/bits.tsx for the components that show it.
export const ICONS: Record<string, string> = {
  back: 'M15 5l-7 7 7 7', pause: 'M9 6v12M15 6v12', play: 'M8 5l11 7-11 7z', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', check: 'M5 13l5 5L19 7',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5',
  book: 'M12 6c-3-2-6-2-8-1v13c2-1 5-1 8 1 3-2 6-2 8-1V5c-2-1-5-1-8 1v13', edit: 'M4 20l1-5L16 4l4 4L9 19z', close: 'M6 6l12 12M18 6L6 18',
  bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', install: 'M12 4v11M8 11l4 4 4-4M5 20h14', upload: 'M12 16V5M8 9l4-4 4 4M5 20h14', q: 'M8 9a4 4 0 1 1 5 4c-1 .4-1 1-1 2M12 19h.01',
  next: 'M9 5l7 7-7 7', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5',
  people: 'M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M3 20c0-4 2.500-6 6-6s6 2 6 6M16 5.500a3 3 0 0 1 0 6M18 14.500c2 .8 3 2.500 3 5', dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M9 9h.01M15 15h.01M15 9h.01M9 15h.01',
  undo: 'M9 5L4 10l5 5M4 10h10a5.500 5.500 0 0 1 0 11h-4', skip: 'M5 6l7 6-7 6M13 6l7 6-7 6', out: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2',
};
const N = '#1E1450', C = '#FFF9EF', G = '#FFD447', E = '#16C79A', R = '#FF6B6B', S = '#53B8FF';
const star = (x: number, y: number, r: number, fill: string) => `<polygon fill="${fill}" points="${Array.from({ length: 16 }, (_, i) => { const k = i % 2 ? r * 0.765 : r, a = (Math.PI * i) / 8; return `${(x + k * Math.sin(a)).toFixed(1)},${(y - k * Math.cos(a)).toFixed(1)}`; }).join(' ')}"/>`;
/** Category pictures, drawn on an 80 by 60 box. */
export const CAT_ART: Record<string, string> = {
  family: `<path d="M40 56V26M40 42L24 32M40 38L56 28" stroke="${N}" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="17" r="12" fill="${E}"/><circle cx="20" cy="29" r="10" fill="${G}"/><circle cx="60" cy="25" r="10" fill="${C}"/><path d="M40 23c-8-5-5-11-2.500-11 1.500 0 2.500 1.500 2.500 2.500 0-1 1-2.500 2.500-2.500C45 12 48 18 40 23Z" fill="${N}"/><rect x="26" y="53" width="28" height="7" rx="3" fill="${N}"/>`,
  ramadan: `<path d="M45 8A24 24 0 1 0 60 45 20 20 0 1 1 45 8Z" fill="${N}"/>${star(56, 23, 9, R)}`,
  salah: `<path d="M22 60V28Q22 14 40 4Q58 14 58 28V60Z" fill="${C}"/><path d="M28 60V30Q28 19 40 12Q52 19 52 30V60Z" fill="${N}"/>${star(40, 33, 8, G)}`,
  prophets: `<path d="M14 30H66Q64 48 54 48H26Q16 48 14 30Z" fill="#8A4B2A"/><path d="M28 30V20H52V30Z" fill="${C}"/><path d="M24 21 40 9 56 21Z" fill="${R}"/><path d="M0 47q6.700-6 13.300 0t13.300 0 13.300 0 13.300 0 13.300 0 13.300 0V60H0Z" fill="${N}"/>`,
  places: `<path d="M20 58V38Q20 20 40 12Q60 20 60 38V58Z" fill="${C}"/><path d="M40 5v8" stroke="${N}" stroke-width="3" stroke-linecap="round"/><path d="M33 58V46Q33 39 40 35Q47 39 47 46V58Z" fill="${N}"/><rect x="66" y="20" width="7" height="38" fill="${C}"/><path d="M64 21h11L69.500 9Z" fill="${N}"/><rect x="7" y="20" width="7" height="38" fill="${C}"/><path d="M5 21h11L10.500 9Z" fill="${N}"/>`,
  hajj: `<path d="M22 14 58 10V54L22 50Z" fill="${N}"/><path d="M22 24 58 21V28L22 31Z" fill="${G}"/><path d="M42 38h8v15l-8-.8Z" fill="${G}"/><path d="M6 58Q40 44 74 58Z" fill="${E}"/>`,
  quran: `<path d="M40 18Q28 9 12 13V41Q28 37 40 46Q52 37 68 41V13Q52 9 40 18Z" fill="${C}"/><path d="M40 18V46M19 21q8-1 14 3M19 29q8-1 14 3M61 21q-8-1-14 3M61 29q-8-1-14 3" stroke="${N}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M24 58 40 47 56 58" stroke="${N}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  manners: `<path d="M12 10H56A8 8 0 0 1 64 18V34A8 8 0 0 1 56 42H34L22 54V42H20A8 8 0 0 1 12 34Z" fill="${N}"/><path d="M38 37C22 27 28 16 33 16 36 16 38 19 38 21 38 19 40 16 43 16 48 16 54 27 38 37Z" fill="${R}"/>`,
  daily: `<path d="M22 14 14 21M58 14l8 7" stroke="${N}" stroke-width="7" stroke-linecap="round"/><circle cx="40" cy="34" r="22" fill="${N}"/><circle cx="40" cy="34" r="15" fill="${C}"/><path d="M40 25v9l6 5" stroke="${N}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  seerah: `<path d="M0 60 26 16 40 38 52 22 80 60Z" fill="${N}"/><path d="M20 60V52Q20 45 28 41Q36 45 36 52V60Z" fill="${G}"/><circle cx="62" cy="13" r="7" fill="${C}"/>`,
  objects: `<path d="M40 2v7" stroke="${N}" stroke-width="3"/><path d="M29 20Q40 0 51 20Z" fill="${N}"/><path d="M26 20H54L58 40 50 51H30L22 40Z" fill="${G}"/><path d="M34 46V31Q34 25 40 22Q46 25 46 31V46Z" fill="${C}"/><path d="M40 30Q46 38 40 43Q34 38 40 30Z" fill="${R}"/><rect x="27" y="51" width="26" height="7" rx="3" fill="${N}"/>`,
  stories: `<path d="M8 34Q8 18 30 18Q52 18 58 34Q62 38 66 30L60 20Q68 20 70 25Q73 20 79 22L72 34Q68 52 44 52H26Q8 52 8 34Z" fill="${N}"/><path d="M12 42Q28 50 46 42Q42 52 30 52Q16 52 12 42Z" fill="${S}"/><circle cx="21" cy="32" r="3.500" fill="${C}"/><path d="M30 14V8M30 8Q24 2 20 7M30 8Q36 2 40 7" stroke="${N}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  custom: `${star(34, 30, 20, G)}<path d="M40 50 42 40 62 12 72 19 52 47Z" fill="${N}"/><path d="M40 50 42 40 52 47Z" fill="${R}"/>`,
};
/** The arch-topped card shape everything is built from. */
export const ARCH = 'M8 128V56Q8 30 50 8Q92 30 92 56V128Q92 134 86 134H14Q8 134 8 128Z';
/** A flatter version for phones on their side. */
export const ARCH_WIDE = 'M8 128V40Q8 26 50 8Q92 26 92 40V128Q92 134 86 134H14Q8 134 8 128Z';
/** Mascot: a card character looking through a magnifying glass. */
export const MARK = "<g transform=\"translate(2 0)\"><path d=\"M8 128V56Q8 30 50 8Q92 30 92 56V128Q92 134 86 134H14Q8 134 8 128Z\" transform=\"translate(0 5)\" fill=\"#0B8A6A\"/><path d=\"M8 128V56Q8 30 50 8Q92 30 92 56V128Q92 134 86 134H14Q8 134 8 128Z\" fill=\"#16C79A\"/><path d=\"M18 124V60Q18 38 50 21Q82 38 82 60V124Z\" fill=\"none\" stroke=\"#0B8A6A\" stroke-width=\"3\"/><ellipse cx=\"33\" cy=\"70\" rx=\"9\" ry=\"11\" fill=\"#FFF9EF\"/><circle cx=\"36\" cy=\"71\" r=\"5.5\" fill=\"#1E1450\"/><path d=\"M86 92 105 115\" stroke=\"#C79A12\" stroke-width=\"13\" stroke-linecap=\"round\"/><circle cx=\"72\" cy=\"72\" r=\"24\" fill=\"#FFF9EF\" stroke=\"#FFD447\" stroke-width=\"8\"/><circle cx=\"76\" cy=\"73\" r=\"12\" fill=\"#1E1450\"/><circle cx=\"80\" cy=\"68\" r=\"4\" fill=\"#FFF9EF\"/><path d=\"M38 108Q48 114 58 108\" stroke=\"#1E1450\" stroke-width=\"5\" stroke-linecap=\"round\" fill=\"none\"/></g>";
