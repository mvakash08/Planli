import test from 'node:test';
import assert from 'node:assert/strict';
import emailOtpHandler from '../api/email-otp.js';

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    headers,
    body: '',
    setHeader(name, value) {
      headers[name] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = JSON.stringify(payload);
      return this;
    },
    end(chunk = '') {
      if (chunk) this.body += chunk;
      return this;
    },
    parsed() {
      return this.body ? JSON.parse(this.body) : null;
    },
  };
  return res;
}

test('email-otp rejects non-POST requests except OPTIONS', async () => {
  const optRes = createMockRes();
  await emailOtpHandler({ method: 'OPTIONS', headers: {} }, optRes);
  assert.equal(optRes.statusCode, 200);

  const getRes = createMockRes();
  await emailOtpHandler({ method: 'GET', headers: {} }, getRes);
  assert.equal(getRes.statusCode, 405);
});

test('email-otp rejects invalid or synthetic @planli.app emails', async () => {
  const badRes = createMockRes();
  await emailOtpHandler(
    { method: 'POST', headers: {}, body: { action: 'send', email: 'not-an-email' } },
    badRes,
  );
  assert.equal(badRes.statusCode, 400);

  const synthRes = createMockRes();
  await emailOtpHandler(
    { method: 'POST', headers: {}, body: { action: 'send', email: 'akash@planli.app' } },
    synthRes,
  );
  assert.equal(synthRes.statusCode, 400);
});

test('email-otp send issues a stateless token in local dev mode and verifies matching code', async () => {
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevResend = process.env.RESEND_API_KEY;
  const prevVercel = process.env.VERCEL;
  delete process.env.BREVO_API_KEY;
  delete process.env.RESEND_API_KEY;
  delete process.env.VERCEL;

  const logs = [];
  const origLog = console.log;
  console.log = (...args) => logs.push(args.join(' '));

  try {
    const sendRes = createMockRes();
    await emailOtpHandler(
      { method: 'POST', headers: {}, body: { action: 'send', email: 'User@Example.com', name: 'Test' } },
      sendRes,
    );
    assert.equal(sendRes.statusCode, 200);
    const sendBody = sendRes.parsed();
    assert.equal(sendBody.success, true);
    assert.equal(sendBody.devMode, true);
    assert.ok(sendBody.token && sendBody.token.includes('.'));

    const match = logs.join('\n').match(/\b(\d{6})\b/);
    assert.ok(match, 'expected 6-digit OTP to be logged in local dev fallback');
    const code = match[1];

    // Wrong OTP should fail verification
    const wrongRes = createMockRes();
    await emailOtpHandler(
      {
        method: 'POST',
        headers: {},
        body: { action: 'verify', email: 'user@example.com', otp: code === '000000' ? '111111' : '000000', token: sendBody.token },
      },
      wrongRes,
    );
    assert.equal(wrongRes.statusCode, 400);
    assert.equal(wrongRes.parsed().success, false);
    assert.ok(wrongRes.parsed().error);

    // Different email should fail verification even with valid code
    const wrongEmailRes = createMockRes();
    await emailOtpHandler(
      {
        method: 'POST',
        headers: {},
        body: { action: 'verify', email: 'other@example.com', otp: code, token: sendBody.token },
      },
      wrongEmailRes,
    );
    assert.equal(wrongEmailRes.statusCode, 400);
    assert.equal(wrongEmailRes.parsed().success, false);

    // Matching email + code succeeds
    const okRes = createMockRes();
    await emailOtpHandler(
      {
        method: 'POST',
        headers: {},
        body: { action: 'verify', email: 'user@example.com', otp: code, token: sendBody.token },
      },
      okRes,
    );
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.parsed().success, true);
    assert.equal(okRes.parsed().verified, true);
  } finally {
    console.log = origLog;
    if (prevBrevo !== undefined) process.env.BREVO_API_KEY = prevBrevo;
    if (prevResend !== undefined) process.env.RESEND_API_KEY = prevResend;
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
  }
});
