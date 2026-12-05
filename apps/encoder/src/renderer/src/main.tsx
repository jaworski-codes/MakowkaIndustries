import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/base.css';
import './styles/map.css';
import './styles/points.css';
import './styles/alerts.css';
import './styles/broadcast.css';
import './styles/history.css';
import { applyTokens } from './styles/applyTokens';
import { App } from './App';

applyTokens(document.documentElement);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
