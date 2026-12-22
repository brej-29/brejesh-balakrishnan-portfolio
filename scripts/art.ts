/* The dog and the water pot, drawn by hand as flat shapes. Parts with an id or class are moved by CSS. */
export const dog = `<svg viewBox="0 0 300 150" aria-hidden="true">
  <ellipse cx="150" cy="138" rx="138" ry="9" fill="#1c2a30" opacity=".28"/>
  <path class="tail" d="M250 118c22-4 36-18 33-34-1-7-11-6-11 1 1 10-9 17-26 19z" fill="#a8662f"/>
  <path d="M96 134c-9-34 14-66 62-72 58-7 104 22 104 56 0 12-8 17-22 17z" fill="#c98242"/>
  <path d="M186 62c40 2 76 24 76 56 0 12-8 17-22 17h-30c22-16 14-54-24-73z" fill="#a8662f"/>
  <path d="M176 134c-3-22 12-36 32-34 18 2 27 16 24 34z" fill="#c98242"/>
  <path d="M176 134c2-8 12-10 26-10 18 0 28 3 28 10z" fill="#e9c08e"/>
  <path d="M104 134c4-10 18-13 38-12 12 1 18 5 18 12z" fill="#e9c08e"/>
  <path d="M112 84c12 10 16 28 10 44" fill="none" stroke="#a8662f" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  <g class="head">
    <path class="ear back" d="M92 66c4-20 14-30 22-30 4 10 3 26-5 38z" fill="#8a4f22"/>
    <path d="M126 88c-2-22-22-32-42-28-16 3-25 13-31 24-7 7-22 12-29 19-5 6-3 15 5 18 16 5 38 6 56 3 24-3 42-14 41-36z" fill="#d18c4c"/>
    <path d="M24 103c-5 6-3 15 5 18 16 5 34 6 50 4-3-14-16-24-32-28-8 2-17 1-23 6z" fill="#f0cfa2"/>
    <path d="M22 104c-4 1-6 6-3 9 3 4 10 2 11-3 1-4-3-7-8-6z" fill="#2a1a14"/>
    <path d="M32 116c10 3 22 2 32-3" fill="none" stroke="#2a1a14" stroke-width="2.4" stroke-linecap="round"/>
    <path class="shut" d="M60 88c5 4 11 4 16 0" fill="none" stroke="#2a1a14" stroke-width="3" stroke-linecap="round"/>
    <g class="open"><ellipse cx="68" cy="87" rx="6" ry="6.5" fill="#2a1a14"/><circle cx="66" cy="84.6" r="2" fill="#fff"/></g>
    <path class="ear" d="M100 70c-1-24 9-40 20-42 8 14 8 36-3 52z" fill="#a8662f"/>
  </g>
</svg>`;
export const pot = `<svg viewBox="0 0 130 110" aria-hidden="true">
  <ellipse cx="65" cy="102" rx="54" ry="7" fill="#1c2a30" opacity=".28"/>
  <path d="M12 44c0 34 18 58 53 58s53-24 53-58z" fill="#b5532c"/>
  <path d="M84 100c22-8 34-29 34-56H98c2 24-2 43-14 56z" fill="#8f3d1e"/>
  <ellipse cx="65" cy="42" rx="58" ry="15" fill="#c9683c"/>
  <ellipse cx="65" cy="42" rx="48" ry="10.5" fill="#5d2412"/>
  <ellipse class="water" cx="65" cy="44" rx="46" ry="9" fill="#7ed0f2"/>
  <path class="water" d="M34 43c10-4 22-5 32-4" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M22 62c24 9 62 9 86 0" fill="none" stroke="#f8e3c4" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>
</svg>`;
