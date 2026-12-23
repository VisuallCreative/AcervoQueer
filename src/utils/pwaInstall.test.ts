import assert from 'node:assert/strict';
import test from 'node:test';
import { detectInstallPlatform, getSafeApkUrl } from './pwaInstall';

test('detectInstallPlatform identifies standalone, iOS, Android, and desktop accurately', () => {
  assert.equal(detectInstallPlatform('Mozilla/5.0 (Linux; Android 14)', true), 'installed');
  assert.equal(detectInstallPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4)', false), 'ios');
  assert.equal(detectInstallPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)', false), 'android');
  assert.equal(detectInstallPlatform('Mozilla/5.0 (X11; Linux x86_64) Chrome/130', false), 'desktop');
});

test('getSafeApkUrl allows only clean relative paths or https URLs', () => {
  assert.equal(getSafeApkUrl(''), null);
  assert.equal(getSafeApkUrl('/acervo-queer.apk'), '/acervo-queer.apk');
  assert.equal(
    getSafeApkUrl('https://github.com/org/repo/releases/latest/download/acervo-queer.apk'),
    'https://github.com/org/repo/releases/latest/download/acervo-queer.apk'
  );
  assert.equal(getSafeApkUrl('http://insecure.example/app.apk'), null);
  assert.equal(getSafeApkUrl('javascript:alert(1)'), null);
  assert.equal(getSafeApkUrl('//evil.example/app.apk'), null);
});
