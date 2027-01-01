import { expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

it('uses a folder under the working directory by default', () => {
  expect(loadConfig({ ZENDESK_SUBDOMAIN: 'Example' }, '/work')).toEqual({
    subdomain: 'example',
    workspace: '/work/.zendesk-help-center',
    clientId: undefined,
    openPreviews: true,
  });
});

it('opens previews unless told not to', () => {
  const open = (value: string) =>
    loadConfig({ ZENDESK_SUBDOMAIN: 'example', ZENDESK_HC_OPEN_PREVIEWS: value }, '/work')
      .openPreviews;
  expect(['', 'on', ' OFF '].map(open)).toEqual([true, true, false]);
  expect(() => open('no')).toThrow('ZENDESK_HC_OPEN_PREVIEWS');
});

it.each([undefined, '', 'evil.com/', 'a.b', 'https://example.zendesk.com', '-a'])(
  'rejects the subdomain %j',
  (value) => {
    expect(() => loadConfig({ ZENDESK_SUBDOMAIN: value }, '/work')).toThrow('ZENDESK_SUBDOMAIN');
  },
);
