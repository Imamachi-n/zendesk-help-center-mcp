import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { REDIRECT_URI } from './auth.js';

export const SERVER_NAME = 'zendesk-help-center';

/** People paste the address of their Help Center, so both that and the bare name are fine. */
export function subdomainFrom(answer: string): string | undefined {
  const text = answer.trim().toLowerCase();
  const name = /^(?:https?:\/\/)?([a-z0-9-]+)\.zendesk\.com(?:[/?#].*)?$/.exec(text)?.[1] ?? text;
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(name) ? name : undefined;
}

export interface Registration {
  subdomain: string;
  clientId: string | undefined;
  /** Path of the built server. */
  entry: string;
}

/** User scope, because the default only applies to the folder in which the command was run. */
export function claudeArguments({ subdomain, clientId, entry }: Registration): string[] {
  const env = [`ZENDESK_SUBDOMAIN=${subdomain}`];
  if (clientId) env.push(`ZENDESK_OAUTH_CLIENT_ID=${clientId}`);
  const options = ['--scope', 'user', ...env.flatMap((pair) => ['--env', pair])];
  return ['mcp', 'add', SERVER_NAME, ...options, '--', 'node', entry];
}

export function otherClients({ subdomain, clientId, entry }: Registration): string {
  const env = {
    ZENDESK_SUBDOMAIN: subdomain,
    ...(clientId && { ZENDESK_OAUTH_CLIENT_ID: clientId }),
  };
  const server = { command: 'node', args: [entry], env };
  return JSON.stringify({ mcpServers: { [SERVER_NAME]: server } }, null, 2);
}

export interface SetupSteps {
  ask: (question: string) => Promise<string>;
  say: (text: string) => void;
  login: (subdomain: string, clientId: string) => Promise<void>;
  /** Runs the Claude Code command line, or returns undefined when it is not installed. */
  claude: (args: string[]) => { ok: boolean; output: string } | undefined;
}

export async function setup(args: string[], entry: string, steps: SetupSteps): Promise<void> {
  const { values } = parseArgs({
    args,
    options: { subdomain: { type: 'string' }, 'client-id': { type: 'string' } },
  });
  const { ask, say } = steps;

  let subdomain = values.subdomain === undefined ? undefined : subdomainFrom(values.subdomain);
  while (!subdomain) {
    subdomain = subdomainFrom(await ask('Help Center の URL（例: https://example.zendesk.com）: '));
    if (!subdomain) say('「https://〇〇.zendesk.com」の形か、〇〇の部分だけを入力してください。');
  }
  let clientId = values['client-id'];
  if (clientId === undefined) {
    say(
      '\n下書きの保存には、管理者が作った OAuth クライアントの「識別子」が必要です。シークレットは使いません。',
    );
    clientId = await ask('OAuth クライアントの識別子（公開記事を読むだけなら空のまま Enter）: ');
  }
  clientId = clientId.trim() || undefined;

  // Before registering, so that a wrong identifier is noticed here and not on the first save.
  if (clientId) {
    say('\nブラウザで Zendesk にログインし、「許可」を押してください。');
    try {
      await steps.login(subdomain, clientId);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(
        `ログインできませんでした: ${reason}\n識別子と、OAuth クライアントのリダイレクト URL（${REDIRECT_URI}）を確かめて、もう一度実行してください。`,
        { cause: error },
      );
    }
    say('ログインしました。');
  }

  const registration = { subdomain, clientId, entry };
  // Replaces an earlier registration. Having none is fine, so the result does not matter.
  steps.claude(['mcp', 'remove', SERVER_NAME, '--scope', 'user']);
  const added = steps.claude(claudeArguments(registration));
  if (added?.ok) {
    say(
      '\nClaude Code に登録しました。開いている Claude Code を開き直すと、どのフォルダでも使えます。',
    );
  } else {
    if (added) say(`\nClaude Code に登録できませんでした: ${added.output.trim()}`);
    say(`\n使うアプリの MCP の設定に、次の内容を足してください。\n\n${otherClients(registration)}`);
  }
}

export function runClaude(args: string[]): { ok: boolean; output: string } | undefined {
  const result = spawnSync('claude', args, { encoding: 'utf8' });
  if (result.error) return undefined;
  return { ok: result.status === 0, output: result.stderr || result.stdout };
}

export async function askInTerminal<T>(run: (ask: SetupSteps['ask']) => Promise<T>): Promise<T> {
  const terminal = createInterface({ input: process.stdin, output: process.stderr });
  const closed = new AbortController();
  terminal.once('close', () => closed.abort());
  try {
    return await run((question) => terminal.question(question, { signal: closed.signal }));
  } finally {
    terminal.close();
  }
}
