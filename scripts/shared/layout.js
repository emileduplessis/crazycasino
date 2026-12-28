(function () {
  var html = document.documentElement;
  var isMobile = window.matchMedia('(max-width: 767px)').matches;
  var shouldCollapse = isMobile || localStorage.getItem('sidebarCollapsed') === 'true';

  html.classList.toggle('sidebar-collapsed', shouldCollapse);
  html.classList.toggle('sidebar-expanded', !shouldCollapse);

  var script = document.currentScript;
  var currentPage = location.pathname.split('/').pop().replace('.html', '') || 'index';

  function link(page, label) {
    return '<a href="' + page + '.html" title="' + label + '"' +
      (page === currentPage ? ' aria-current="page"' : '') + '>' +
      iconSVG(page) + '<span>' + label + '</span></a>';
  }

  var sidebarHTML =
    '<aside class="sidebar" id="sidebar">' +
      '<button type="button" class="toggle-sidebar" onclick="toggleSidebar()" aria-label="Open or close the menu">' + iconSVG('menu') + '</button>' +
      '<nav>' +
        link('index', 'Home') +
        '<h3>Games</h3>' +
        link('slot', 'Slot') +
        link('mines', 'Mines') +
        link('treasuremap', 'Treasure Map') +
        link('crash', 'Crash') +
        link('blackjack', 'Blackjack') +
        link('plinko', 'Plinko') +
        link('roulette', 'Roulette') +
        link('stockmarket', 'Stock Market') +
        '<hr>' +
        link('bank', 'Bank') +
        link('help', 'Help') +
        link('update', 'Update') +
      '</nav>' +
    '</aside>';

  var topbarHTML =
    '<header class="top-bar">' +
      '<a class="logo" href="index.html">Crazy Casino</a>' +
      '<div class="money-display">' +
        '<div>Credits: <span id="credits"></span></div>' +
        '<div>Debt: <span id="debt">0</span></div>' +
      '</div>' +
    '</header>';

  var footerHTML =
    '<footer class="site-footer">' +
      '<div class="footer-links">' +
        '<a href="privacy-policy.html">Privacy Policy</a>' +
        '<a href="terms-of-service.html">Terms of Service</a>' +
        '<a href="about.html">About Us</a>' +
        '<a href="help.html">Help</a>' +
      '</div>' +
      '<p>&copy; 2026 Crazy Casino. All rights reserved.</p>' +
    '</footer>';

  // Inject sidebar and topbar before this script tag (so they appear first in .app)
  script.insertAdjacentHTML('beforebegin', sidebarHTML + topbarHTML);

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelector('.app').insertAdjacentHTML('beforeend', footerHTML);
  });
})();
