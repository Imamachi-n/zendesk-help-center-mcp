import { beforeEach, describe, expect, it } from 'vitest';
import { setup, subdomainFrom, type SetupSteps } from '../src/setup.js';

it.each([
  ['example', 'example'],
  [' Example ', 'example'],
  ['https://example.zendesk.com', 'example'],
  ['https://example.zendesk.com/hc/ja/articles/1?x=1', 'example'],
  ['example.zendesk.com/', 'example'],
  ['', undefined],
  ['https://example.com', undefined],
  ['https://evil.com/?a.zendesk.com', undefined],
  ['a b', undefined],
])('reads the subdomain from %j', (answer, expected) => {
  expect(subdomainFrom(answer)).toBe(expected);
});

describe('setup', () => {
  let answers: string[];
  let said: string;
  let logins: string[][];
  let commands: string[][];
  let steps: SetupSteps;
  beforeEach(() => {
    answers = [];
    said = '';
    logins = [];
    commands = [];
    steps = {
      ask: async () => answers.shift()!,
      say: (text) => {
        said += `${text}\n`;
      },
      login: async (...args) => {
        logins.push(args);
      },
      claude: (args) => {
        commands.push(args);
        return { ok: args[1] === 'add', output: 'not found' };
      },
    };
  });

  it('asks two questions, logs in and registers for every folder', async () => {
    answers = ['https://example.zendesk.com/hc/ja', ' my-client '];
    await setup([], '/app/dist/index.js', steps);
    expect(logins).toEqual([['example', 'my-client']]);
    expect(commands.at(-1)?.join(' ')).toBe(
      'mcp add zendesk-help-center --scope user --env ZENDESK_SUBDOMAIN=example --env ZENDESK_OAUTH_CLIENT_ID=my-client -- node /app/dist/index.js',
    );
  });

  it('asks again after an answer that cannot be right', async () => {
    answers = ['https://example.com', 'example', ''];
    await setup([], '/app/dist/index.js', steps);
    expect(commands.at(-1)).toContain('ZENDESK_SUBDOMAIN=example');
  });

  it('can be used for reading only, without a login', async () => {
    answers = ['example', ''];
    await setup([], '/app/dist/index.js', steps);
    expect(logins).toEqual([]);
    expect(commands.at(-1)?.join()).not.toContain('CLIENT_ID');
  });

  it('takes the answers as options', async () => {
    await setup(['--subdomain', 'example', '--client-id', 'c'], '/app/dist/index.js', steps);
    expect(logins).toEqual([['example', 'c']]);
  });

  it('registers nothing when the login fails, and says what to check', async () => {
    steps.login = () => Promise.reject(new Error('invalid_client'));
    const result = setup(['--subdomain', 'example', '--client-id', 'c'], '/app', steps);
    await expect(result).rejects.toThrow(/invalid_client[^]*http:\/\/localhost:41573\/callback/);
    expect(commands).toEqual([]);
  });

  it('prints the settings for other apps when Claude Code is not installed', async () => {
    steps.claude = () => undefined;
    await setup(['--subdomain', 'example', '--client-id', 'c'], '/app/dist/index.js', steps);
    const settings = JSON.parse(said.slice(said.indexOf('{')));
    expect(settings.mcpServers['zendesk-help-center']).toEqual({
      command: 'node',
      args: ['/app/dist/index.js'],
      env: { ZENDESK_SUBDOMAIN: 'example', ZENDESK_OAUTH_CLIENT_ID: 'c' },
    });
  });
});
