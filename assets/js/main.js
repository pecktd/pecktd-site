(function () {
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A' && window.matchMedia('(max-width: 820px)').matches) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Classic-desktop chrome: a title bar on the page window
  var win = document.querySelector('main > .container, main > .container-narrow');
  if (win && !win.querySelector('.win-title')) {
    var logo = document.querySelector('.site-logo');
    var home = logo ? logo.getAttribute('href') : '/';
    var bar = document.createElement('div');
    bar.className = 'win-title';
    var icon = document.createElement('span');
    icon.className = 'win-title__icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = 'pk';
    var text = document.createElement('span');
    text.className = 'win-title__text';
    text.textContent = document.title;
    var btns = document.createElement('span');
    btns.className = 'win-title__btns';
    btns.innerHTML =
      '<span class="win-btn" aria-hidden="true">_</span>' +
      '<span class="win-btn" aria-hidden="true">□</span>';
    var close = document.createElement('a');
    close.className = 'win-btn win-btn--close';
    close.href = home;
    close.setAttribute('aria-label', 'Close (back to home)');
    close.title = 'Close';
    close.textContent = '×';
    btns.appendChild(close);
    bar.appendChild(icon);
    bar.appendChild(text);
    bar.appendChild(btns);
    win.insertBefore(bar, win.firstChild);
  }

  // Taskbar clock in the footer tray
  var tray = document.querySelector('.site-footer__inner > span:last-child:not(:first-child)');
  if (tray) {
    var clock = document.createElement('span');
    clock.className = 'clock';
    clock.setAttribute('aria-hidden', 'true');
    tray.appendChild(clock);
    var tick = function () {
      clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    };
    tick();
    setInterval(tick, 30000);
  }

  var emailEl = document.querySelector('.email-reveal');
  if (emailEl) {
    var u = 'peckpeckpeckpeckpeck';
    var d = 'gmail.com';
    var addr = u + '@' + d;
    emailEl.addEventListener('click', function () {
      emailEl.textContent = addr;
      window.location.href = 'mailto:' + addr;
    });
  }
})();
