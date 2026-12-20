const deadline = Date.parse(document.querySelector('#deadline time').dateTime);
const digits = document.querySelectorAll('[role="timer"] strong');

function updateCountdown() {
  const remaining = deadline - Date.now();
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const values = [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60
  ];
  digits.forEach((digit, index) => {
    const value = String(values[index]).padStart(2, '0');
    if (digit.textContent !== value) digit.textContent = value;
  });
  if (remaining > 0) setTimeout(updateCountdown, remaining % 1000 || 1000);
}

updateCountdown();
