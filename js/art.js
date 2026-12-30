// The logo and the level marks.
// Four strips for four layers of sound.
export const logo = (cls = 'logo') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><g fill="currentColor"><rect x="4" y="8" width="62" height="17"/><rect x="28" y="53.500" width="40" height="17"/><rect x="74" y="53.500" width="22" height="17"/><rect x="4" y="76" width="80" height="17"/></g><rect x="38" y="30.500" width="58" height="17" fill="var(--must)"/></svg>`;
export const levelMark = (level, done, now) => `<li class="lm${done ? ' on' : ''}${now ? ' now' : ''}"><b aria-hidden="true">${level.n}</b><small>${level.title}</small><span class="vh">${done ? 'complete' : 'not complete yet'}</span></li>`;
