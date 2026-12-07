'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { buildStatic, isPublicAsset } = require('../scripts/build-static');
const root = path.resolve(__dirname, '..');
let temporary;
beforeEach(() => { temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'divine-static-')); });
afterEach(() => fs.rmSync(temporary, { recursive: true, force: true }));
function put(name, bytes = name) { const filename = path.join(temporary, name); fs.mkdirSync(path.dirname(filename), { recursive: true }); fs.writeFileSync(filename, bytes); }

test('publishes browser assets only, preserves bytes and removes stale artifacts', () => {
  const allowed = ['index.html', 'products/item.html', 'account/orders.html', 'admin/index.html', 'blog/index.html', 'checkout/success.html', 'cart.js', 'js/account-auth.js', 'products/tshirt-configurator.js', 'styles.css', 'images/nested/photo.jpg', 'fonts/inter/font.woff2', 'fonts/inter/OFL.txt', 'robots.txt', '_redirects'];
  const denied = ['send-quote.php', 'images/leak.php', 'fonts/secret.json', '.env', 'package.json', 'amplify.yml', 'generate_pages2.py', 'infrastructure/server/server.js', 'docs/index.html', 'node_modules/foo.js', 'images/.env', 'test-report/index.html'];
  [...allowed, ...denied].forEach(name => put(name, Buffer.from([0, 42, 255])));
  put('dist/send-quote.php', 'stale');
  expect(buildStatic(temporary, { mode: 'commerce' }).sort()).toEqual(allowed.sort());
  for (const name of allowed) expect(fs.readFileSync(path.join(temporary, 'dist', name))).toEqual(fs.readFileSync(path.join(temporary, name)));
  for (const name of denied) expect(fs.existsSync(path.join(temporary, 'dist', name))).toBe(false);
  expect(buildStatic(temporary, { mode: 'commerce' }).sort()).toEqual(allowed.sort());
});
test('refuses linked public assets and unsafe dist destinations', () => {
  put('index.html'); fs.symlinkSync(path.join(temporary, 'index.html'), path.join(temporary, 'cart.js'));
  expect(() => buildStatic(temporary, { mode: 'commerce' })).toThrow(/Symlink/);
  fs.unlinkSync(path.join(temporary, 'cart.js'));
  fs.symlinkSync(os.tmpdir(), path.join(temporary, 'dist'));
  expect(() => buildStatic(temporary, { mode: 'commerce' })).toThrow(/unsafe dist/);
});
test.each(['../index.html', 'images/../secret.png', '/index.html', 'images\\file.png', 'images/.hidden/file.png'])('rejects unsafe policy path %s', name => expect(isPublicAsset(name)).toBe(false));

function htmlFiles(directory, prefix = '') {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory() && ['products', 'account', 'admin', 'blog', 'checkout'].includes(relative)) return htmlFiles(path.join(directory, entry.name), relative);
    return entry.isFile() && /\.html$/.test(relative) && isPublicAsset(relative) ? [relative] : [];
  });
}
const storefront = htmlFiles(root);
const endpoint = 'https://formspree.io/f/xqeydkya';
function expectCaptchaForm(html) {
  expect(html).toContain(`action="${endpoint}" method="POST"`);
  expect(html.match(/<div data-form-captcha/g)).toHaveLength(1);
  expect(html.match(/src="[^"]*js\/form-captcha\.js"/g)).toHaveLength(1);
  expect(html).not.toMatch(/h-captcha|hcaptcha|send-quote\.php/i);
}
function contactRuntime(outcome) {
  const input = { email: 'fixture@example.invalid', message: 'test only' };
  const elements = {
    submitBtn: { disabled: false, textContent: 'Send' },
    contactForm: { action: endpoint, style: {}, fields: input },
    contactStatus: {},
    formSuccess: { style: {} }
  };
  class MockFormData {
    constructor(form) { this.values = { ...form.fields }; }
    set(key, value) { this.values[key] = value; }
  }
  const fetch = jest.fn(async () => {
    if (outcome === 'network') throw new Error('offline');
    const ok = outcome !== 'http';
    const result = outcome === 'http' || outcome === 'explicit-error' ? { errors: [{ message: 'Please retry' }] } : { ok: true };
    return { ok, status: outcome === 'no-content' ? 204 : ok ? 200 : 422, json: async () => result };
  });
  let token = outcome === 'captcha' ? '' : 'mock-token';
  const reset = jest.fn(() => { token = ''; });
  const attach = jest.fn((form, announce) => ({
    getResponse() {
      if (!token) announce('Please complete the CAPTCHA to continue.');
      return token;
    },
    reset
  }));
  const context = {
    document: { getElementById: id => elements[id], addEventListener: jest.fn() },
    FormData: MockFormData, fetch,
    window: { DivineFormCaptcha: { field: 'g-recaptcha-response', attach } }
  };
  const html = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');
  const script = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]).find(source => source.includes('async function submitContact('));
  vm.createContext(context);
  vm.runInContext(script, context);
  return { fetch, elements, reset, submit: () => context.submitContact({ preventDefault: jest.fn() }) };
}
test('all active storefront HTML is free of obsolete PHP and CAPTCHA dependencies', () => {
  const quotePages = storefront.filter(name => /id="quoteForm"/.test(fs.readFileSync(path.join(root, name), 'utf8')));
  expect(quotePages).toHaveLength(38);
  for (const filename of storefront) expect(fs.readFileSync(path.join(root, filename), 'utf8')).not.toMatch(/send-quote\.php|h-captcha|hcaptcha/i);
  for (const filename of [...quotePages, 'contact.html']) expectCaptchaForm(fs.readFileSync(path.join(root, filename), 'utf8'));
});
test.each(['captcha', 'success', 'no-content', 'http', 'explicit-error', 'network'])('contact Formspree %s uses only mocked requests', async outcome => {
  const { fetch, elements, reset, submit } = contactRuntime(outcome);
  await Promise.all([submit(), submit()]);
  if (outcome === 'captcha') {
    expect(fetch).not.toHaveBeenCalled();
    expect(elements.contactStatus.textContent).toMatch(/complete the CAPTCHA/);
    return;
  }
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe(endpoint);
  expect(options.method).toBe('POST');
  expect(options.headers.Accept).toBe('application/json');
  expect(options.body.values).toEqual({ email: 'fixture@example.invalid', message: 'test only', 'g-recaptcha-response': 'mock-token' });
  if (outcome === 'success' || outcome === 'no-content') {
    expect(elements.formSuccess.style.display).toBe('block');
    await submit();
    expect(fetch).toHaveBeenCalledTimes(1);
  } else {
    expect(elements.submitBtn.disabled).toBe(false);
    expect(elements.contactForm.style.display).not.toBe('none');
    expect(elements.contactForm.fields).toEqual({ email: 'fixture@example.invalid', message: 'test only' });
    expect(elements.contactStatus.textContent).toMatch(/Please retry|Your details have been kept/);
    expect(elements.formSuccess.style.display).not.toBe('block');
    expect(reset).toHaveBeenCalledTimes(1);
    await submit();
    expect(fetch).toHaveBeenCalledTimes(1);
  }
});
const renderScript = `import ast,json,sys
source=ast.parse(open(sys.argv[1]).read())
selected=[n for n in source.body if isinstance(n,ast.FunctionDef) or (isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ('PRODUCTS_EXTRA','NAV','TOPBAR') for t in n.targets))]
namespace={}
exec(compile(ast.Module(body=selected,type_ignores=[]),sys.argv[1],'exec'),namespace)
print(json.dumps([namespace['render_page'](p) for p in namespace['PRODUCTS_EXTRA']]))`;
test('isolated generator rendering uses the public shared CAPTCHA and quote submission', () => {
  const rendered = path.join(temporary, 'generated.json');
  const output = fs.openSync(rendered, 'w');
  try { execFileSync('python3', ['-c', renderScript, path.join(root, 'generate_pages2.py')], { stdio: ['ignore', output, 'inherit'] }); } finally { fs.closeSync(output); }
  const pages = JSON.parse(fs.readFileSync(rendered, 'utf8'));
  expect(pages.length).toBeGreaterThan(0);
  for (const html of pages) {
    expectCaptchaForm(html);
    expect(html).toContain('/js/vestment-quote.js');
  }
});
test('real artifact preserves every public route and existing local HTML/CSS asset reference', () => {
  // Work in a fixture, leaving the checkout and its existing dist untouched.
  for (const filename of storefront) put(filename, fs.readFileSync(path.join(root, filename)));
  const walk = (directory, prefix = '') => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory() && !['node_modules', '.git', 'dist'].includes(entry.name)) walk(path.join(directory, entry.name), relative);
      else if (entry.isFile() && isPublicAsset(relative)) put(relative, fs.readFileSync(path.join(root, relative)));
    }
  };
  walk(root);
  const published = new Set(buildStatic(temporary, { mode: 'commerce' }));
  for (const name of storefront) expect(published.has(name)).toBe(true);
  for (const name of published) {
    const artifact = fs.readFileSync(path.join(temporary, 'dist', name));
    const original = fs.readFileSync(path.join(root, name));
    if (/\.html$/i.test(name) && !name.startsWith('admin/')) {
      const withoutGtm = artifact.toString('utf8').replace(/\n<!-- Google Tag Manager(?: \(noscript\))? -->[\s\S]*?<!-- End Google Tag Manager(?: \(noscript\))? -->/g, '');
      expect(withoutGtm).toBe(require('../scripts/meta-tracking').addMetaTracking(original.toString('utf8')));
    } else expect(artifact.equals(original)).toBe(true);
    if (!/\.(html|css)$/.test(name)) continue;
    const text = fs.readFileSync(path.join(root, name), 'utf8');
    const references = [...text.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']|url\(\s*["']?([^\s)'"?]+)["']?\s*\)/gi)].map(match => match[1] || match[2]);
    for (const ref of references) {
      if (/^(?:[a-z]+:|\/\/|#)/i.test(ref)) continue;
      const clean = ref.split(/[?#]/)[0]; if (!clean) continue;
      const target = path.posix.normalize(clean.startsWith('/') ? clean.slice(1) : path.posix.join(path.posix.dirname(name), clean));
      const absolute = path.join(root, target);
      if (fs.existsSync(absolute) && fs.statSync(absolute).isFile()) expect(published.has(target)).toBe(true);
    }
  }
});
