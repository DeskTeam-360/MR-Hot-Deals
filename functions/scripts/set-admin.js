// Grant the admin role to an existing Firebase Auth user.
//
// Usage (from functions/):  node scripts/set-admin.js someone@example.com
//
// Auth: uses your own Firebase CLI login (`firebase login`), so no gcloud or
// service-account key is needed. Calls the Identity Toolkit REST API.
const path = require("node:path");
const os = require("node:os");
const fs = require("node:fs");
const { execSync } = require("node:child_process");

const PROJECT = "mr-hot-deals";
const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/set-admin.js <email>");
  process.exit(1);
}

async function accessToken() {
  const store = path.join(os.homedir(), ".config", "configstore", "firebase-tools.json");
  const refresh = JSON.parse(fs.readFileSync(store, "utf8"))?.tokens?.refresh_token;
  if (!refresh) throw new Error("Not logged in. Run `firebase login` first.");
  const root = execSync("npm root -g").toString().trim();
  const { getAccessToken } = require(path.join(root, "firebase-tools", "lib", "auth.js"));
  const scopes = ["https://www.googleapis.com/auth/cloud-platform", "https://www.googleapis.com/auth/firebase"];
  return (await getAccessToken(refresh, scopes)).access_token;
}

async function api(token, method, body) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/${method}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-goog-user-project": PROJECT },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message ?? res.statusText);
  return json;
}

(async () => {
  const token = await accessToken();
  const { users } = await api(token, "accounts:lookup", { email: [email] });
  if (!users?.length) throw new Error(`No Firebase Auth user with email ${email}. Create it in the Console first.`);
  await api(token, "accounts:update", { localId: users[0].localId, customAttributes: JSON.stringify({ role: "admin" }) });
  console.log(`✔ ${email} is now admin. Sign out and back in to refresh the token.`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
