const timeZone = 'Europe/Copenhagen';
const greeting = document.querySelector('#greeting');
const dateLabel = document.querySelector('#today');
const clockLabel = document.querySelector('#clock');

function updateClock() {
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat('da-DK', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(now));

  greeting.textContent = hour >= 5 && hour < 12
    ? 'Godmorgen.'
    : hour >= 12 && hour < 18
      ? 'God dag.'
      : 'God aften.';

  dateLabel.textContent = new Intl.DateTimeFormat('da-DK', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  dateLabel.dateTime = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  clockLabel.textContent = new Intl.DateTimeFormat('da-DK', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  clockLabel.dateTime = now.toISOString();
}

updateClock();
window.setInterval(updateClock, 30_000);

const newsList = document.querySelector('#news-list');
const newsUpdated = document.querySelector('#news-updated');
const newsTabs = [...document.querySelectorAll('.news-tab')];
let newsByCategory = {};

function renderNews(category) {
  const selectedTab = newsTabs.find((tab) => tab.dataset.category === category);
  newsTabs.forEach((tab) => {
    const selected = tab === selectedTab;
    tab.classList.toggle('is-active', selected);
    tab.setAttribute('aria-selected', String(selected));
  });
  newsList.setAttribute('aria-labelledby', selectedTab?.id ?? 'tab-economy');
  newsList.replaceChildren();

  const articles = newsByCategory[category] ?? [];
  if (!articles.length) {
    const empty = document.createElement('p');
    empty.className = 'news-empty';
    empty.textContent = 'Der er ingen overskrifter i denne kategori lige nu.';
    newsList.append(empty);
    return;
  }

  articles.slice(0, 8).forEach((article) => {
    const row = document.createElement('article');
    row.className = 'news-item';

    const source = document.createElement('span');
    source.className = 'news-source';
    source.textContent = article.source;

    const link = document.createElement('a');
    link.href = article.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = article.title;

    const time = document.createElement('time');
    time.className = 'news-time';
    if (article.published) {
      time.dateTime = article.published;
      const published = new Date(article.published);
      time.textContent = Number.isNaN(published.getTime())
        ? ''
        : new Intl.DateTimeFormat('da-DK', { day: 'numeric', month: 'short' }).format(published);
    }

    row.append(source, link, time);
    if (article.stocks?.length) {
      const stockLinks = document.createElement('div');
      stockLinks.className = 'news-stock-links';
      stockLinks.setAttribute('aria-label', 'Mulige aktiekoblinger');

      article.stocks.forEach((stock) => {
        const tag = document.createElement('span');
        tag.className = 'news-stock';
        const name = document.createElement('strong');
        name.textContent = `${stock.company} · ${stock.ticker} (${stock.exchange})`;
        const reason = document.createElement('span');
        reason.textContent = stock.reason;
        tag.append(name, reason);
        stockLinks.append(tag);
      });

      row.append(stockLinks);
    }
    newsList.append(row);
  });
}

newsTabs.forEach((tab) => tab.addEventListener('click', () => renderNews(tab.dataset.category)));

fetch('./data/news.json', { cache: 'no-store' })
  .then((response) => {
    if (!response.ok) throw new Error('News feed unavailable');
    return response.json();
  })
  .then((data) => {
    newsByCategory = data.categories ?? {};
    const updated = data.updated ? new Date(data.updated) : null;
    newsUpdated.textContent = updated && !Number.isNaN(updated.getTime())
      ? `Opdateret ${new Intl.DateTimeFormat('da-DK', { hour: '2-digit', minute: '2-digit' }).format(updated)}`
      : 'Seneste overskrifter';
    renderNews('economy');
  })
  .catch(() => {
    newsUpdated.textContent = 'Nyhederne kunne ikke hentes';
    newsList.innerHTML = '<p class="news-empty">Der opstod en fejl ved hentning af nyheder. Prøv igen senere.</p>';
  });
