// Original 24-unit paths. Masks survive label updates and async node replacement.
const paths = {
  search: 'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
  star: 'M12 1C13.8 8.5 15.5 10.2 23 12C15.5 13.8 13.8 15.5 12 23C10.2 15.5 8.5 13.8 1 12C8.5 10.2 10.2 8.5 12 1Z',
  copy: 'M10 8H18Q21 8 21 11V19Q21 22 18 22H10Q7 22 7 19V11Q7 8 10 8ZM3 16V5Q3 2 6 2H15',
  settings:
    'M9 4L10 2H14L15 4L17 5L19.5 5L22 9L20.5 11V13L22 15L19.5 19L17 19L15 20L14 22H10L9 20L7 19H4.5L2 15L3.5 13V11L2 9L4.5 5H7ZM15.5 12A3.5 3.5 0 1 1 8.5 12A3.5 3.5 0 1 1 15.5 12Z',
  send: 'M3 4L22 12L3 20L5 12ZM5 12H13',
  code: 'M7 7L2 12L7 17M17 7L22 12L17 17M14 4L10 20',
  run: 'M7 4Q6 3.5 6 5V19Q6 20.5 7 20L20 12Z',
  save: 'M6 3H16L21 8V19Q21 21 19 21H5Q3 21 3 19V6Q3 3 6 3ZM8 3V9H15V3M8 21V14H16V21',
  sun: 'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M5 19L6.5 17.5M17.5 6.5L19 5',
  moon: 'M21 14A9.2 9.2 0 1 1 10 3A8.5 8.5 0 0 0 21 14Z',
  close: 'M6 6L18 18M6 18L18 6',
  back: 'M20 12H4M11 5L4 12L11 19',
  down: 'M6 9L12 15L18 9',
  up: 'M6 15L12 9L18 15',
  retry: 'M4 10A8 8 0 1 1 5 17M4 4V10H10',
  cancel: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M9 9L15 15M15 9L9 15',
  check: 'M4 12L9.5 17.5L20 6.5',
  error: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V13M12 16V16.2',
  link: 'M10 5H6Q4 5 4 7V18Q4 20 6 20H17Q19 20 19 18V14M14 4H20V10M20 4L10 14',
  read: 'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  tune: 'M3 7H6M10 7H21M3 17H14M18 17H21M6 7A2 2 0 1 1 10 7A2 2 0 1 1 6 7M14 17A2 2 0 1 1 18 17A2 2 0 1 1 14 17',
  sound: 'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
  clock: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L16 14',
};
export const icons =
  'html[data-cfds-theme="antigravity"]{' +
  Object.entries(paths)
    .map(([name, d]) => {
      const paint =
        name === 'star' || name === 'run'
          ? 'fill="black"'
          : 'stroke="black" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.85" fill="none"';
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path ' +
        paint +
        ' d="' +
        d +
        '"/></svg>';
      return '--ag-' + name + ':url("data:image/svg+xml,' + encodeURIComponent(svg) + '");';
    })
    .join('') +
  '}';
