import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { useStore } from './store';
import { initAgro } from './agro/runtime';
import { requestPersistence } from './lib/storage';
import './index.css';

registerSW({ immediate: true });
initAgro(useStore);
void requestPersistence();
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><ErrorBoundary><App /></ErrorBoundary></React.StrictMode>);
