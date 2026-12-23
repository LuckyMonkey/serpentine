import { build } from 'esbuild';
await build({
  entryPoints: { demo: 'demo.js', 'fridge-homepage': 'integrations/fridge-homepage.js', 'fridge-homepage-ui2': 'integrations/fridge-homepage-ui2.js', 'fridge-homepage-ui3': 'integrations/fridge-homepage-ui3.js' },
  bundle: true, format: 'iife', platform: 'browser',
  target: ['chrome118', 'firefox118', 'safari17'],
  outdir: 'dist', minify: true,
});
