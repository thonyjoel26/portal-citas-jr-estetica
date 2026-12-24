import crypto from "crypto";
const pw = process.argv[2];
if (!pw || pw.length < 8) {
  console.log('Escribe una contraseña de al menos 8 caracteres:  npm run clave-admin -- "mi contraseña"');
  process.exit(1);
}
const sal = crypto.randomBytes(16).toString("base64url");
const hash = `scrypt.${sal}.${crypto.scryptSync(pw, sal, 32).toString("base64url")}`;
console.log("\nCopia esta línea en .env.local (y en Vercel):\n");
console.log(`ADMIN_PASSWORD_HASH=${hash}\n`);
