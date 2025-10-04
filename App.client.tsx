// Global type definitions
/// <reference path="./types/global.d.ts" />

import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './components/App.tsx';

// Ensure we're in dark mode for the design
document.documentElement.classList.add('dark');

// Initialize the React app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container!);
  root.render(<App />);
} else {
  console.error('Root element not found');
}

// Add some global styles
const style = document.createElement('style');
style.textContent = `
  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    padding: 0;
    font-family: 'Inter', system-ui, -apple-system, sans-serif;
    background: #000;
    color: #fff;
    overflow-x: hidden;
  }

  #root {
    min-height: 100vh;
    background: linear-gradient(135deg, #1f2937 0%, #000 50%, #1f2937 100%);
  }

  .line-clamp-2 {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

 @keyframes bounce {
  0%, 100% {
    transform: translateY(-25%);
    animation-timing-function: cubic-bezier(0.8, 0, 1, 1);
  }
  50% {
    transform: translateY(0);
    animation-timing-function: cubic-bezier(0, 0, 0.2, 1);
  }
}
`;
document.head.appendChild(style);

console.log('🎭 ments client initialized');





