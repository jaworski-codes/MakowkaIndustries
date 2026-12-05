import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles/fonts.css';
import './styles/global.css';
import { applyTokens } from './styles/applyTokens';
import { App } from './App';

applyTokens(document.documentElement);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
