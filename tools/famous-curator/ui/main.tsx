import '../../../packages/shared/src/styles/global.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Root from './components/Root/Root';
import { ApiProvider } from './apiContext';

/**
 * Curator React entry.  Wraps App in <ApiProvider> with the default
 * (real-fetch) API.  Tests render <ApiProvider value={fakeApi}><Root />
 * </ApiProvider> directly without touching this file.
 */
const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('root element missing');
createRoot(rootEl).render(
  <StrictMode>
    <ApiProvider>
      <Root />
    </ApiProvider>
  </StrictMode>,
);
