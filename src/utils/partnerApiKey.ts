const PARTNER_API_KEY_HEADER = "x-api-key";

// Memory only: a secret key must not be saved in the browser or bundled from .env.
let partnerApiKey = "";

export const setPartnerApiKey = (key: string) => {
  partnerApiKey = key;
};

export const partnerApiKeyHeader = (): Record<string, string> =>
  partnerApiKey ? { [PARTNER_API_KEY_HEADER]: partnerApiKey } : {};
