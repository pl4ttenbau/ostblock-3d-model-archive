const normalise = (value) => value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();

export function matchesFilters(card, { q = '', category = '', tag = '' } = {}) {
  const terms = normalise(q.trim()).split(/\s+/).filter(Boolean);
  return (!category || card.category === category)
    && (!tag || card.tags.includes(tag))
    && terms.every((term) => normalise(card.search).includes(term));
}

const form = globalThis.document?.querySelector('[data-filters]');
if (form) {
  const search = form.querySelector('[name="q"]');
  const category = form.querySelector('[name="category"]');
  const tag = form.querySelector('[name="tag"]');
  const cards = [...document.querySelectorAll('[data-model-card]')].map((element) => ({
    element, category: element.dataset.category,
    tags: JSON.parse(element.dataset.tags || '[]'), search: element.dataset.search
  }));
  const count = document.querySelector('[data-result-count]');
  const empty = document.querySelector('[data-no-results]');
  const selectedOption = (select, value) => [...select.options].find((option) => option.value === value)?.value || '';

  function readUrl() {
    const params = new URLSearchParams(location.search);
    search.value = params.get('q') || '';
    category.value = selectedOption(category, params.get('category'));
    tag.value = selectedOption(tag, params.get('tag'));
  }

  function filter(updateUrl = true, push = false) {
    let visible = 0;
    for (const card of cards) {
      const matches = matchesFilters(card, { q: search.value, category: category.value, tag: tag.value });
      card.element.hidden = !matches;
      visible += Number(matches);
    }
    count.textContent = `${visible} ${visible === 1 ? 'model' : 'models'}`;
    empty.hidden = !cards.length || visible > 0;
    for (const link of document.querySelectorAll('[data-tag-link]')) {
      if (link.dataset.tagLink === tag.value) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    if (updateUrl) {
      const next = new URL(location.href);
      for (const [key, value] of [['q', search.value.trim()], ['category', category.value], ['tag', tag.value]]) {
        value ? next.searchParams.set(key, value) : next.searchParams.delete(key);
      }
      if (push) history.pushState(null, '', next);
      else history.replaceState(null, '', next);
    }
  }

  form.addEventListener('submit', (event) => { event.preventDefault(); filter(); });
  search.addEventListener('input', () => filter());
  category.addEventListener('change', () => filter());
  tag.addEventListener('change', () => filter());
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('[data-tag-link]');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    tag.value = selectedOption(tag, link.dataset.tagLink);
    filter(true, true);
  });
  form.addEventListener('reset', (event) => {
    event.preventDefault();
    search.value = ''; category.value = ''; tag.value = '';
    filter();
  });
  window.addEventListener('popstate', () => { readUrl(); filter(false); });
  readUrl();
  filter(false);
}
