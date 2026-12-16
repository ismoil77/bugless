#!/usr/bin/env node
// Builds site/demo.html: the run page plus a stand-in for the server, as one file you can open or share.
//   node site/build-demo.js
const fs = require('fs');
const path = require('path');
const here = __dirname;
// The page's styles and scripts in page/ go in inline, so the demo stays one file.
const pageDir = path.join(here, '..', 'skills', 'bugless');
const inline = (f) => fs.readFileSync(path.join(pageDir, 'page', f), 'utf8');
const page = fs.readFileSync(path.join(pageDir, 'page.html'), 'utf8')
  .replace(/<link rel="stylesheet" href="page\/([a-z0-9-]+\.css)">/g, (_, f) => '<style>\n' + inline(f) + '</style>')
  .replace(/<script src="page\/([a-z0-9-]+\.js)"><\/script>/g, (_, f) => '<script>\n' + inline(f) + '</script>');
const steps = JSON.parse(fs.readFileSync(path.join(here, 'demo-steps.json'), 'utf8'));
const files = {};
for (const st of steps.scenarios.flatMap((s) => s.steps)) {
  for (const f of [...(st.images || []), ...(st.previous?.media || [])]) {
    files['files/' + f] = 'data:image/png;base64,' + fs.readFileSync(path.join(here, f)).toString('base64');
  }
}
const data = `<script>window.BUGLESS_DEMO = ${JSON.stringify({ steps, files }).replace(/</g, '\\u003c')};</script>\n`;
const shim = `<script>\n${fs.readFileSync(path.join(here, 'demo-shim.js'), 'utf8')}</script>\n`;
const out = page.replace('<script>', () => data + shim + '<script>').replace(/<title>[^<]*<\/title>/, '<title>bugless — демо</title>');
fs.writeFileSync(path.join(here, 'demo.html'), out);
console.log('site/demo.html', (out.length / 1024).toFixed(0) + ' KB');
