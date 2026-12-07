/* Acesso ao Supabase pelo servidor (chave secreta: ignora RLS). Nunca usar no navegador. */
require("./env");
const URL_ = () => process.env.SUPABASE_URL;
const KEY = () => process.env.SUPABASE_SECRET_KEY;

async function sb(p, { method = "GET", body, headers = {} } = {}) {
  const r = await fetch(URL_() + p, {
    method,
    headers: { apikey: KEY(), Authorization: `Bearer ${KEY()}`, "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

/** Usuário dono do token (Bearer do navegador) ou null. */
async function userFromReq(req) {
  const tok = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const r = await fetch(URL_() + "/auth/v1/user", { headers: { apikey: KEY(), Authorization: `Bearer ${tok}` } });
  return r.ok ? r.json() : null;
}
async function isAdmin(userId) {
  if (!userId) return false;
  const rows = await sb(`/rest/v1/admins?user_id=eq.${userId}&select=user_id`);
  return rows.length > 0;
}

const getContent = async (key) => (await sb(`/rest/v1/site_content?key=eq.${encodeURIComponent(key)}&select=value`))[0]?.value ?? null;
const getSecret = async (key) => (await sb(`/rest/v1/secrets?key=eq.${encodeURIComponent(key)}&select=value`))[0]?.value ?? null;
const setSecret = (key, value) => sb(`/rest/v1/secrets?on_conflict=key`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: [{ key, value, updated_at: new Date().toISOString() }] });

module.exports = { sb, userFromReq, isAdmin, getContent, getSecret, setSecret };
