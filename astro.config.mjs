import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { SITE } from './src/config.ts';
import { LOCALES, DEFAULT_LOCALE } from './src/i18n/index.ts';

export default defineConfig({
  site: SITE.url,
  integrations: [react()],
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    locales: [...LOCALES],
    routing: { prefixDefaultLocale: false },
  },
});
