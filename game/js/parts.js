// parts.js – the parts of the game that are not needed for the home screen, by dynamic import. (art/build replaces this file.)
export const loadPart = name => LOAD[name]();
export const ahead = () => {};            // built version: fetch a part without running it
const LOAD = {
  level: () => Promise.all([import('./ui-level.js'), import('./run.js')]).then(([screens, run]) => ({ screens, run })),
  town: () => import('./ui-town.js').then(screens => ({ screens })),
  more: () => import('./ui-more.js').then(screens => ({ screens })),
};
