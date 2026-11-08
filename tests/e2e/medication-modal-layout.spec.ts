import { test, expect } from '@playwright/test';

test.use({ channel: 'msedge' });

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 640 }]) {
  test(`medication dialog stays within viewport and scrolls at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const base = process.env.E2E_BASE_URL || 'http://localhost:5199';
    const html = `<html><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head><body>
      <div id="fixture-root"></div><script type="module">
      import RefreshRuntime from '/@react-refresh';
      RefreshRuntime.injectIntoGlobalHook(window); window.$RefreshReg$ = () => {}; window.$RefreshSig$ = () => type => type; window.__vite_plugin_react_preamble_installed__ = true;
      await import('/src/index.css');
      const {default: React} = await import('/node_modules/.vite/deps/react.js');
      const {default: ReactDOM} = await import('/node_modules/.vite/deps/react-dom_client.js');
      const {default: Form} = await import('/src/components/MedicationFormModal.tsx');
      const {DEFAULT_PREFERENCES} = await import('/supabase/functions/_shared/intelligence/schema.ts');
      function Fixture() {
        const [open, setOpen] = React.useState(false);
        return React.createElement('main', {style:{paddingTop:1000, minHeight:2500}},
          React.createElement('section', {className:'animate-fade-up', style:{maxWidth:720, margin:'auto'}},
            React.createElement('button', {onClick:()=>setOpen(true)}, 'Open medication form'),
            open && React.createElement(Form, {medication:null, prefill:null,
              intelligence:{ready:true,bundles:new Map(),preferences:DEFAULT_PREFERENCES,savePreferences:async()=>{}},
              onClose:()=>setOpen(false), onSave:async()=>{}})));
      }
      ReactDOM.createRoot(document.getElementById('fixture-root')).render(React.createElement(Fixture));
      </script></body></html>`;
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/__modal-layout') return route.fulfill({ contentType: 'text/html', body: html });
      return url.origin === new URL(base).origin ? route.continue() : route.abort();
    });
    await page.goto(`${base}/__modal-layout`);
    await page.evaluate(() => window.scrollTo(0, 800));
    await page.getByRole('button', { name: 'Open medication form' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add Medication' });
    await expect(dialog).toBeVisible();
    // Wait for entrance motion before measuring the viewport bounds.
    await dialog.evaluate(async element => {
      await Promise.all(element.getAnimations().map(animation => animation.finished));
    });
    const box = await dialog.boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
    const save = page.getByRole('button', { name: 'Add to cabinet', exact: true });
    await expect(save).toBeInViewport({ ratio: 1 });
    const scrollBody = dialog.locator('.overflow-y-auto');
    expect(await scrollBody.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await scrollBody.evaluate(el => { el.scrollTop = el.scrollHeight; });
    expect(await scrollBody.evaluate(el => Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop))).toBeLessThan(2);
    await expect(dialog.getByRole('button', { name: 'Add a time', exact: true })).toBeInViewport();
    await expect(save).toBeInViewport({ ratio: 1 });
    // A keyboard or zoom can shrink/pan the visual viewport without resizing
    // the layout viewport. Simulate those browser events while the form is open.
    const visibleHeight = Math.floor(viewport.height * 0.65);
    await page.evaluate(height => {
      const visible = window.visualViewport!;
      Object.defineProperty(visible, 'height', { configurable: true, value: height });
      Object.defineProperty(visible, 'offsetTop', { configurable: true, value: 24 });
      visible.dispatchEvent(new Event('resize'));
      visible.dispatchEvent(new Event('scroll'));
    }, visibleHeight);
    await expect.poll(async () => {
      const bounds = await dialog.boundingBox();
      return bounds!.y >= 24 && bounds!.y + bounds!.height <= visibleHeight + 24;
    }).toBe(true);
    const saveBounds = await save.boundingBox();
    expect(saveBounds!.y + saveBounds!.height).toBeLessThanOrEqual(visibleHeight + 24);
    await scrollBody.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(dialog.getByRole('button', { name: 'Add a time', exact: true })).toBeInViewport();
    // Clicking the visible footer submits even when the form starts offscreen.
    await save.click();
    await expect(page.locator('#med-name')).toBeFocused();
    await expect(page.locator('#med-name')).toBeInViewport();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  });
}
