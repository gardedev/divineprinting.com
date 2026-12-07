'use strict';

function recaptchaSdk(url) {
  const callback = JSON.stringify(url.searchParams.get('onload'));
  return `
    window.mockCaptcha = {
      token: '',
      resets: 0,
      solve(token) { this.token = token; this.options.callback(); },
      expire() { this.options['expired-callback'](); },
      fail() { this.options['error-callback'](); }
    };
    window.grecaptcha = {
      render(container, options) {
        window.mockCaptcha.options = options;
        const iframe = document.createElement('iframe');
        iframe.title = 'Mock reCAPTCHA';
        iframe.width = '164';
        iframe.height = '144';
        container.append(iframe);
        return 0;
      },
      getResponse() {
        if (window.mockCaptcha.throwOnRead) throw new Error('Mock widget failure');
        return window.mockCaptcha.token;
      },
      reset() { window.mockCaptcha.token = ''; window.mockCaptcha.resets++; }
    };
    window[${callback}]();
  `;
}

module.exports = { recaptchaSdk };
