import { DiscordSDK } from '@discord/embedded-app-sdk';

export interface DiscordUserContext {
  isInsideDiscord: boolean;
  userId?: string;
  username?: string;
  avatar?: string;
  channelId?: string;
  guildId?: string;
}

let sdkInstance: DiscordSDK | null = null;

/**
 * Initializes the Discord Embedded App SDK when launched inside Discord.
 * Automatically falls back cleanly to browser/solo mode during local dev.
 */
export async function initDiscordActivity(): Promise<DiscordUserContext> {
  const params = new URLSearchParams(window.location.search);
  const frameId = params.get('frame_id');
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID as string | undefined;

  if (!frameId || !clientId) {
    return { isInsideDiscord: false };
  }

  try {
    const sdk = new DiscordSDK(clientId);
    sdkInstance = sdk;
    await sdk.ready();

    const { code } = await sdk.commands.authorize({
      client_id: clientId,
      response_type: 'code',
      state: '',
      prompt: 'none',
      scope: ['identify', 'guilds'],
    });

    const response = await fetch('/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });

    if (!response.ok) {
      throw new Error('Failed to exchange Discord OAuth code');
    }

    const { access_token } = (await response.json()) as { access_token: string };
    const auth = await sdk.commands.authenticate({ access_token });

    const avatarUrl = auth.user.avatar
      ? `https://cdn.discordapp.com/avatars/${auth.user.id}/${auth.user.avatar}.png`
      : undefined;

    return {
      isInsideDiscord: true,
      userId: auth.user.id,
      username: auth.user.global_name || auth.user.username,
      avatar: avatarUrl,
      channelId: sdk.channelId ?? undefined,
      guildId: sdk.guildId ?? undefined,
    };
  } catch (err) {
    console.warn('[Discord SDK] Fallback to standalone mode:', err);
    return { isInsideDiscord: false };
  }
}

export function getDiscordSdk(): DiscordSDK | null {
  return sdkInstance;
}
