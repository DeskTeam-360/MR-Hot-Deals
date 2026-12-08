// Grant the admin role to an existing Firebase Auth user.
// Usage (from functions/):  gcloud auth application-default login
//                           node scripts/set-admin.js someone@example.com
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const email = process.argv[2];
if (!email) { console.error("Usage: node scripts/set-admin.js <email>"); process.exit(1); }
initializeApp({ credential: applicationDefault(), projectId: "mr-hot-deals" });
getAuth().getUserByEmail(email)
  .then((u) => getAuth().setCustomUserClaims(u.uid, { role: "admin" }).then(() => u))
  .then((u) => console.log(`✔ ${u.email} is now admin. Sign out and back in to refresh the token.`))
  .catch((e) => { console.error(e.message); process.exit(1); });
