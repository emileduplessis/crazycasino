// Every icon on the site, drawn for Crazy Casino.
// In HTML: <i data-icon="cherry"></i>. In a script: iconSVG('cherry').

// Menu icons: thin lines, 24 x 24
const LINE_ICONS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  index: '<path d="M4 11l8-7 8 7v9h-6v-6h-4v6H4z"/>',
  slot: '<path d="M3 5h18v14H3zM9 5v14M15 5v14M5 12h2M11 12h2M17 12h2"/>',
  mines: '<circle cx="10.5" cy="14" r="6.5"/><path d="M15.2 9.3l2.3-2.3M17.5 7l1.5-1.5M19 2.5v1M21.5 5h-1M21 3l-.7.7"/>',
  treasuremap: '<path d="M4 20c0-7 8-3 8-9" stroke-dasharray="2.5 3"/><path d="M14.5 4l5 5M19.5 4l-5 5"/>',
  crash: '<path d="M3 20c8 0 12-5 13-14"/><path d="M11.5 9L16 4.5 20.5 9"/>',
  blackjack: '<path d="M4 8h10v13H4zM9 8V3h11v13h-6"/><path d="M9 11.5l2 3-2 3-2-3z"/>',
  plinko: '<circle cx="12" cy="5" r="1.3"/><circle cx="8" cy="12" r="1.3"/><circle cx="16" cy="12" r="1.3"/><circle cx="4" cy="19" r="1.3"/><circle cx="12" cy="19" r="1.3"/><circle cx="20" cy="19" r="1.3"/>',
  roulette: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21"/>',
  stockmarket: '<path d="M4.5 9h5v8h-5zM7 5v4M7 17v3M14.5 6h5v7h-5zM17 3v3M17 13v5"/>',
  bank: '<path d="M3 9l9-5 9 5zM6 12v5M12 12v5M18 12v5M3 20h18"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.6v.1"/>',
  update: '<path d="M5.2 8A8 8 0 1 1 4 12M5 3.5V8h4.5M12 8v4.5l3 1.5"/>'
};

// Game pictures: flat shapes, 48 x 48
const PICTURES = {
  cherry:
    '<path d="M15 30C16 20 22 12 32 7M33 32C33 22 33 14 32 7" fill="none" stroke="#3f9d6b" stroke-width="2.5"/>' +
    '<path d="M32 7c-7-4-13-2-16 3 6 3 12 2 16-3z" fill="#3f9d6b"/>' +
    '<circle cx="14" cy="34" r="8.5" fill="#e5484d"/><circle cx="34" cy="36" r="8.5" fill="#e5484d"/>' +
    '<path d="M9 33a5 5 0 0 1 4-4M29 35a5 5 0 0 1 4-4" fill="none" stroke="#ffb3b5" stroke-width="2"/>',
  melon:
    '<path d="M4 16h40a20 20 0 0 1-40 0z" fill="#3f9d6b"/>' +
    '<path d="M7.5 16h33a16.5 16.5 0 0 1-33 0z" fill="#eef7e4"/>' +
    '<path d="M10 16h28a14 14 0 0 1-28 0z" fill="#e5484d"/>' +
    '<path d="M17 19v3M24 19v3M31 19v3M20.5 24v3M27.5 24v3" stroke="#1b1b1f" stroke-width="2.2"/>',
  bell:
    '<path d="M24 5v5" stroke="#c98a16" stroke-width="4"/>' +
    '<path d="M24 8c-8 0-11 6-11 14v8l-5 6h32l-5-6v-8c0-8-3-14-11-14z" fill="#f2b63d"/>' +
    '<path d="M24 8c8 0 11 6 11 14v8l5 6H24z" fill="#d99a22"/>' +
    '<path d="M19 38h10a5 5 0 0 1-10 0z" fill="#c98a16"/>',
  diamond:
    '<path d="M13 9h22l9 11-20 21L4 20z" fill="#4f9cf0"/>' +
    '<path d="M13 9h11l-8 11H4z" fill="#9ccbff"/><path d="M24 9l8 11H16z" fill="#d6eaff"/>' +
    '<path d="M35 9l9 11H32L24 9z" fill="#77b5f7"/><path d="M4 20h12l8 21z" fill="#6fb0f5"/>' +
    '<path d="M44 20H32l-8 21z" fill="#3479cc"/>',
  seven:
    '<path d="M9 7h30v9L26 42H14l12-25H17v4H9z" fill="#fff"/>',
  bomb:
    '<path d="M31 17l4-4c2-2 1-5 4-6" fill="none" stroke="#8a8a94" stroke-width="2.5"/>' +
    '<path d="M39 2v3M44 7h-3M42.5 3.5l-1.5 1.5" stroke="#f2b63d" stroke-width="2.2"/>' +
    '<path d="M27 14l7 7-4 4-7-7z" fill="#8a8a94"/><circle cx="20" cy="29" r="14" fill="#d9d9de"/>' +
    '<path d="M11 28a9 9 0 0 1 8-8" fill="none" stroke="#fff" stroke-width="2.5"/>',
  burst:
    '<path d="M24 2l5 11 10-7-4 12 11 3-10 6 6 11-12-3-3 11-6-10-9 7 1-12-11-1 9-7-7-10 12 2z" fill="#ff5c7a"/>' +
    '<path d="M24 14l3 6 6-2-3 6 4 4-6 1-2 6-4-5-6 2 2-6-4-4 6-2z" fill="#ffd27a"/>',
  check:
    '<path d="M10 25l9 9 19-20" fill="none" stroke="#8a8a94" stroke-width="4"/>',
  rocket:
    '<path d="M18 33l-8 9 3-13zM30 33l8 9-3-13z" fill="#e5484d"/>' +
    '<path d="M24 3c8 7 9 18 6 31H18C15 21 16 10 24 3z" fill="#f4f4f6"/>' +
    '<path d="M24 3c8 7 9 18 6 31h-6z" fill="#c9c9cf"/>' +
    '<circle cx="24" cy="18" r="3.5" fill="#0d0d0f"/><path d="M20 36h8l-4 9z" fill="#f2b63d"/>'
};

function iconSVG(name) {
  if (LINE_ICONS[name]) {
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + LINE_ICONS[name] + '</svg>';
  }
  return '<svg class="picture" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">' +
    PICTURES[name] + '</svg>';
}

// The same picture, ready to draw on a canvas
function iconImage(name) {
  const image = new Image();
  image.src = 'data:image/svg+xml,' + encodeURIComponent(iconSVG(name));
  return image;
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-icon]').forEach((spot) => {
    spot.outerHTML = iconSVG(spot.dataset.icon);
  });
});
