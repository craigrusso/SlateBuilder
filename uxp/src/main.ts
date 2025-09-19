import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';

declare const require: (module: string) => any;

const uxp = require('uxp');
const { entrypoints, storage } = uxp;

async function injectStyles(document: Document): Promise<void> {
  if (document.getElementById('slate-builder-styles')) {
    return;
  }

  try {
    const pluginFolder = await storage.localFileSystem.getPluginFolder();
    const cssEntry = await pluginFolder.getEntry('assets/ui.css');
    if (cssEntry && typeof cssEntry.read === 'function') {
      const cssText = await cssEntry.read();
      const styleElement = document.createElement('style');
      styleElement.id = 'slate-builder-styles';
      styleElement.textContent = cssText;
      document.head.appendChild(styleElement);
    }
  } catch (error) {
    console.warn('[Slate Builder] Failed to inject styles', error);
  }
}

interface PanelHost {
  node?: HTMLElement;
  panel?: HTMLElement & { menuLabel?: string; document?: Document };
  document?: Document;
}

entrypoints.setup({
  panels: {
    'slate-builder-panel': (host: PanelHost) => {
      const panelNode = host?.node ?? host?.panel ?? null;
      const panelDocument = host?.document
        ?? host?.panel?.document
        ?? panelNode?.ownerDocument
        ?? (typeof document !== 'undefined' ? document : null);

      if (!panelDocument) {
        throw new Error('Unable to locate panel document for Slate Builder');
      }

      const root = panelDocument.createElement('div');
      root.id = 'slate-builder-root';
      root.style.width = '100%';
      root.style.height = '100%';
      root.style.overflow = 'auto';

      if (host?.panel?.menuLabel) {
        host.panel.menuLabel = 'Slate Builder';
      }

      const mountTarget = panelNode && 'appendChild' in panelNode
        ? panelNode
        : panelDocument.body;

      mountTarget.appendChild(root);

      injectStyles(panelDocument).catch(console.warn);

      const reactRoot = createRoot(root);
      reactRoot.render(React.createElement(App));

      return {
        show: () => {
          console.log('Slate Builder panel shown');
        },

        hide: () => {
          console.log('Slate Builder panel hidden');
        },

        destroy: () => {
          reactRoot.unmount();
          root.remove();
        },
      };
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

const runtimeProcess: typeof process | undefined = (typeof process !== 'undefined' ? process : undefined);

if (runtimeProcess && typeof runtimeProcess.on === 'function') {
  runtimeProcess.on('uncaughtException', (error: Error) => {
    handleError(error, 'Uncaught Exception');
  });

  runtimeProcess.on('unhandledRejection', (reason: any) => {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    handleError(error, 'Unhandled Promise Rejection');
  });
} else {
  const globalScope: any = typeof globalThis !== 'undefined'
    ? globalThis
    : typeof self !== 'undefined'
      ? self
      : undefined;

  globalScope?.addEventListener?.('error', (event: ErrorEvent) => {
    handleError(event.error ?? new Error(event.message), 'Global Error');
  });

  globalScope?.addEventListener?.('unhandledrejection', (event: PromiseRejectionEvent) => {
    const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
    handleError(error, 'Unhandled Promise Rejection');
  });
}

export { showToast, handleError };
