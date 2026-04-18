import './styles/theme.scss';
import './i18n'; // bootstrap i18next before any component renders
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { BrandProvider } from './brand/BrandContext';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrandProvider>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </BrandProvider>
);
