import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function renderBootError(message: string) {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  rootEl.textContent = '';

  const wrapper = document.createElement('div');
  wrapper.setAttribute(
    'style',
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#faf7fb;color:#171324;font-family:system-ui,-apple-system,sans-serif;'
  );

  const card = document.createElement('div');
  card.setAttribute(
    'style',
    'max-width:480px;width:100%;border:1px solid #e5dceb;border-radius:12px;background:#ffffff;padding:24px;box-sizing:border-box;'
  );

  const title = document.createElement('h1');
  title.textContent = 'Mini Match Admin could not start';
  title.setAttribute('style', 'font-size:18px;font-weight:600;margin:0 0 8px;');

  const body = document.createElement('p');
  body.textContent = message;
  body.setAttribute('style', 'font-size:13px;color:#4a435c;line-height:1.5;margin:0 0 16px;word-break:break-word;');

  const btn = document.createElement('button');
  btn.textContent = 'Reload page';
  btn.setAttribute(
    'style',
    'border:none;border-radius:8px;background:#d91b5c;color:#ffffff;padding:8px 16px;font-size:13px;font-weight:600;cursor:pointer;'
  );
  btn.onclick = () => window.location.reload();

  card.appendChild(title);
  card.appendChild(body);
  card.appendChild(btn);
  wrapper.appendChild(card);
  rootEl.appendChild(wrapper);
}

let mounted = false;

window.addEventListener('error', (event) => {
  if (!mounted) {
    renderBootError(event.message || 'A startup script error occurred.');
  }
});

window.addEventListener('unhandledrejection', (event) => {
  if (!mounted) {
    const reason = event.reason instanceof Error ? event.reason.message : String(event.reason || 'Unexpected promise rejection.');
    renderBootError(reason);
  }
});

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root mount element (#root) is missing from index.html.');
  }
  createRoot(rootEl).render(<App />);
  mounted = true;
} catch (err) {
  renderBootError(err instanceof Error ? err.message : 'Unable to mount Mini Match Admin.');
}
