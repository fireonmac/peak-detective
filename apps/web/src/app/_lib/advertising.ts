export type SiteAdPlacementConfig = {
  client: string;
  slot: string;
  format: "auto";
  fullWidthResponsive: boolean;
};

export function getShellAdPlacementConfig(): SiteAdPlacementConfig | null {
  const client = readEnvValue("GOOGLE_ADSENSE_CLIENT");
  const slot = readEnvValue("GOOGLE_ADSENSE_SHELL_SLOT");

  if (client === null || slot === null) {
    return null;
  }

  return {
    client,
    slot,
    format: "auto",
    fullWidthResponsive: true,
  };
}

export function shouldLoadAdSenseScript(config: SiteAdPlacementConfig | null): boolean {
  return config !== null;
}

export function googleAdSenseScriptSrc(client: string): string {
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
}

function readEnvValue(name: string): string | null {
  const value = process.env[name]?.trim();
  return value === undefined || value.length === 0 ? null : value;
}
