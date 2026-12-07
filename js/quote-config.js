/* Public browser form settings only. Account CAPTCHA secrets never belong here. */
(function (root) {
  'use strict';
  const config = Object.freeze({ endpoint: 'https://formspree.io/f/xqeydkya', sitekey: '6Lfw10EuAAAAAK_OjNACvUAWQujt0na6g3QCtjLZ', thankYouUrl: '/thank-you.html', timeoutMs: 15000 });
  if (typeof module === 'object' && module.exports) module.exports = config;
  else root.DivineQuoteConfig = config;
})(globalThis);
