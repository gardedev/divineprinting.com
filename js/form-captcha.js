'use strict';

(function () {
  if (window.DivineFormCaptcha) return;
  const field = 'g-recaptcha-response';
  const sdkUrl = 'https://www.google.com/recaptcha/api.js';
  let sdkRequest;
  let loadAttempt = 0;

  function loadSdk() {
    if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha);
    if (sdkRequest) return sdkRequest;

    sdkRequest = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const callback = 'divineRecaptchaOnload' + ++loadAttempt;
      let settled = false;
      const timeout = setTimeout(() => finish(), 15000);
      function finish(api) {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        script.onerror = null;
        delete window[callback];
        if (api) {
          resolve(api);
        } else {
          script.remove();
          reject(new Error('reCAPTCHA did not load'));
        }
      }
      window[callback] = () => finish(window.grecaptcha?.render && window.grecaptcha);
      script.src = sdkUrl + '?onload=' + callback + '&render=explicit';
      script.async = true;
      script.onerror = () => finish();
      document.head.append(script);
    }).catch(error => {
      sdkRequest = undefined;
      throw error;
    });
    return sdkRequest;
  }

  function attach(form, announce) {
    const container = form.querySelector('[data-form-captcha]');
    let widgetId;
    let api;
    let loading;
    let expired = false;
    let widgetError = false;
    const expiredMessage = 'The CAPTCHA expired. Please complete it again.';
    const unavailableMessage = 'CAPTCHA is unavailable. Check your connection or privacy settings and try again. Your details have been kept.';

    function mount() {
      if (!container || loading) return;
      loading = loadSdk().then(sdk => {
        api = sdk;
        widgetId = api.render(container, {
          sitekey: window.DivineQuoteConfig.sitekey,
          size: 'compact',
          callback() {
            expired = false;
            widgetError = false;
            announce('CAPTCHA completed. You can send your request.');
          },
          'expired-callback'() {
            expired = true;
            announce(expiredMessage);
          },
          'error-callback'() {
            widgetError = true;
            announce(unavailableMessage);
          }
        });
      }).catch(() => announce(unavailableMessage)).finally(() => { loading = undefined; });
    }

    function reset() {
      try {
        if (widgetId !== undefined) api.reset(widgetId);
        expired = false;
        widgetError = false;
      } catch (_) {
        widgetError = true;
      }
    }

    mount();
    return {
      getResponse() {
        if (widgetId === undefined) {
          announce(container ? 'CAPTCHA is loading. Please complete it before submitting.' : unavailableMessage);
          mount();
          return '';
        }
        if (widgetError) {
          reset();
          announce('CAPTCHA could not be checked. Please try completing it again. Your details have been kept.');
          return '';
        }
        if (expired) {
          announce(expiredMessage);
          return '';
        }
        try {
          const token = api.getResponse(widgetId);
          if (!token) announce('Please complete the CAPTCHA to continue.');
          return token;
        } catch (_) {
          reset();
          announce('CAPTCHA could not be checked. Please try completing it again. Your details have been kept.');
          return '';
        }
      },
      reset
    };
  }

  window.DivineFormCaptcha = { attach, field };
})();
