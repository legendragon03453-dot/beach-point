/* Ações do painel que precisam do servidor. Sempre exige um administrador logado,
   exceto "me" e "claim" (o primeiro usuário a reivindicar vira administrador).
   POST { action, ... }  com Authorization: Bearer <token do Supabase> */
const { handler, readBody, send, origin, fail } = require("./_lib/http");
const { sb, userFromReq, isAdmin, getSecret } = require("./_lib/supabase");
const bling = require("./_lib/bling");
const { quoteShipping } = require("./_lib/shop");

const AUTH = (p, opts = {}) => fetch(process.env.SUPABASE_URL + "/auth/v1" + p, { ...opts, headers: { apikey: process.env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}`, "Content-Type": "application/json", ...(opts.headers || {}) } }).then((r) => r.json());

module.exports = handler(async (req, res) => {
  const b = await readBody(req);
  const user = await userFromReq(req);
  if (!user) throw fail(401, "Faça login.");
  const admin = await isAdmin(user.id);

  if (b.action === "me") {
    const any = (await sb("/rest/v1/admins?select=user_id&limit=1")).length > 0;
    return send(res, 200, { admin, canClaim: !any, email: user.email });
  }
  if (b.action === "claim") {
    const any = (await sb("/rest/v1/admins?select=user_id&limit=1")).length > 0;
    if (any) throw fail(403, "Já existe um administrador. Peça para ele te adicionar.");
    await sb("/rest/v1/admins", { method: "POST", body: { user_id: user.id, email: user.email, role: "owner" } });
    return send(res, 200, { ok: true });
  }
  if (!admin) throw fail(403, "Acesso só para administradores.");

  switch (b.action) {
    case "admins": {
      return send(res, 200, await sb("/rest/v1/admins?select=*&order=created_at"));
    }
    case "admin_add": {
      const email = String(b.email || "").trim().toLowerCase();
      const list = await AUTH(`/admin/users?per_page=1000`);
      const u = (list.users || []).find((x) => (x.email || "").toLowerCase() === email);
      if (!u) throw fail(404, "Essa pessoa precisa criar uma conta primeiro (em /admin, botão Criar conta).");
      await sb("/rest/v1/admins?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: { user_id: u.id, email, role: "admin" } });
      return send(res, 200, { ok: true });
    }
    case "admin_remove": {
      if (b.user_id === user.id) throw fail(400, "Você não pode remover a si mesmo.");
      await sb(`/rest/v1/admins?user_id=eq.${b.user_id}`, { method: "DELETE" });
      return send(res, 200, { ok: true });
    }
    case "customers": {
      const list = await AUTH(`/admin/users?per_page=1000`);
      return send(res, 200, (list.users || []).map((u) => ({ id: u.id, email: u.email, name: u.user_metadata?.name || "", phone: u.user_metadata?.phone || "", racket_prefs: u.user_metadata?.racket_prefs || null, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })));
    }
    case "integrations": {
      const out = {};
      out.supabase = { ok: true, detail: process.env.SUPABASE_URL };
      try {
        const r = await fetch("https://api.mercadopago.com/users/me", { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` } });
        const d = await r.json();
        out.mercadopago = { ok: r.ok, detail: r.ok ? `${d.nickname} (${d.site_id})${/^TEST/i.test(d.nickname || "") ? " · conta de TESTE" : ""}` : d.message, test: /^TEST/i.test(d.nickname || "") };
      } catch (e) { out.mercadopago = { ok: false, detail: e.message }; }
      try {
        const q = await quoteShipping("01310100", [{ weight: 0.8, qty: 1, dims: { h: 6, w: 30, l: 55 } }]);
        out.superfrete = { ok: q.length > 0, detail: q.map((s) => `${s.name} R$ ${s.price.toFixed(2)}`).join(" · ") + " (teste para SP)" };
      } catch (e) { out.superfrete = { ok: false, detail: e.message }; }
      const tok = await getSecret("bling");
      const last = await getSecret("bling_last_sync");
      out.bling = { ok: !!tok, configured: bling.configured(), detail: !bling.configured() ? "Falta configurar BLING_CLIENT_ID e BLING_CLIENT_SECRET." : tok ? "Conectado" : "Pronto para conectar", last };
      return send(res, 200, out);
    }
    case "bling_auth": {
      if (!bling.configured()) throw fail(400, "Configure BLING_CLIENT_ID e BLING_CLIENT_SECRET primeiro.");
      const state = Math.random().toString(36).slice(2);
      await sb("/rest/v1/secrets?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: { key: "bling_state", value: { state, by: user.id, back: origin(req) + "/admin/" } } });
      return send(res, 200, { url: bling.authUrl(state) });
    }
    case "bling_sync": return send(res, 200, await bling.syncProducts());
    case "bling_push": {
      const [o] = await sb(`/rest/v1/orders?id=eq.${b.id}&select=*`);
      if (!o) throw fail(404, "Pedido não encontrado.");
      return send(res, 200, { bling_id: await bling.pushOrder(o) });
    }
    case "bling_disconnect": {
      await sb("/rest/v1/secrets?key=eq.bling", { method: "DELETE" });
      return send(res, 200, { ok: true });
    }
    default: throw fail(400, "Ação desconhecida.");
  }
});
