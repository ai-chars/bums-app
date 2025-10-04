import { buildScript, buildStyle, buildAsset, imports } from "@ments/web";
import dedent from 'dedent';
import { getServerData, MeasureFunction } from '../utils';

const subpathImports = ['react-dom/client', 'react/jsx-dev-runtime', 'wouter/use-browser-location'];

const importMaps = `
    <script type="importmap">
    ${JSON.stringify(await imports(subpathImports))}
    </script>
`;
const geistFontPath = await buildAsset(Bun.file('./assets/Geist-VariableFont_wght.ttf'));
const calistogaFontPath = await buildAsset(Bun.file('./assets/Calistoga-Regular.ttf'));

const stylesVirtualPath = await buildStyle('index.css');
const logoPath = await buildAsset(Bun.file('./assets/logo.png'));

export async function handleSpaRequest(req: Request, measure: MeasureFunction) {
  const serverData = await getServerData(req, logoPath);

  // Handle all SPA routes: /, /create, /agent/:id, /chat/:id
  return dedent`
    <!DOCTYPE html>
    <html>
      <head>
        ${importMaps}
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>aichars.fun - AI Character Chat Platform</title>
        <link rel="icon" type="image/png" href="${logoPath}">
        <link rel="stylesheet" href="${stylesVirtualPath}" >
        <style>
          @font-face {
            font-family: Geist;
            font-display: swap;
            src: url("${geistFontPath}") format("woff2");
          }

          @font-face {
            font-family: Calistoga;
            font-display: swap;
            src: url("${calistogaFontPath}") format("woff2");
          }

          html, body, #root {
            font-family: var(--font-sans);
            background-color: #f8fafc; /* bg-slate-50 */
            height: 100%;
          }

          /* Custom scrollbar styles */
          ::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }
          ::-webkit-scrollbar-track {
            background: #e2e8f0;
            border-radius: 4px;
          }
          ::-webkit-scrollbar-thumb {
            background: #a0aec0;
            border-radius: 4px;
            transition: background 0.2s;
          }
          ::-webkit-scrollbar-thumb:hover {
            background: #718096;
          }
          /* Firefox scrollbar */
          * {
            scrollbar-width: thin;
            scrollbar-color: rgba(55, 65, 81, 0.8) rgba(17, 24, 39, 0.5);
          }
          .typing-indicator {
            opacity: 0.7;
            font-style: italic;
          }

          /* Main content transition */
          ::view-transition-old(main-content),
          ::view-transition-new(main-content) {
            animation-duration: 0.3s;
          }
          ::view-transition-old(main-content) {
            animation: fade-out 0.3s ease;
          }

          ::view-transition-new(main-content) {
            animation: fade-in 0.3s ease;
          }

          /* Sidebar should not transition */
          ::view-transition-old(sidebar),
          ::view-transition-new(sidebar) {
            animation: none;
          }

          /* Personality image transitions */

          ::view-transition-old(personality-image),
          ::view-transition-new(personality-image) {
            animation: none;
          }

          .vt-name-personality-image {
            view-transition-name: personality-image;
          }
          .vt-name-main-content {
            view-transition-name: main-content;
          }
          .vt-name-sidebar {
            view-transition-name: sidebar;
          }
        </style>
      </head>
      <body>
        <div id="root"></div>
        <script>
          window.SERVER_DATA = ${JSON.stringify(serverData)};
        </script>
        <script src="${await buildScript('./App.client.tsx')}" type="module"></script>
      </body>
    </html>
    `;
}




