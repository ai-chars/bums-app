import { serve, spa, buildAsset } from "@ments/web";
import path from 'path';
import { handleApiRequest } from "./routes/api";
import { initializeDerivedData } from "./db";
import { measure } from "@ments/utils";

// Check for required environment variables on startup
const requiredEnvVars = ['FAL_KEY', 'OPENAI_API_KEY'];
for (const v of requiredEnvVars) {
  if (!process.env[v]) {
    console.error(`❌ FATAL: Missing required environment variable: ${v}`);
    process.exit(1);
  }
}

// Initialize derived data on startup
initializeDerivedData();

const logoPath = await buildAsset(Bun.file("assets/logo.png"));

serve(async (req) => {
  return measure(async (measure) => {
    try {
      const url = new URL(req.url);
      const path = url.pathname;

      if (path.startsWith('/api/')) {
        const apiResponse = await handleApiRequest(req, measure);
        if (apiResponse) {
          return apiResponse;
        }
      }

      if (!path.includes('.') && !path.startsWith('/api/')) {
        try {
          return new Response(await spa({
            entrypoint: './App.client.tsx',
            stylePath: './index.css',
            title: "aichars.fun - AI Character Chat Platform",
            viewport: "width=device-width, initial-scale=1.0",
            meta: [
              { name: "description", content: "The best place to chat with AI characters." },
              { name: "author", content: "aichars.fun" }
            ],
            rebuild: true,
            serverData: {
              message: "Hello from aichars.fun!",
              timestamp: new Date().toISOString(),
              logoPath,
              ca: "0x12ab968400e5a7ac9c87eb589382d0a74f414444"
            }
          }), {
            headers: {
              'Content-Type': 'text/html',
              'Cache-Control': 'no-cache'
            }
          });
        } catch (error) {
          console.error('Frontend App Error:', error);
          return new Response(`<html><body><h1>Error: ${error.message}</h1></body></html>`, {
            headers: { 'Content-Type': 'text/html' }
          });
        }
      }

      return new Response('Not Found', { status: 404 });
    } catch (error) {
      console.error('====== GLOBAL UNHANDLED ERROR IN REQUEST ======', error);
      return new Response('Internal Server Error', { status: 500 });
    }
  }, `Request: ${req.method} ${new URL(req.url).pathname}`);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  // Don't exit, let the process continue
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

console.log(`🌐 aichars.fun server running on port 3000 with UAI integration 🚀`);
