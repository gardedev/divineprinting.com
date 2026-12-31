'use strict';
const asset = 'js/sms-607023b9f3d2.js';

function smsConsent(n, html) {
  function check(ok) {
    if (!ok) throw new Error('Review SMS markup in ' + n);
  }
  function once(pattern, replacement) {
    check((html.match(pattern) || []).length === 1);
    html = html.replace(pattern, () => replacement);
  }
  if (n === 'privacy.html' || n === 'terms.html') {
    const text = n === 'privacy.html'
      ? 'We use the phone number and your optional text message choice to respond to your inquiry and provide order updates. Formspree processes your submission. Messaging providers and carriers may process this information to deliver messages and manage opt-outs. We do not sell or share mobile numbers, text message consent or opt-in records with third parties or affiliates for their own marketing or promotional purposes.'
      : 'If you opt in, Divine Printing may text you about your inquiry and orders. Consent is optional and is not a condition of purchase or service. This permission does not cover marketing messages. Message frequency varies. Message and data rates may apply. Reply HELP for help or STOP to opt out. You can also contact sales@divineprinting.com for assistance.';
    check(!html.includes('<h2>Optional text messages</h2>'));
    const date = n === 'privacy.html' ? 'November 2, 2026' : 'March 2025';
    html = html.replace('Last updated: ' + date + '<', 'Last updated: December 31, 2026<');
    once(/<h2>Contact<\/h2>/g, `<h2>Optional text messages</h2>\n<p>${text}</p>\n<h2>Contact</h2>`);
    return html;
  }
  if (!/<form id="(contact|quote)Form"/.test(html)) return html;
  check(/^(contact|products\/[a-z0-9-]+)\.html$/.test(n) && !html.includes('sms_consent'));
  for (const key of ['name="phone"', 'id="submitBtn"', 'https://formspree.io/f/xqeydkya'])
    check(html.split(key).length === 2);
  once(/(?=<button type="submit"[^>]*id="submitBtn")/g, `<div style="margin:16px 0;text-align:left;font-size:15px;line-height:1.5;grid-column:1/-1">
<input type="hidden" name="sms_consent" value="no">
<label for="dp-text-choice" style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;font:inherit;color:inherit;text-transform:none;letter-spacing:normal">
<input type="checkbox" id="dp-text-choice" data-source="/${n}" disabled autocomplete="off" aria-describedby="dp-text-info" style="width:18px;height:18px;flex:none;margin:3px 0;accent-color:#c9a227">
<span><strong>Text updates (optional)</strong> — I agree to receive text messages from Divine Printing at the phone number I provided about my inquiry and orders.</span></label>
<div id="dp-text-info" style="margin-left:28px">Consent is not a condition of service or purchase. No marketing texts. Message frequency varies. Message and data rates may apply. Reply HELP for help or STOP to opt out. <a href="/privacy.html" style="color:inherit;text-decoration:underline">Privacy Policy</a> · <a href="/terms.html" style="color:inherit;text-decoration:underline">Terms</a></div>
<span id="dp-text-error" role="alert" style="display:block;color:#ffe5b0;font-size:15px;font-weight:600"></span>
</div>
<script defer src="/${asset}"></script>
`);
  if (n !== 'contact.html')
    once(/<label for="fconsent">I agree to be contacted[^<]*<\/label>/g,
      '<label for="fconsent">I agree that Divine Printing may email me about this quote request.</label>');
  return html.replaceAll('Your information is kept private and never shared.',
    'See our Privacy Policy for how we handle your information.');
}

module.exports = { smsConsent, asset };
