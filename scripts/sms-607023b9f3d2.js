(() => {
  'use strict';
  const box = document.getElementById('dp-text-choice');
  if (!box || !box.form || box.dataset.ready) return;
  const form = box.form;
  const phone = form.elements.namedItem('phone');
  const error = document.getElementById('dp-text-error');
  if (!phone || !error || !['contactForm','quoteForm'].includes(form.id)) return;
  const source = box.dataset.source;
  const excluded = new Set('242 246 264 268 284 345 441 473 649 658 664 721 758 767 784 809 829 849 868 869 876 800 833 844 855 866 877 888 900 555'.split(' '));
  function valid() {
    const match = /^(?:\+?1[ .-]?)?(?:\(([2-9]\d\d)\)|([2-9]\d\d))[ .-]?([2-9]\d\d)[ .-]?(\d{4})$/.exec(phone.value.trim());
    if (!match) return false;
    const area = match[1] || match[2];
    return !excluded.has(area) && !area.endsWith('11') && !match[3].endsWith('11') && !/^(\d)\1{9}$/.test(area + match[3] + match[4]);
  }
  let prior;
  function clear() {
    if (!prior) return;
    for (const [name,value] of prior) {
      if (value === null) phone.removeAttribute(name);
      else phone.setAttribute(name,value);
    }
    prior = null;
    error.textContent = '';
  }
  phone.after(error);
  if (!phone.labels.length && !phone.hasAttribute('aria-label')) phone.setAttribute('aria-label','Phone');
  phone.addEventListener('input',clear);
  box.addEventListener('change',clear);
  form.addEventListener('reset',clear);
  form.addEventListener('submit', event => {
    clear();
    if (!box.checked || valid()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    prior = ['aria-invalid','aria-describedby'].map(name => [name,phone.getAttribute(name)]);
    phone.setAttribute('aria-invalid','true');
    phone.setAttribute('aria-describedby',[prior[1][1],error.id].filter(Boolean).join(' '));
    error.textContent = 'Enter a valid US or Canadian mobile number, or uncheck the optional text message box.';
    phone.focus();
    phone.scrollIntoView({block:'center'});
  },true);
  form.addEventListener('formdata', ({formData}) => {
    const yes = box.checked && !box.disabled && valid();
    formData.set('sms_consent',yes ? 'yes' : 'no');
    if (yes) {
      formData.set('sms_consent_version','inquiry-orders-v1');
      formData.set('sms_consent_source',source);
    }
  });
  box.dataset.ready = '1';
  box.checked = false;
  box.disabled = false;
  window.addEventListener('pageshow', () => { box.checked = false; clear(); });
})();
