// Anahtarla bağlanan eklentiler. Yeni eklenti için buraya kontrol, chat/sources.ts'e okuma eklenir.
export interface Provider {
  name: string;
  shape: RegExp;
  /** Anahtarı dener. Geçerliyse hesap adını, geçersizse null döner. */
  check(key: string, signal: AbortSignal): Promise<string | null>;
}
async function ask(url: string, headers: Record<string, string>, signal: AbortSignal, body?: unknown) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET", signal, body: body ? JSON.stringify(body) : undefined,
    headers: { "Content-Type": "application/json", "User-Agent": "Consilia", ...headers },
  });
  if (res.status === 400 || res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
  return await res.json();
}
export const PROVIDERS: Record<string, Provider> = {
  notion: {
    name: "Notion", shape: /^(ntn_|secret_)[A-Za-z0-9_-]{20,200}$/,
    check: async (k, s) => {
      const j = await ask("https://api.notion.com/v1/users/me", { Authorization: `Bearer ${k}`, "Notion-Version": "2022-06-28" }, s);
      return j && (j.bot?.workspace_name ?? j.name ?? "Notion");
    },
  },
  github: {
    name: "GitHub", shape: /^(github_pat_|ghp_)[A-Za-z0-9_]{20,255}$/,
    check: async (k, s) => (await ask("https://api.github.com/user", { Authorization: `Bearer ${k}` }, s))?.login ?? null,
  },
  todoist: {
    name: "Todoist", shape: /^[a-f0-9]{40}$/i,
    check: async (k, s) => {
      const j = await ask("https://api.todoist.com/api/v1/user", { Authorization: `Bearer ${k}` }, s);
      return j && (j.email ?? j.full_name ?? "Todoist");
    },
  },
  airtable: {
    name: "Airtable", shape: /^pat[A-Za-z0-9]{10,20}\.[a-f0-9]{40,80}$/i,
    check: async (k, s) => {
      const j = await ask("https://api.airtable.com/v0/meta/whoami", { Authorization: `Bearer ${k}` }, s);
      return j && (j.email ?? "Airtable hesabı");
    },
  },
  linear: {
    name: "Linear", shape: /^lin_api_[A-Za-z0-9]{20,80}$/,
    check: async (k, s) => {
      const j = await ask("https://api.linear.app/graphql", { Authorization: k }, s, { query: "{ viewer { name email } }" });
      return j?.data?.viewer ? (j.data.viewer.email ?? j.data.viewer.name) : null;
    },
  },
};
