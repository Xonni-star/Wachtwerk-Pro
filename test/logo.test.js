'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

test('program logo is present in web and Android assets', () => {
  const webLogo = path.join(root, 'public', 'assets', 'wachtwerk-pro-logo.png');
  const androidLogo = path.join(root, 'android', 'app', 'src', 'main', 'res', 'drawable', 'wachtwerk_pro_logo.png');

  assert.equal(fs.existsSync(webLogo), true);
  assert.equal(fs.existsSync(androidLogo), true);

  const digest = value => crypto.createHash('sha256').update(fs.readFileSync(value)).digest('hex');
  assert.equal(digest(webLogo), digest(androidLogo));
});

test('login and app brand areas reference the program logo', () => {
  const login = read('public/index.html');
  const app = read('server/views/app.html');
  const loginCss = read('public/styles.css');
  const appCss = read('public/app.css');

  assert.match(login, /\/assets\/wachtwerk-pro-logo\.png/);
  assert.match(app, /\/assets\/wachtwerk-pro-logo\.png/);
  assert.match(loginCss, /\.brand-logo\s*\{/);
  assert.match(appCss, /\.brand-logo\s*\{/);
  assert.doesNotMatch(login + app, /class="logo"|brand-mark|favicon\.svg/i);
});

test('Android app exposes the program logo in the manifest and terminal layout', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const layout = read('android/app/src/main/res/layout/activity_main.xml');
  const strings = read('android/app/src/main/res/values/strings.xml');

  assert.match(manifest, /android:icon="@drawable\/wachtwerk_pro_logo"/);
  assert.match(layout, /@drawable\/wachtwerk_pro_logo/);
  assert.match(layout, /Wachtwerk-Pro|@string\/app_name/);
  assert.match(strings, /Wachtwerk-Pro Zeiterfassung/);
});
