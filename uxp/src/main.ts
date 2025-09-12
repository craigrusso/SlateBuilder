import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import './assets/ui.css';

declare const require: (module: string) => any;

const { entrypoints } = require('uxp');

entrypoints.setup({
  panels: {
    'slate-builder-panel': {
      menuLabel: 'Slate Builder',
      create: (document: Document) => {
        const root = document.createElement('div');
        root.id = 'slate-builder-root';
        root.style.width = '100%';
        root.style.height = '100%';
        root.style.overflow = 'auto';

        document.body.appendChild(root);

        const reactRoot = ReactDOM.createRoot(root);
        reactRoot.render(React.createElement(App));

        return root;
      },

      show: (panel: HTMLElement) => {
        console.log('Slate Builder panel shown');
      },

      hide: (panel: HTMLElement) => {
        console.log('Slate Builder panel hidden');
      },

      destroy: (panel: HTMLElement) => {
        const reactRoot = ReactDOM.createRoot(panel);
        reactRoot.unmount();
      },
    },
  },
});

function showToast(message: string, type: 'info' | 'error' | 'success' = 'info'): void {
  try {
    const { shell } = require('uxp');
    shell.showNotification({
      title: 'Slate Builder',
      body: message,
      type,
    });
  } catch (error) {
    console.log(`Toast: ${message}`);
  }
}

function handleError(error: Error, context: string): void {
  console.error(`${context}:`, error);
  showToast(`${context}: ${error.message}`, 'error');
}

process.on('uncaughtException', (error: Error) => {
  handleError(error, 'Uncaught Exception');
});

process.on('unhandledRejection', (reason: any) => {
  const error = reason instanceof Error ? reason : new Error(String(reason));
  handleError(error, 'Unhandled Promise Rejection');
});

export { showToast, handleError };