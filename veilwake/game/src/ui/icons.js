// Hand drawn line icons, 48 unit box, stroke = currentColor. Kept as strings so the UI can inline them.
const svg = (inner, box = '0 0 48 48', cls = '') => `<svg class="${cls}" viewBox="${box}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
export const ICON = {
  // one raised wing, four feathers sweeping up from the shoulder
  jump: svg(`<path d="M6 37c4-1 8-4 10-9C19.500 20 26 11 42.500 5.500c-1 4.500-3 7.500-6.500 9.500 2 .2 3.500 0 5-.5-1.500 4.500-4.500 7-8.500 8 1.700.5 3 .5 4.500.2C34.500 27.500 31 29.500 27 30c1.500.8 2.700 1 4 1C26 37.500 16 42 6 37Z" fill="currentColor" fill-opacity=".16"/><path d="M16 28c4.500-1.500 7-4 10-7.500 2.500-3 5-4.500 9.500-5M19.500 29.500C24 28.500 27.500 26 32 23M14.500 33.500c4.500.3 8.500-.7 12-2.800" stroke-width="1.200" opacity=".75"/>`),
  // open palm holding a small light
  attune: svg(`<path d="M5 31.500c4.500-2 8.500-1.500 12.500.6l2.500 1.300h7.200c3.300 0 3.300 4.300 0 4.300H20" /><path d="M28.800 34.200l9.700-5.600c3-1.700 5.500 1.600 3 3.800L32.400 40c-1.600 1.300-3.200 1.900-5.300 1.900H15.500L5 43.500" fill="currentColor" fill-opacity=".14"/><path d="M24 8.500c.9 4.700 2.500 6.300 7.200 7.200-4.700.9-6.300 2.500-7.200 7.200-.9-4.700-2.500-6.300-7.200-7.200 4.700-.9 6.300-2.500 7.200-7.200Z" fill="currentColor" fill-opacity=".85" stroke="none"/><path d="M12.500 21.500l1.600-1M35.500 21.500l-1.600-1M11.500 9.800l1.700.9M36.500 9.800l-1.700.9M24 2.800v1.700" stroke-width="1.300" opacity=".8"/>`),
  settings: svg(`<path d="M10 16h11M29 16h9M10 32h5M23 32h15"/><circle cx="25" cy="16" r="4"/><circle cx="19" cy="32" r="4"/>`),
  close: svg(`<path d="M14 14l20 20M34 14L14 34"/>`),
  mote: svg(`<path d="M12 1.500c1 6.600 3.900 9.500 10.500 10.500-6.600 1-9.500 3.900-10.500 10.500C11 15.900 8.100 13 1.500 12 8.100 11 11 8.100 12 1.500Z" fill="currentColor" stroke="none"/>`, '0 0 24 24'),
  // fingertip seen from above, used by the gesture hints
  thumb: svg(`<path d="M14.500 62C13.500 50 9.500 36 10 22.500 10.400 11.500 16 4.500 24 4.500S37.600 11.500 38 22.500C38.500 36 34.500 50 33.500 62" fill="#0a1217" fill-opacity=".6"/><path d="M16.800 21C17 14.500 19.700 10.500 24 10.500s7 4 7.200 10.500c.1 4.300-1.700 6.200-7.200 6.200S16.700 25.300 16.800 21Z" stroke-width="1.100" opacity=".6"/><path d="M18 40c3.800 1.500 8.200 1.500 12 0" stroke-width="1.100" opacity=".4"/>`, '0 0 48 62', 'thumb'),
};
