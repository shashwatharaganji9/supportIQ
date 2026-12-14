/**
 * Purpose: Configures the Vite development server and production build.
 * Called by: Loaded automatically by Vite when frontend npm scripts run.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 4200, strictPort: true }
});
