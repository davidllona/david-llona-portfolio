const icon = (paths, size = 16) => `<svg class="icon" viewBox="0 0 16 16" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
 folder: icon('<path d="M1.8 4.2c0-.7.5-1.2 1.2-1.2h3l1.6 1.8H13c.7 0 1.2.5 1.2 1.2v5.8c0 .7-.5 1.2-1.2 1.2H3c-.7 0-1.2-.5-1.2-1.2z" fill="currentColor" fill-opacity=".22"/>', 18),
 file: icon('<path d="M4 1.8h5l3.2 3.2v8c0 .7-.5 1.2-1.2 1.2H4c-.7 0-1.2-.5-1.2-1.2V3c0-.7.5-1.2 1.2-1.2z"/><path d="M8.8 2v3.2H12M5.4 8.4h4.4M5.4 11h3"/>', 18),
 branch: icon('<circle cx="4.5" cy="3.4" r="1.6"/><circle cx="4.5" cy="12.6" r="1.6"/><circle cx="11.5" cy="5.4" r="1.6"/><path d="M4.5 5v6M11.5 7c0 2.6-3.6 2-6.4 4"/>'),
 code: icon('<path d="M5.6 4.4 2 8l3.6 3.6M10.4 4.4 14 8l-3.6 3.6"/>'),
 apps: icon('<path d="M8.6 1.9h4.3c.7 0 1.2.5 1.2 1.2v4.3L7.8 13.7c-.5.5-1.2.5-1.7 0L2.3 9.9c-.5-.5-.5-1.2 0-1.7z"/><circle cx="11" cy="5" r=".6"/>'),
 history: icon('<circle cx="8" cy="8" r="2.4"/><path d="M8 1.6v4M8 10.4v4"/>'),
 book: icon('<path d="M2 3h3.6C7 3 8 3.9 8 5.1V13c0-.8-.9-1.4-2-1.4H2zM14 3h-3.6C9 3 8 3.9 8 5.1V13c0-.8.9-1.4 2-1.4h4z"/>'),
 link: icon('<path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.4-2.4a2.6 2.6 0 0 0-3.7-3.7l-1 1M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.1 9.2a2.6 2.6 0 0 0 3.7 3.7l1-1"/>'),
 mail: icon('<rect x="1.8" y="3.4" width="12.4" height="9.2" rx="1.2"/><path d="m2.2 4.4 5.8 4.4 5.8-4.4"/>'),
 phone: icon('<rect x="4.4" y="1.6" width="7.2" height="12.8" rx="1.4"/><path d="M7.2 12.2h1.6"/>'),
 person: icon('<circle cx="8" cy="5.2" r="2.6"/><path d="M2.8 13.8c.5-2.8 2.5-4.2 5.2-4.2s4.7 1.4 5.2 4.2"/>'),
};

export const PLANET = `<svg class="logo" viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
 <g transform="rotate(-24 20 20)" fill="none" stroke-linecap="round">
  <path d="M2.5 20a17.5 5.6 0 0 1 35 0" stroke="#ffa77a" stroke-width="2.2"/>
  <circle cx="20" cy="20" r="11" fill="#f2743c"/>
  <path d="M10.6 15.5c5 1.700 13.5 1.700 18.8 0" stroke="#c9531f" stroke-width="1.8"/>
  <path d="M2.5 20a17.5 5.6 0 0 0 35 0" stroke="#070a1c" stroke-width="5.5" stroke-linecap="butt"/>
  <path d="M2.5 20a17.5 5.6 0 0 0 35 0" stroke="#ffa77a" stroke-width="2.2"/>
 </g>
</svg>`;

export const DOG = `<svg class="dog" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
 <circle cx="24" cy="24" r="24" fill="#1c2350"/>
 <path class="dog__tail" d="M33 38c5 .4 8.4-2.6 8.6-7.6" fill="none" stroke="#05060d" stroke-width="4" stroke-linecap="round"/>
 <path d="M14.5 43c-.6-9.5 2.2-17 9-17s11.2 6.6 11 17c-3.2 2.6-6.7 4-10.5 4s-6.7-1.4-9.5-4z" fill="#05060d"/>
 <path d="M20 28.5h7.6c.4 5.6-.8 10.6-3.7 14-3-3.4-4.3-8.4-3.9-14z" fill="#f4f1ea"/>
 <path d="M14.2 12.6c-3.4.7-5.2 4.5-4.4 9.4 2.7.6 4.7-.7 5.6-3.2zM33.6 12.6c3.4.7 5.2 4.5 4.4 9.4-2.7.6-4.7-.7-5.6-3.2z" fill="#05060d"/>
 <path d="M23.9 9.6c6.2 0 10 3.7 9.8 9.3-.2 6-4.3 11-9.8 11s-9.6-5-9.8-11c-.2-5.6 3.6-9.3 9.8-9.3z" fill="#0d101d"/>
 <path d="M23.9 20.4c3 0 4.9 2 4.9 4.5 0 2.8-2.2 5-4.9 5s-4.9-2.2-4.9-5c0-2.5 1.9-4.5 4.9-4.5z" fill="#262d4d"/>
 <path d="M21.9 22.5h4c0 1.5-.9 2.3-2 2.3s-2-.8-2-2.3z" fill="#05060d"/>
 <circle cx="19.7" cy="18" r="1.5" fill="#ffb65c"/><circle cx="28.1" cy="18" r="1.5" fill="#ffb65c"/>
</svg>`;
