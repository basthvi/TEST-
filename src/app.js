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
  { symbol: 'DKIGI.CO', name: 'Danske Invest Global Indeks', exchange: 'Nasdaq Copenhagen · ISIN DK0010263052', group: 'denmark', url: 'https://finance.yahoo.com/quote/DKIGI.CO/' },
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

const portfolioForm = document.querySelector('#portfolio-search-form');
const portfolioSearch = document.querySelector('#portfolio-search');
const searchResults = document.querySelector('#portfolio-search-results');
const portfolioHoldings = document.querySelector('#portfolio-holdings');
const portfolioSummary = document.querySelector('#portfolio-summary');
const portfolioCount = document.querySelector('#portfolio-count');
const portfolioStorageKey = 'morgenbrief-portfolio-v2';
const legacyPortfolioStorageKey = 'morgenbrief-portfolio-v1';
const defaultFund = {
  symbol: 'DKIGI.CO',
  name: 'Danske Invest Global Indeks, klasse DKK d',
  exchange: 'Nasdaq Copenhagen',
  isin: 'DK0010263052',
  quoteType: 'MUTUALFUND',
  url: 'https://finance.yahoo.com/quote/DKIGI.CO/',
};
let portfolio = loadPortfolio();
let searchTimer;
let searchRequest = 0;
const historyCache = new Map();
const historicalPrices = new Map();
const todayInCopenhagen = new Intl.DateTimeFormat('en-CA', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());

function loadPortfolio() {
  try {
    const saved = localStorage.getItem(portfolioStorageKey);
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter((item) =>
        typeof item.symbol === 'string' && Array.isArray(item.lots),
      ) : [];
    }
    const legacy = JSON.parse(localStorage.getItem(legacyPortfolioStorageKey) ?? '[]');
    return Array.isArray(legacy) ? legacy.filter((item) => typeof item.symbol === 'string').map((item) => ({
      ...item,
      lots: [{
        date: '',
        units: Number(item.units) || 0,
        legacyCost: Number(item.costTotal) || 0,
      }],
    })) : [];
  } catch {
    return [];
  }
}

function savePortfolio() {
  try {
    localStorage.setItem(portfolioStorageKey, JSON.stringify(portfolio));
  } catch {
    // Keep the page usable if browser storage is disabled.
  }
}

function localHistoryDate(timestamp, exchangeTimeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: exchangeTimeZone || timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(timestamp * 1000));
}

function getHistoricalPrice(item, date) {
  const cacheKey = `${item.symbol}:${date}`;
  if (historyCache.has(cacheKey)) return historyCache.get(cacheKey);

  const request = (async () => {
    const selectedDay = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(selectedDay.getTime()) || date > todayInCopenhagen) return null;
    const period1 = Math.floor((selectedDay.getTime() - 8 * 24 * 60 * 60 * 1000) / 1000);
    const period2 = Math.floor((selectedDay.getTime() + 2 * 24 * 60 * 60 * 1000) / 1000);
    const endpoint = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(item.symbol)}?period1=${period1}&period2=${period2}&interval=1d&events=history`;
    const response = await fetch(`https://proxy.cors.dev/${endpoint}`, { cache: 'no-store', credentials: 'omit' });
    if (!response.ok) throw new Error('Historical price unavailable');
    const payload = await response.json();
    const result = payload.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const exchangeTimeZone = result?.meta?.exchangeTimezoneName;
    const bars = timestamps.map((timestamp, index) => ({
      date: localHistoryDate(timestamp, exchangeTimeZone),
      price: closes[index],
    })).filter((bar) => typeof bar.price === 'number' && bar.date <= date);
    if (!bars.length) return null;
    const nearest = bars[bars.length - 1];
    const gapDays = (selectedDay.getTime() - new Date(`${nearest.date}T00:00:00Z`).getTime()) / (24 * 60 * 60 * 1000);
    if (gapDays > 7) return null;
    return { ...nearest, currency: result?.meta?.currency };
  })();

  historyCache.set(cacheKey, request);
  return request;
}

function showHistoricalPrices(item) {
  const requests = item.lots
    .filter((lot) => lot.date && Number(lot.units) > 0)
    .map(async (lot) => {
      const price = await getHistoricalPrice(item, lot.date).catch(() => null);
      historicalPrices.set(`${item.symbol}:${lot.date}`, price);
    });
  return Promise.allSettled(requests);
}

function renderPortfolio() {
  portfolioHoldings.replaceChildren();
  portfolioCount.textContent = `${portfolio.length} ${portfolio.length === 1 ? 'position' : 'positioner'}`;
  portfolioSummary.textContent = 'Historisk kurs bruges på købsdatoen. Weekend og helligdage bruger seneste foregående handelsdag.';

  if (!portfolio.length) {
    const empty = document.createElement('p');
    empty.className = 'portfolio-empty';
    empty.textContent = 'Søg efter en aktie eller fond for at tilføje din første position.';
    portfolioHoldings.append(empty);
    return;
  }

  portfolio.forEach((item, positionIndex) => {
    const row = document.createElement('article');
    row.className = 'holding';
    const header = document.createElement('div');
    header.className = 'holding-header';
    const identity = document.createElement('div');
    identity.className = 'holding-identity';
    const name = document.createElement('strong');
    name.textContent = item.name;
    const symbol = document.createElement('span');
    symbol.textContent = item.isin ? `${item.symbol} · ISIN ${item.isin}` : item.symbol;
    identity.append(name, symbol);
    const remove = document.createElement('button');
    remove.className = 'holding-remove';
    remove.type = 'button';
    remove.textContent = 'Fjern';
    remove.setAttribute('aria-label', `Fjern ${item.name} fra porteføljen`);
    remove.addEventListener('click', () => {
      portfolio.splice(positionIndex, 1);
      savePortfolio();
      renderPortfolio();
    });
    header.append(identity, remove);

    const lots = Array.isArray(item.lots) ? item.lots : [];
    let computedCost = 0;
    let hasUnpricedLot = false;
    const currency = stockQuotes.get(item.symbol)?.currency ?? historicalPrices.get(`${item.symbol}:${lots.find((lot) => lot.date)?.date ?? ''}`)?.currency;
    lots.forEach((lot, lotIndex) => {
      const lotRow = document.createElement('div');
      lotRow.className = 'holding-lot';
      const dateLabel = document.createElement('label');
      dateLabel.textContent = 'Købsdato';
      const dateInput = document.createElement('input');
      dateInput.type = 'date';
      dateInput.max = todayInCopenhagen;
      dateInput.value = lot.date ?? '';
      dateInput.setAttribute('aria-label', `Købsdato for ${item.name}, køb ${lotIndex + 1}`);
      dateLabel.append(dateInput);

      const unitsLabel = document.createElement('label');
      unitsLabel.textContent = 'Antal styk';
      const unitsInput = document.createElement('input');
      unitsInput.type = 'number';
      unitsInput.min = '0';
      unitsInput.step = 'any';
      unitsInput.inputMode = 'decimal';
      unitsInput.value = lot.units ?? 0;
      unitsInput.setAttribute('aria-label', `Antal styk af ${item.name}, køb ${lotIndex + 1}`);
      unitsLabel.append(unitsInput);

      const saveLot = () => {
        const current = portfolio[positionIndex]?.lots?.[lotIndex];
        if (!current) return;
        const units = Number(unitsInput.value);
        const date = dateInput.value;
        if (!Number.isFinite(units) || units < 0 || date > todayInCopenhagen) return;
        current.date = date;
        current.units = units;
        delete current.legacyCost;
        savePortfolio();
        renderPortfolio();
        if (date && units > 0) {
          showHistoricalPrices(portfolio[positionIndex]).then(renderPortfolio);
        }
      };
      dateInput.addEventListener('change', saveLot);
      unitsInput.addEventListener('change', saveLot);

      const removeLot = document.createElement('button');
      removeLot.type = 'button';
      removeLot.className = 'holding-remove lot-remove';
      removeLot.textContent = 'Fjern køb';
      removeLot.setAttribute('aria-label', `Fjern køb ${lotIndex + 1} af ${item.name}`);
      removeLot.addEventListener('click', () => {
        portfolio[positionIndex].lots.splice(lotIndex, 1);
        savePortfolio();
        renderPortfolio();
      });
      lotRow.append(dateLabel, unitsLabel, removeLot);

      const priceLine = document.createElement('p');
      priceLine.className = 'holding-market-value';
      const legacyCost = Number(lot.legacyCost);
      if (!lot.date && legacyCost > 0) {
        priceLine.textContent = `Tidligere indtastet købsbeløb: ${formatStockPrice(legacyCost, 'DKK')} · tilføj en dato for at beregne kursen`;
      } else if (!lot.date) {
        priceLine.textContent = 'Vælg købsdato for at hente historisk kurs.';
      } else {
        const historical = historicalPrices.get(`${item.symbol}:${lot.date}`);
        if (historical && Number(lot.units) > 0) {
          const cost = historical.price * Number(lot.units);
          computedCost += cost;
          priceLine.textContent = `Kurs ${historical.date}: ${formatStockPrice(historical.price, historical.currency)} · Købsværdi: ${formatStockPrice(cost, historical.currency)}`;
        } else if (historical === null) {
          hasUnpricedLot = true;
          priceLine.textContent = 'Historisk kurs kunne ikke findes for denne dato.';
        } else {
          hasUnpricedLot = true;
          priceLine.textContent = 'Henter historisk kurs…';
        }
      }
      row.append(lotRow, priceLine);
    });

    const addLot = document.createElement('button');
    addLot.type = 'button';
    addLot.className = 'holding-add-lot';
    addLot.textContent = '+ Tilføj køb';
    addLot.addEventListener('click', () => {
      portfolio[positionIndex].lots.push({ date: '', units: 0 });
      savePortfolio();
      renderPortfolio();
    });
    row.prepend(header);
    row.append(addLot);

    if (lots.length && !hasUnpricedLot && lots.some((lot) => lot.date && Number(lot.units) > 0)) {
      const total = document.createElement('p');
      total.className = 'holding-total';
      total.textContent = `Samlet købsbeløb: ${formatStockPrice(computedCost, currency)}`;
      row.append(total);
    }

    const marketQuote = stockQuotes.get(item.symbol);
    const totalUnits = lots.reduce((sum, lot) => sum + Number(lot.units || 0), 0);
    if (marketQuote && totalUnits > 0) {
      const marketValue = document.createElement('p');
      marketValue.className = 'holding-current-value';
      marketValue.textContent = `Værdi efter seneste kurs: ${formatStockPrice(marketQuote.price * totalUnits, marketQuote.currency)}`;
      row.append(marketValue);
    }
    portfolioHoldings.append(row);
  });
}

function renderSearchResults(items, message = '') {
  searchResults.replaceChildren();
  if (!items.length) {
    if (message) {
      const empty = document.createElement('p');
      empty.className = 'portfolio-empty';
      empty.textContent = message;
      searchResults.append(empty);
    }
    return;
  }
  items.slice(0, 8).forEach((item) => {
    const row = document.createElement('div');
    row.className = 'search-result';
    row.setAttribute('role', 'option');
    const textBlock = document.createElement('span');
    textBlock.className = 'search-result-text';
    const name = document.createElement('strong');
    name.textContent = item.name;
    const detail = document.createElement('span');
    detail.textContent = [item.symbol, item.exchange, item.isin ? `ISIN ${item.isin}` : ''].filter(Boolean).join(' · ');
    textBlock.append(name, detail);
    const add = document.createElement('button');
    add.type = 'button';
    add.textContent = portfolio.some((holding) => holding.symbol === item.symbol) ? 'Tilføjet' : 'Tilføj';
    add.disabled = portfolio.some((holding) => holding.symbol === item.symbol);
    add.addEventListener('click', () => {
      if (portfolio.some((holding) => holding.symbol === item.symbol)) return;
      portfolio.push({ ...item, lots: [{ date: '', units: 0 }] });
      savePortfolio();
      renderPortfolio();
      add.textContent = 'Tilføjet';
      add.disabled = true;
      loadStockQuote(item).catch(() => {}).then(() => {
        renderPortfolio();
        renderStocks(stockTabs.find((tab) => tab.classList.contains('is-active'))?.dataset.stockGroup ?? 'technology');
      });
    });
    row.append(textBlock, add);
    searchResults.append(row);
  });
}

async function searchPortfolioSymbols(query) {
  const trimmed = query.trim();
  const requestId = ++searchRequest;
  if (trimmed.length < 2) {
    renderSearchResults([], '');
    return;
  }
  const localMatches = /global|dkigi|dk0010263052/i.test(trimmed) ? [defaultFund] : [];
  renderSearchResults(localMatches);
  try {
    const searchUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(trimmed)}&quotesCount=8&newsCount=0`;
    const response = await fetch(`https://proxy.cors.dev/${searchUrl}`, { cache: 'no-store', credentials: 'omit' });
    if (!response.ok) throw new Error('Søgningen kunne ikke gennemføres');
    const payload = await response.json();
    const matches = (payload.quotes ?? [])
      .filter((quote) => ['EQUITY', 'ETF', 'MUTUALFUND'].includes(quote.quoteType) && quote.symbol)
      .map((quote) => ({
        symbol: quote.symbol,
        name: quote.longname ?? quote.shortname ?? quote.symbol,
        exchange: quote.exchDisp ?? quote.exchange ?? '',
        quoteType: quote.quoteType,
        url: `https://finance.yahoo.com/quote/${encodeURIComponent(quote.symbol)}/`,
      }));
    if (requestId !== searchRequest) return;
    const combined = [...localMatches, ...matches.filter((item) => !localMatches.some((known) => known.symbol === item.symbol))];
    renderSearchResults(combined, combined.length ? '' : 'Ingen aktier eller fonde fundet.');
  } catch {
    if (requestId !== searchRequest) return;
    renderSearchResults(localMatches, localMatches.length ? '' : 'Søgningen er midlertidigt utilgængelig. Prøv igen senere.');
  }
}

portfolioForm.addEventListener('submit', (event) => {
  event.preventDefault();
  window.clearTimeout(searchTimer);
  searchPortfolioSymbols(portfolioSearch.value);
});
portfolioSearch.addEventListener('input', () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => searchPortfolioSymbols(portfolioSearch.value), 350);
});
renderPortfolio();
portfolio.forEach((item) => {
  showHistoricalPrices(item).then(renderPortfolio);
  loadStockQuote(item).catch(() => {}).then(renderPortfolio);
});
