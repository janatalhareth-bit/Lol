import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {PublicQuoteView} from './components/PublicQuoteView.tsx';
import './index.css';

if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      void reg.unregister();
    }
  });
}

const sharedQuoteToken =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('quote')?.trim() : null;

createRoot(document.getElementById('root')!).render(
  sharedQuoteToken ? <PublicQuoteView token={sharedQuoteToken} /> : <App />
);
