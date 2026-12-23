// Redraws the home-screen icons from Pip. Usage: node tests/icon.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const { pipSvg } = await import('../js/pip.js'), root = path.join(__dirname, '..');
  const b = await chromium.launch(), p = await b.newPage({ reducedMotion: 'reduce' });
  for (const n of [180, 512]) {
    await p.setViewportSize({ width: n, height: n });
    await p.setContent(`<style>${fs.readFileSync(root + '/styles.css', 'utf8')} body{background:linear-gradient(#ffd866,#ffb58c);overflow:hidden;min-height:0} .pip{position:absolute;width:88%!important;left:6%;top:4%} .pip .juice{transform:translateY(105px)}</style>${pipSvg({ share: .6 })}`);
    await p.screenshot({ path: `${root}/icons/icon-${n}.png` });
  }
  await b.close();
})();
