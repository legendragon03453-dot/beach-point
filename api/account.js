/* Conta do cliente (sem depender de e-mail de confirmação).
   POST { action:"signup", name, email, phone, cpf, password }
        → cria a conta já confirmada (o e-mail padrão do Supabase só chega para a equipe do projeto).
   POST { action:"activate", email, password }
        → conta antiga presa em "confirme seu e-mail": se a senha estiver certa, confirma.
   POST { action:"orders" }  (Authorization: Bearer <token do cliente>)
        → pedidos da conta. Pedidos feitos sem login entram na conta quando o e-mail bate e
          (o e-mail foi confirmado por link OU o CPF do cadastro é o mesmo do pedido). */
const { handler, readBody, send, fail } = require("./_lib/http");
const { sb, userFromReq } = require("./_lib/supabase");

const SB_URL = () => process.env.SUPABASE_URL;
const KEY = () => process.env.SUPABASE_SECRET_KEY;
const auth = async (p, { method = "GET", body } = {}) => {
  const r = await fetch(SB_URL() + "/auth/v1" + p, {
    method,
    headers: { apikey: KEY(), Authorization: `Bearer ${KEY()}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
};
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const digits = (v) => String(v || "").replace(/\D/g, "");
const fmtCpf = (d) => d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
const q = (v) => `"${String(v).replace(/["\\,()]/g, "")}"`;

/** Tenta o login com a chave do servidor: diz se a senha está certa e se o e-mail falta confirmar. */
async function tryPassword(email, password) {
  const r = await auth("/token?grant_type=password", { method: "POST", body: { email, password } });
  const code = r.data.error_code || r.data.code || "";
  return { ok: r.ok, unconfirmed: code === "email_not_confirmed" || /not confirmed/i.test(r.data.msg || r.data.error_description || "") };
}
async function findUser(email) {
  // a API de admin pagina; a loja tem poucos clientes, mas percorre as páginas por garantia
  for (let page = 1; page <= 20; page++) {
    const r = await auth(`/admin/users?page=${page}&per_page=1000`);
    const users = r.data.users || [];
    const u = users.find((x) => (x.email || "").toLowerCase() === email);
    if (u || users.length < 1000) return u || null;
  }
  return null;
}

const ORDER_FIELDS = "id,number,status,total,items,created_at,tracking,shipping_service";

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") throw fail(405, "Use POST.");
  const b = await readBody(req);

  if (b.action === "signup") {
    const email = String(b.email || "").trim().toLowerCase();
    const name = String(b.name || "").trim();
    const password = String(b.password || "");
    const cpf = digits(b.cpf);
    if (name.length < 3) throw fail(400, "Digite seu nome completo.");
    if (!validEmail(email)) throw fail(400, "Digite um e-mail válido.");
    if (password.length < 8) throw fail(400, "A senha precisa ter pelo menos 8 caracteres.");
    if (cpf && cpf.length !== 11) throw fail(400, "CPF incompleto.");
    const meta = { name, phone: String(b.phone || "").trim(), ...(cpf ? { cpf: fmtCpf(cpf) } : {}) };
    const r = await auth("/admin/users", { method: "POST", body: { email, password, email_confirm: true, user_metadata: meta, app_metadata: { bp_direct: true } } });
    if (r.ok) return send(res, 200, { ok: true });
    if (r.status === 422 || /already|exists|registered/i.test(JSON.stringify(r.data))) {
      // conta antiga que nunca recebeu o e-mail de confirmação: se a senha for a mesma, ativa
      const t = await tryPassword(email, password);
      if (t.unconfirmed) {
        const u = await findUser(email);
        if (u) {
          await auth(`/admin/users/${u.id}`, { method: "PUT", body: { email_confirm: true, user_metadata: { ...(u.user_metadata || {}), ...meta }, app_metadata: { ...(u.app_metadata || {}), bp_direct: true } } });
          return send(res, 200, { ok: true });
        }
      }
      throw fail(409, t.unconfirmed ? "Não foi possível ativar essa conta. Fale com a gente no WhatsApp." : "Esse e-mail já tem conta. Faça login (ou use \"Esqueci minha senha\").");
    }
    console.error("signup", r.status, r.data);
    throw fail(400, "Não foi possível criar a conta agora. Tente de novo em instantes.");
  }

  if (b.action === "activate") {
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    if (!validEmail(email) || !password) throw fail(400, "E-mail ou senha incorretos.");
    const t = await tryPassword(email, password);
    if (!t.unconfirmed) throw fail(400, t.ok ? "Conta já ativa." : "E-mail ou senha incorretos.");
    const u = await findUser(email);
    if (!u) throw fail(400, "E-mail ou senha incorretos.");
    await auth(`/admin/users/${u.id}`, { method: "PUT", body: { email_confirm: true, app_metadata: { ...(u.app_metadata || {}), bp_direct: true } } });
    return send(res, 200, { ok: true });
  }

  if (b.action === "orders") {
    const user = await userFromReq(req).catch(() => null);
    if (!user) throw fail(401, "Faça login.");
    const email = (user.email || "").toLowerCase();
    const cpf = digits(user.user_metadata?.cpf);
    const trustedEmail = !!user.email_confirmed_at && !user.app_metadata?.bp_direct;
    // pedidos feitos sem login com o mesmo e-mail
    if (email && (trustedEmail || cpf.length === 11)) {
      const loose = await sb(`/rest/v1/orders?select=id,customer&user_id=is.null&or=(${encodeURIComponent(`customer->>email.eq.${q(email)},customer->>email.eq.${q(user.email)}`)})`).catch(() => []);
      const mine = loose.filter((o) => (o.customer?.email || "").trim().toLowerCase() === email && (trustedEmail || digits(o.customer?.cpf) === cpf));
      if (mine.length) await sb(`/rest/v1/orders?id=in.(${mine.map((o) => o.id).join(",")})&user_id=is.null`, { method: "PATCH", body: { user_id: user.id } });
    }
    const orders = await sb(`/rest/v1/orders?select=${ORDER_FIELDS}&user_id=eq.${user.id}&order=created_at.desc`);
    // há pedidos com este e-mail que ainda não entraram por falta de CPF?
    let hidden = 0;
    if (!trustedEmail && cpf.length !== 11 && email) hidden = (await sb(`/rest/v1/orders?select=id&user_id=is.null&customer->>email=eq.${encodeURIComponent(email)}`).catch(() => [])).length;
    return send(res, 200, { orders, hidden });
  }

  throw fail(400, "Ação inválida.");
});
