(() => {
  const views = [...document.querySelectorAll('[data-view]')];
  const navLinks = [...document.querySelectorAll('.screens a')];
  const routes = new Set(views.map((view) => view.dataset.view));
  const main = document.querySelector('#main');
  const screens = document.querySelector('#screens');
  const toggle = document.querySelector('.screens-toggle');

  function route() {
    const requested = location.hash.slice(1);
    return routes.has(requested) ? requested : 'home';
  }

  function render({ focus = true } = {}) {
    const current = route();
    views.forEach((view) => { view.hidden = view.dataset.view !== current; });
    navLinks.forEach((link) => {
      if (link.getAttribute('href') === `#${current}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    screens.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    document.title = `Chez Nours — ${current} — revue visuelle`;
    if (focus) main.focus({ preventScroll: true });
    scrollTo(0, 0);
  }

  function switchPanels(group, value) {
    document.querySelectorAll(`[data-${group}-panel]`).forEach((panel) => { panel.hidden = panel.dataset[`${group}Panel`] !== value; });
    document.querySelectorAll(`button[data-${group}]`).forEach((button) => { button.setAttribute('aria-pressed', String(button.dataset[group] === value)); });
  }

  if (!location.hash) history.replaceState(null, '', '#home');
  render({ focus: false });
  const reviewParams = new URLSearchParams(location.search);
  if (reviewParams.has('payment')) switchPanels('payment', reviewParams.get('payment'));
  if (reviewParams.has('welcome')) switchPanels('welcome', reviewParams.get('welcome'));
  addEventListener('hashchange', () => render());
  toggle.addEventListener('click', () => { const open = screens.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); });
  document.querySelectorAll('[data-go]').forEach((button) => button.addEventListener('click', () => { location.hash = button.dataset.go; }));
  document.querySelectorAll('[data-demo-form]').forEach((form) => form.addEventListener('submit', (event) => event.preventDefault()));
  document.querySelectorAll('[data-payment]').forEach((button) => button.addEventListener('click', () => switchPanels('payment', button.dataset.payment)));
  document.querySelectorAll('[data-welcome]').forEach((button) => button.addEventListener('click', () => switchPanels('welcome', button.dataset.welcome)));

  const accept = document.querySelector('#accept');
  const pay = document.querySelector('#pay');
  accept.addEventListener('change', () => { pay.disabled = !accept.checked; });

  document.querySelectorAll('[data-locale]').forEach((button) => {
    button.addEventListener('click', () => {
      const locale = button.dataset.locale;
      document.documentElement.lang = locale;
      document.querySelectorAll('[data-locale]').forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.locale === locale)));
      document.querySelectorAll(`[data-${locale}]`).forEach((element) => { element.textContent = element.dataset[locale]; });
    });
  });
})();
