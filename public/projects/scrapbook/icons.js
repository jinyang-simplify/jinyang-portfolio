const icons = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  style:
    'M18 8a6 6 0 1 1-12 0 6 6 0 1 1 12 0M14 15.5a6 6 0 1 1-12 0 6 6 0 1 1 12 0M22 15.5a6 6 0 1 1-12 0 6 6 0 1 1 12 0',
  cube: 'M12 2 21 7v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  flip: 'M3 10C4 2 17 2 20 9l.5 2M16 8l4.5 3L22 6M21 15C18 22 6 22 3 15m-1 4 1-5 5 2',
  compass:
    'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  layers: 'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  image:
    'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M3 16l5-5 5 5 3-3 5 5 M16 7a1.6 1.6 0 1 0 .01 3.2A1.6 1.6 0 0 0 16 7',
  sticker:
    'M21 11.5A9.5 9.5 0 1 0 11.5 21c2.8-.1 9.4-6.7 9.5-9.5Z M11.5 21c2.8-3-1-5.2 2-7.5s4.5.5 7.5-2 M7 9v1m5-1v1m-5 3q1.4 1.3 3 1',
  tape: 'M12 4a8 8 0 1 0 0 16h10l-1.5-2 1.5-2.5H19A8 8 0 0 0 12 4Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M12 20a8 8 0 0 0 7-4.5',
  note: 'M4 5a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 5v9l-6.5 6.5h-8A1.5 1.5 0 0 1 4 19Z M13.5 20.5V14H20 M8 8h8M8 12h3',
  pen: 'm3 21 5.8-1.6L21 7.2a2 2 0 0 0 0-2.8L19.6 3a2 2 0 0 0-2.8 0L4.6 15.2Z M14 6l4 4 M4.6 15.2l4.2 4.2',
  text: 'M4 8V4h16v4 M12 4v16m-4 0h8',
  pages: 'M3 4h7v16H3zm11 0h7v16h-7z',
  left: 'm14.5 5-7 7 7 7',
  right: 'm9.5 5 7 7-7 7',
  down: 'm6 9 6 6 6-6',
  download: 'M12 3v12m-5-5 5 5 5-5 M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  save: 'M4 4h13l3 3v13H4ZM8 4v6h8V4M8 20v-6h8v6',
  check: 'M6 12.5 10 17l8-10',
  undo: 'M3 11h11a6 6 0 0 1 6 6v1M9 5l-6 6 6 6',
  redo: 'M21 11H10a6 6 0 0 0-6 6v1M15 5l6 6-6 6',
  eye: 'M1.5 12Q12-4 22.5 12 12 28 1.5 12Z M15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0Z',
  rotate: 'M4 9a8.4 8.4 0 1 1 0 6M4 4v5h5',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  edit: 'm4 15 11-11 4 4-11 11-5 1zM12 7l4 4M12 20h9',
  close: 'm6 6 12 12m0-12L6 18',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 4.2 2.7Q12 12.4 12 14m0 2.5v.4',
  folder: 'M3 19V5h7l2 2h8v4M3 19h16l3-8H6Z',
  trash: 'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
  copy: 'M8 8h12v13H8ZM4 16V3h11',
  upLayer: 'm2 15 10-5 10 5-10 5ZM12 10V2m-3 3 3-3 3 3M2 10l5-2.5m10 0 5 2.5',
  downLayer: 'm2 9 10-5 10 5-10 5ZM12 14v8m-3-3 3 3 3-3M2 14l5 2.5m10 0 5-2.5',
  frame: 'M4 3h16v18H4ZM7 6h10v10H7Z',
  lock: 'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3',
  hand: 'M5 12V7a1.7 1.7 0 0 1 3.4 0V4a1.7 1.7 0 0 1 3.4 0v1a1.7 1.7 0 0 1 3.4 0v2a1.7 1.7 0 0 1 3.4 0v8a7 7 0 0 1-13 4L2 13c-1-2 1-3 3-1l3 3',
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
document.querySelectorAll('[data-icon]').forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
