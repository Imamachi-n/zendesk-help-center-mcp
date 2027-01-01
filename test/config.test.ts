import { expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

it('uses a folder under the working directory by default', () => {
  expect(loadConfig({ ZENDESK_SUBDOMAIN: 'Example' }, '/work')).toEqual({
    subdomain: 'example',
    workspace: '/work/.zendesk-help-center',
    clientId: undefined,
  });
});

it.each([undefined, '', 'evil.com/', 'a.b', 'https://example.zendesk.com', '-a'])(
  'rejects the subdomain %j',
  (value) => {
    expect(() => loadConfig({ ZENDESK_SUBDOMAIN: value }, '/work')).toThrow('ZENDESK_SUBDOMAIN');
  },
);
