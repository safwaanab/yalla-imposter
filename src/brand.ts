// Everything needed to rename or recolour the app lives here.
// index.html, the install manifest and the page title are filled from this file at build time.
export const brand = {
  name: 'Yalla Imposter!',
  shortName: 'Yalla Imposter',
  logo: ['Yalla', 'Imposter!'] as [string, string],
  description: 'A free Islamic word game of clues and clever guesses for one phone and 3 to 20 players. Works offline.',
  /** The line under the home buttons. Leave empty to hide it. */
  credit: 'Made for MYN Winter Scheme 2026',
  /** The sister game. Leave empty to hide the link. */
  sister: { name: 'Yalla Guess!', url: 'https://safwaanab.github.io/yalla-guess/' },
  /** Who runs the app and how to reach them. The Contact page appears once both are filled in. */
  owner: '',
  contactEmail: '',
  background: '#1E1450',
};
