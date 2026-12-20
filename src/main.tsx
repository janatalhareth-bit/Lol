import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {PublicCatalogView} from './components/PublicCatalogView.tsx';
import {PublicQuoteView} from './components/PublicQuoteView.tsx';
import './index.css';

if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      void reg.unregister();
    }
  });
}

const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
const sharedQuoteToken = params?.get('quote')?.trim() || null;
const publicCatalogId = params?.get('catalog')?.trim() || null;

createRoot(document.getElementById('root')!).render(
  sharedQuoteToken ? (
    <PublicQuoteView token={sharedQuoteToken} />
  ) : publicCatalogId ? (
    <PublicCatalogView ownerId={publicCatalogId} />
  ) : (
    <App />
  )
);
