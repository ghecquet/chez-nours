(() => {
  const views = [...document.querySelectorAll('[data-view]')];
  const navLinks = [...document.querySelectorAll('.screen-nav a')];
  const main = document.querySelector('#prototype-main');
  const nav = document.querySelector('#screen-nav');
  const navToggle = document.querySelector('.nav-toggle');
  const knownViews = new Set(views.map((view) => view.dataset.view));

  function currentView() {
    const requested = window.location.hash.slice(1);
    return knownViews.has(requested) ? requested : 'home';
  }

  function renderRoute({ focus = true } = {}) {
    const route = currentView();
    views.forEach((view) => { view.hidden = view.dataset.view !== route; });
    navLinks.forEach((link) => {
      if (link.getAttribute('href') === `#${route}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    nav.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
    document.title = `Chez Nours — ${route} — prototype basse fidélité`;
    if (focus) main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function setPanel(group, name) {
    document.querySelectorAll(`[data-${group}-panel]`).forEach((panel) => {
      panel.hidden = panel.dataset[`${group}Panel`] !== name;
    });
    document.querySelectorAll(`[data-${group}]`).forEach((button) => {
      if (button.matches('button')) button.setAttribute('aria-pressed', String(button.dataset[group] === name));
    });
  }

  window.addEventListener('hashchange', () => renderRoute());
  if (!window.location.hash) window.history.replaceState(null, '', '#home');
  renderRoute({ focus: false });

  navToggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(open));
  });

  document.querySelectorAll('[data-go]').forEach((button) => {
    button.addEventListener('click', () => { window.location.hash = button.dataset.go; });
  });

  document.querySelectorAll('[data-demo-form]').forEach((form) => {
    form.addEventListener('submit', (event) => event.preventDefault());
  });

  document.querySelectorAll('[data-payment]').forEach((button) => {
    button.addEventListener('click', () => setPanel('payment', button.dataset.payment));
  });
  document.querySelectorAll('[data-welcome]').forEach((button) => {
    button.addEventListener('click', () => setPanel('welcome', button.dataset.welcome));
  });
  document.querySelectorAll('[data-availability]').forEach((button) => {
    button.addEventListener('click', () => setPanel('availability', button.dataset.availability));
  });
  document.querySelectorAll('[data-calendar-view]').forEach((button) => {
    button.addEventListener('click', () => {
      const name = button.dataset.calendarView;
      document.querySelectorAll('[data-calendar-panel]').forEach((panel) => { panel.hidden = panel.dataset.calendarPanel !== name; });
      document.querySelectorAll('[data-calendar-view]').forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.calendarView === name)));
    });
  });

  const terms = document.querySelector('#terms-check');
  const continuePayment = document.querySelector('#continue-payment');
  terms.addEventListener('change', () => { continuePayment.disabled = !terms.checked; });

  document.querySelector('[data-signin-next]').addEventListener('click', () => {
    document.querySelector('[data-signin-step="email"]').hidden = true;
    const codeStep = document.querySelector('[data-signin-step="code"]');
    codeStep.hidden = false;
    codeStep.querySelector('input').focus();
  });

  document.querySelectorAll('[data-locale]').forEach((button) => {
    button.addEventListener('click', () => {
      const locale = button.dataset.locale;
      document.documentElement.lang = locale;
      document.querySelectorAll('[data-locale]').forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.locale === locale)));
      document.querySelectorAll(`[data-${locale}]`).forEach((element) => { element.textContent = element.dataset[locale]; });
    });
  });
})();
