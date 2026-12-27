const form = document.querySelector('[data-filters]');

if (form) {
  const search = form.querySelector('[name="q"]');
  const category = form.querySelector('[name="category"]');
  const cards = [...document.querySelectorAll('[data-model-card]')];
  const count = document.querySelector('[data-result-count]');
  const empty = document.querySelector('[data-no-results]');
  const params = new URLSearchParams(location.search);
  const normalise = (value) => value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();

  search.value = params.get('q') || '';
  if ([...category.options].some((option) => option.value === params.get('category'))) {
    category.value = params.get('category');
  }

  function filter(updateUrl = true) {
    const terms = normalise(search.value.trim()).split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const card of cards) {
      const matches = (!category.value || card.dataset.category === category.value)
        && terms.every((term) => normalise(card.dataset.search).includes(term));
      card.hidden = !matches;
      visible += Number(matches);
    }
    count.textContent = `${visible} ${visible === 1 ? 'model' : 'models'}`;
    empty.hidden = !cards.length || visible > 0;
    if (updateUrl) {
      const next = new URL(location.href);
      search.value.trim() ? next.searchParams.set('q', search.value.trim()) : next.searchParams.delete('q');
      category.value ? next.searchParams.set('category', category.value) : next.searchParams.delete('category');
      history.replaceState(null, '', next);
    }
  }

  form.addEventListener('submit', (event) => { event.preventDefault(); filter(); });
  search.addEventListener('input', () => filter());
  category.addEventListener('change', () => filter());
  form.addEventListener('reset', (event) => {
    // The native reset runs after its event; filtering in a microtask can read
    // the old values in some browsers. Clear these controls explicitly.
    event.preventDefault();
    search.value = '';
    category.value = '';
    filter();
  });
  window.addEventListener('popstate', () => {
    const current = new URLSearchParams(location.search);
    search.value = current.get('q') || '';
    category.value = [...category.options].some((option) => option.value === current.get('category'))
      ? current.get('category') : '';
    filter(false);
  });
  filter(false);
}
