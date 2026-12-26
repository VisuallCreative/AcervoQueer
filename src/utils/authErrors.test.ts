import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractAuthErrorCode,
  formatAuthErrorMessage,
  shouldFallbackToRedirect,
} from './authErrors';

test('extractAuthErrorCode extracts Firebase Auth codes safely', () => {
  assert.equal(extractAuthErrorCode({ code: 'auth/unauthorized-domain' }), 'auth/unauthorized-domain');
  assert.equal(extractAuthErrorCode(new Error('generic')), null);
  assert.equal(extractAuthErrorCode(null), null);
});

test('shouldFallbackToRedirect only triggers outside iframes on popup errors', () => {
  assert.equal(shouldFallbackToRedirect({ code: 'auth/popup-blocked' }, false), true);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/popup-blocked' }, true), false);
  assert.equal(
    shouldFallbackToRedirect({ code: 'auth/operation-not-supported-in-this-environment' }, false),
    true
  );
  assert.equal(shouldFallbackToRedirect({ code: 'auth/internal-error' }, false), true);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/internal-error' }, true), false);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/unauthorized-domain' }, false), false);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/popup-closed-by-user' }, false), false);
});

test('formatAuthErrorMessage produces clear Portuguese guidance with domain name', () => {
  assert.match(
    formatAuthErrorMessage({ code: 'auth/unauthorized-domain' }, 'acervoqueer.site'),
    /acervoqueer\.site.*Authorized domains/
  );
  assert.match(
    formatAuthErrorMessage({ code: 'auth/popup-blocked' }),
    /bloqueou a janela/
  );
  assert.match(
    formatAuthErrorMessage({ code: 'auth/popup-closed-by-user' }),
    /cancelado/
  );
  assert.match(
    formatAuthErrorMessage({ code: 'auth/network-request-failed' }),
    /conexão/
  );
  assert.match(
    formatAuthErrorMessage({ code: 'auth/internal-error' }),
    /auth\/internal-error.*Chrome\/Safari/
  );
});
