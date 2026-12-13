'use strict';
const crypto = require('crypto');

// Sends an SMS through the Twilio REST API (no SDK needed).
async function sendSms(to, body) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (process.env.MOCK_SMS === '1') {
    console.log(`[mock sms] to=${to} body=${body}`);
    return { mock: true };
  }
  if (!sid || !token || !from || !to) throw new Error('Twilio SMS settings missing');
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  if (!res.ok) throw new Error(`Twilio SMS HTTP ${res.status}`);
  return res.json();
}

// Twilio request signature check: HMAC-SHA1(url + sorted key+value pairs), base64.
function validSignature(authToken, url, params, signature) {
  const data = Object.keys(params).sort().reduce((acc, k) => acc + k + params[k], url);
  const expected = crypto.createHmac('sha1', authToken).update(data).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { sendSms, validSignature };
