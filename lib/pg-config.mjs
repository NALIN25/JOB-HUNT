import { hkdfSync } from "node:crypto";
import { rootCertificates } from "node:tls";

/** The app's own section of the database. Other apps can share the database without their tables ever meeting. */
export const SCHEMA = "hunt";
// Public root certificate Supabase signs its database servers with (valid to April 2031).
const SUPABASE_CA = `-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----`;

/** The database address: ours, or the one Vercel's Supabase integration fills in. */
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

/**
 * BETTER_AUTH_SECRET or ENCRYPTION_KEY. When it is not set, it is worked out from the random secret that the Supabase
 * integration adds on Vercel, so nobody has to paste one. Changing that secret has the same effect as changing ours.
 */
export function appSecret(name) {
  if (process.env[name]) return process.env[name];
  const base = process.env.SUPABASE_JWT_SECRET || process.env.SUPABASE_SECRET_KEY || "";
  return base.length < 32 ? "" : Buffer.from(hkdfSync("sha256", base, "hunt-agent", name, 32)).toString("base64");
}

/** Pool settings. Supabase servers are checked against Supabase's own certificate, because Node does not know it. */
export function pgConfig(address = databaseUrl()) {
  if (!address) return {};
  if (/\[[^\]]*password[^\]]*\]/i.test(address)) throw new Error("DATABASE_URL still contains [YOUR-PASSWORD]. Put your database password there.");
  let url;
  try { url = new URL(address); } catch { throw new Error("DATABASE_URL is not a valid address. If the password has symbols such as @ or #, reset it to letters and numbers only."); }
  if (/^db\..+\.supabase\.co$/.test(url.hostname) && process.env.VERCEL) throw new Error("DATABASE_URL is Supabase's direct address, which Vercel cannot reach. In Supabase press Connect and copy the Transaction pooler address.");
  if (!/\.supabase\.(co|com)$/.test(url.hostname) || url.searchParams.get("sslmode") === "no-verify") return { connectionString: address };
  url.search = "";
  return { connectionString: url.href, ssl: { ca: [...rootCertificates, SUPABASE_CA] } };
}
