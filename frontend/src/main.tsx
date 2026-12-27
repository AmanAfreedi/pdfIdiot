import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GlassSurfaceProvider } from '@/components/liquid-glass';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GlassSurfaceProvider surface="hybrid">
      <App />
    </GlassSurfaceProvider>
  </StrictMode>,
);
