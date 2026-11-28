import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { SITE } from './src/config.ts';
import { LOCALES, DEFAULT_LOCALE } from './src/i18n/index.ts';

export default defineConfig({
  // The deploy workflow sets SITE_URL and BASE_PATH to where GitHub Pages serves the site
  // (custom domain, or https://<user>.github.io/<repo>); locally they default to the production domain.
  site: process.env.SITE_URL || SITE.url,
  base: process.env.BASE_PATH || '/',
  integrations: [react()],
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    locales: [...LOCALES],
    routing: { prefixDefaultLocale: false },
  },
});
