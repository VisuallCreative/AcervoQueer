import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COOKIE_CONSENT_VERSION,
  createCookieConsentRecord,
  parseCookieConsent,
} from './cookieConsent';

test('createCookieConsentRecord builds a valid versioned record', () => {
  const record = createCookieConsentRecord('all', 1766000000000);
  assert.deepEqual(record, {
    choice: 'all',
    updatedAt: 1766000000000,
    version: COOKIE_CONSENT_VERSION,
  });
});

test('parseCookieConsent validates choice, version, and timestamp', () => {
  const valid = JSON.stringify(createCookieConsentRecord('essential', 1766000000000));
  assert.deepEqual(parseCookieConsent(valid), {
    choice: 'essential',
    updatedAt: 1766000000000,
    version: COOKIE_CONSENT_VERSION,
  });

  assert.equal(parseCookieConsent(null), null);
  assert.equal(parseCookieConsent('not-json'), null);
  assert.equal(parseCookieConsent(JSON.stringify({ choice: 'marketing', updatedAt: 1, version: COOKIE_CONSENT_VERSION })), null);
  assert.equal(parseCookieConsent(JSON.stringify({ choice: 'all', updatedAt: 1, version: 999 })), null);
  assert.equal(parseCookieConsent(JSON.stringify({ choice: 'all', updatedAt: 'abc', version: COOKIE_CONSENT_VERSION })), null);
});
