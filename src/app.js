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

const stocks = [
  { symbol: 'NVDA', name: 'NVIDIA', exchange: 'NASDAQ', group: 'technology', url: 'https://finance.yahoo.com/quote/NVDA/' },
  { symbol: 'MSFT', name: 'Microsoft', exchange: 'NASDAQ', group: 'technology', url: 'https://finance.yahoo.com/quote/MSFT/' },
  { symbol: 'AAPL', name: 'Apple', exchange: 'NASDAQ', group: 'technology', url: 'https://finance.yahoo.com/quote/AAPL/' },
  { symbol: 'NVO.CO', name: 'Novo Nordisk', exchange: 'Nasdaq Copenhagen', group: 'denmark', url: 'https://finance.yahoo.com/quote/NVO.CO/' },
  { symbol: 'DANSKE.CO', name: 'Danske Bank', exchange: 'Nasdaq Copenhagen', group: 'denmark', url: 'https://finance.yahoo.com/quote/DANSKE.CO/' },
];
const stockList = document.querySelector('#stocks-list');
const stocksStatus = document.querySelector('.stocks-live');
const stockTabs = [...document.querySelectorAll('.stocks-tab')];
const stockQuotes = new Map();

function formatStockPrice(value, currency) {
  return new Intl.NumberFormat('da-DK', {
    style: 'currency',
    currency: currency || 'USD',
    maximumFractionDigits: currency === 'DKK' ? 2 : 2,
  }).format(value);
}

function renderStocks(group = 'technology') {
  const selectedTab = stockTabs.find((tab) => tab.dataset.stockGroup === group);
  stockTabs.forEach((tab) => {
    const selected = tab === selectedTab;
    tab.classList.toggle('is-active', selected);
    tab.setAttribute('aria-selected', String(selected));
  });
  stockList.setAttribute('aria-labelledby', selectedTab?.id ?? 'stocks-tab-tech');
  stockList.replaceChildren();

  stocks.filter((stock) => group === 'all' || stock.group === group).forEach((stock) => {
    const row = document.createElement('article');
    row.className = 'stock-item';

    const identity = document.createElement('div');
    identity.className = 'stock-identity';
    const name = document.createElement('strong');
    name.textContent = stock.name;
    const detail = document.createElement('span');
    detail.textContent = `${stock.symbol} · ${stock.exchange}`;
    identity.append(name, detail);

    const quote = document.createElement('div');
    quote.className = 'stock-quote';
    const current = stockQuotes.get(stock.symbol);
    if (current) {
      const price = document.createElement('strong');
      price.textContent = formatStockPrice(current.price, current.currency);
      const change = document.createElement('span');
      const positive = current.change >= 0;
      change.className = `stock-change ${positive ? 'is-positive' : 'is-negative'}`;
      change.textContent = `${positive ? '+' : ''}${current.change.toLocaleString('da-DK', { maximumFractionDigits: 2 })}%`;
      quote.append(price, change);
    } else {
      const unavailable = document.createElement('span');
      unavailable.className = 'stock-unavailable';
      unavailable.textContent = 'Kurs ikke tilgængelig';
      quote.append(unavailable);
    }

    const link = document.createElement('a');
    link.className = 'stock-link';
    link.href = stock.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `Se ${stock.name} hos Yahoo Finance`);
    link.textContent = '↗';
    row.append(identity, quote, link);
    stockList.append(row);
  });
}

stockTabs.forEach((tab) => tab.addEventListener('click', () => renderStocks(tab.dataset.stockGroup)));

async function loadStockQuote(stock) {
  const endpoint = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(stock.symbol)}?range=1d&interval=1d`;
  const response = await fetch(`https://proxy.cors.dev/${endpoint}`, { cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw new Error('Quote unavailable');
  const payload = await response.json();
  const result = payload.chart?.result?.[0];
  const meta = result?.meta;
  const price = meta?.regularMarketPrice;
  const previous = meta?.chartPreviousClose ?? meta?.previousClose;
  if (typeof price !== 'number' || typeof previous !== 'number' || previous === 0) throw new Error('Quote unavailable');
  stockQuotes.set(stock.symbol, {
    price,
    currency: meta.currency,
    change: ((price - previous) / previous) * 100,
  });
}

renderStocks('technology');
Promise.allSettled(stocks.map(loadStockQuote)).then((results) => {
  const available = results.filter((result) => result.status === 'fulfilled').length;
  if (stocksStatus) {
    stocksStatus.lastChild.textContent = available
      ? ` ${available} af ${stocks.length} kurser`
      : ' Kurser utilgængelige';
    stocksStatus.classList.toggle('has-error', available === 0);
  }
  renderStocks(stockTabs.find((tab) => tab.classList.contains('is-active'))?.dataset.stockGroup ?? 'technology');
});

