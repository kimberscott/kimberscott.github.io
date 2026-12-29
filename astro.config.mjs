import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://kimberscott.github.io',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  // URLs from the previous (Jekyll) site.
  redirects: {
    '/about': '/',
    '/resume': '/cv/',
    '/research': '/publications/',
    '/teaching/2007-teaching-1': '/teaching/#cs1',
    '/teaching/2010-teaching-1': '/teaching/#yess-neuroscience',
    '/teaching/2011-teaching-1': '/teaching/#lead-neuroscience',
    '/teaching/2013-teaching-2': '/teaching/#baby-webcam',
    '/teaching/2014-fall-teaching-1': '/teaching/#neuroscience-of-morality',
    '/teaching/2015-spring-teaching-1': '/teaching/#try-this-at-home',
  },
});
