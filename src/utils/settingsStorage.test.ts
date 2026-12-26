import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCookieAssignment,
  parseCookieValue,
} from './settingsStorage.ts';

test('parseCookieValue extracts and decodes matching cookie keys cleanly', () => {
  const header =
    'kursoversikt_theme=dark; kursoversikt_rotation=90; kursoversikt_show_bob=false; kursoversikt_interval_seconds=15';

  assert.equal(parseCookieValue(header, 'kursoversikt_theme'), 'dark');
  assert.equal(parseCookieValue(header, 'kursoversikt_rotation'), '90');
  assert.equal(parseCookieValue(header, 'kursoversikt_show_bob'), 'false');
  assert.equal(parseCookieValue(header, 'kursoversikt_interval_seconds'), '15');
  assert.equal(parseCookieValue(header, 'missing_key'), null);
  assert.equal(parseCookieValue('', 'kursoversikt_theme'), null);
});

test('parseCookieValue handles URL-encoded values safely without throwing on malformed escapes', () => {
  assert.equal(
    parseCookieValue('kursoversikt_import_company=Centrum%20Trafikk', 'kursoversikt_import_company'),
    'Centrum Trafikk',
  );
  assert.equal(parseCookieValue('bad=%E0%A4%A', 'bad'), '%E0%A4%A');
});

test('buildCookieAssignment sets 1-year expiry, path=/, and protocol-appropriate SameSite flags', () => {
  const httpCookie = buildCookieAssignment('kursoversikt_theme', 'dark', {
    isHttps: false,
  });
  assert.equal(
    httpCookie,
    'kursoversikt_theme=dark; path=/; max-age=31536000; SameSite=Lax',
  );

  const httpsCookie = buildCookieAssignment('kursoversikt_hide_full_courses', 'true', {
    isHttps: true,
  });
  assert.equal(
    httpsCookie,
    'kursoversikt_hide_full_courses=true; path=/; max-age=31536000; SameSite=None; Secure',
  );

  const deleteCookie = buildCookieAssignment('kursoversikt_theme', null, {
    isHttps: false,
  });
  assert.equal(
    deleteCookie,
    'kursoversikt_theme=; path=/; max-age=0; SameSite=Lax',
  );
});
