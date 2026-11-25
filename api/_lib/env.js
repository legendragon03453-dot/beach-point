/* Carrega .env.local quando roda localmente (na Vercel as variáveis já existem). */
const fs = require("fs");
const path = require("path");
const file = path.join(__dirname, "..", "..", ".env.local");
if (fs.existsSync(file)) {
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
module.exports = process.env;
