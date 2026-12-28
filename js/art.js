// The drawings that give the app its look: the skull pick, the pins and the cut-out letters.
import { esc } from './draw.js';
const INK = '#111';
export function skullPick(cls = 'mascot') {
  return `<svg class="${cls}" viewBox="0 0 200 220" aria-hidden="true"><path d="M100 8c48 0 90 12 90 46 0 58-58 158-90 158S10 112 10 54C10 20 52 8 100 8z" fill="var(--must)" stroke="${INK}" stroke-width="9"/>
    <path d="M100 30c40 0 62 18 62 48 0 20-10 32-24 38l-2 22c-1 8-8 10-14 10H78c-6 0-13-2-14-10l-2-22c-14-6-24-18-24-38 0-30 22-48 62-48z" fill="#fff" stroke="${INK}" stroke-width="6"/>
    <ellipse cx="75" cy="82" rx="15" ry="18" fill="${INK}"/><path d="M112 68l28 28m0-28l-28 28" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M100 100l-8 15h16z" fill="${INK}"/><path d="M84 130v17M100 130v17M116 130v17" stroke="${INK}" stroke-width="5"/><circle cx="80" cy="76" r="4" fill="#fff"/></svg>`;
}
const PINS = {
  bolt: `<path d="M56 14L26 56h20l-6 30 32-44H52z" fill="#FFE14D" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
  star: `<path d="M50 16l10 23 25 2-19 17 6 25-22-13-22 13 6-25-19-17 25-2z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
  skull: `<path d="M50 18c19 0 30 10 30 26 0 10-5 16-12 19v11q0 6-6 6H38q-6 0-6-6V63c-7-3-12-9-12-19 0-16 11-26 30-26z" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="38" cy="46" r="7"/><circle cx="62" cy="46" r="7"/><path d="M50 54l-4 8h8zM44 70v10M56 70v10" stroke="${INK}" stroke-width="3"/>`,
  flame: `<path d="M52 12c4 16 24 24 24 46a26 26 0 0 1-52 0c0-14 8-20 12-30 4 6 6 8 8 14 6-8 10-16 8-30z" fill="#FF8A1F" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M50 52c3 8 12 11 12 20a12 12 0 0 1-24 0c0-9 8-12 12-20z" fill="#FFE14D"/>`,
  heart: `<path d="M50 84C24 66 16 52 16 38a17 17 0 0 1 34-6 17 17 0 0 1 34 6c0 14-8 28-34 46z" fill="#FF4F6D" stroke="${INK}" stroke-width="4"/><path d="M50 32l-8 14 14 8-9 14" fill="none" stroke="${INK}" stroke-width="4"/>`,
  crown: `<path d="M16 76l-4-42 22 16 16-30 16 30 22-16-4 42z" fill="#FFE14D" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M24 66h52" stroke="${INK}" stroke-width="4"/>`,
};
export const pin = (level, on) => `<div class="pin${on ? ' on' : ''}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="${on ? 'var(--must)' : '#DAD6CC'}" stroke="${INK}" stroke-width="4" ${on ? '' : 'stroke-dasharray="7 6"'}/>${on ? PINS[level.pin] : `<text x="50" y="66" text-anchor="middle" class="pin-n">${level.n}</text>`}</svg><small>${on ? level.pinName : `Level ${level.n}`}</small><span class="vh">${on ? 'pin earned' : 'pin not earned yet'}</span></div>`;

// Letters cut out of magazines. Every letter gets a look from its place in the word, so it never changes by itself.
export const ransom = (text) => { let i = 0; return `<span class="ransom" role="img" aria-label="${esc(text)}">${text.toUpperCase().split(/\s+/).map((w) => `<span class="rw" aria-hidden="true">${[...w].map((c) => `<i class="r${(i++ * 5 + 1) % 7}">${esc(c)}</i>`).join('')}</span>`).join(' ')}</span>`; };
