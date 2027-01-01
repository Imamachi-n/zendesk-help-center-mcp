import path from 'node:path';

export const DEFAULT_WORKSPACE = '.zendesk-help-center';

export interface Config {
  subdomain: string;
  workspace: string;
  clientId: string | undefined;
  /** Editors open a local link in a browser of their own, so previews go to the browser of the system. */
  openPreviews: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv, cwd: string): Config {
  const subdomain = env.ZENDESK_SUBDOMAIN?.trim();
  // The subdomain becomes the request host, so anything but a single DNS label could send requests elsewhere.
  if (!subdomain || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(subdomain)) {
    throw new Error(
      'Set ZENDESK_SUBDOMAIN to the "example" part of https://example.zendesk.com (letters, digits, hyphens).',
    );
  }
  const openPreviews = env.ZENDESK_HC_OPEN_PREVIEWS?.trim().toLowerCase() || 'on';
  if (openPreviews !== 'on' && openPreviews !== 'off') {
    throw new Error('Set ZENDESK_HC_OPEN_PREVIEWS to "on" or "off".');
  }
  return {
    subdomain: subdomain.toLowerCase(),
    workspace: path.resolve(cwd, env.ZENDESK_HC_WORKSPACE?.trim() || DEFAULT_WORKSPACE),
    clientId: env.ZENDESK_OAUTH_CLIENT_ID?.trim() || undefined,
    openPreviews: openPreviews === 'on',
  };
}
