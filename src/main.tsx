import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyStoredTheme } from './hooks/useTheme';

// Aplicar el tema guardado antes del primer render (antes solo se aplicaba al abrir Perfil)
applyStoredTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
