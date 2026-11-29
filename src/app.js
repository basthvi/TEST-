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
