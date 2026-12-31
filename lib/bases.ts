/** Outside services. MOCK_URL points them all at a local stand-in for tests and is ignored on Vercel. */
const mock = process.env.VERCEL ? "" : process.env.MOCK_URL || "";
export const BASE = {
  gemini: mock ? `${mock}/gemini` : "https://generativelanguage.googleapis.com/v1beta/openai",
  grok: mock ? `${mock}/grok` : process.env.XAI_BASE_URL || "https://api.grok.com/v1",
  firecrawl: mock ? `${mock}/firecrawl` : "https://api.firecrawl.dev/v2",
  himalayas: mock ? `${mock}/himalayas` : "https://himalayas.app/jobs/api/search",
  googleAuth: mock ? `${mock}/google/auth` : "https://accounts.google.com/o/oauth2/v2/auth",
  googleToken: mock ? `${mock}/google/token` : "https://oauth2.googleapis.com/token",
  googleRevoke: mock ? `${mock}/google/revoke` : "https://oauth2.googleapis.com/revoke",
  gmail: mock ? `${mock}/gmail/send` : "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
};
