// Stands in for Auth0 towards the API, for the browser tests only. It publishes the public key that the
// API checks tokens with, and answers the API's question about the user's email. It gives out no tokens:
// the tests sign their own (see users.ts) with a key that is made here on every start.
import { execFileSync } from "node:child_process";
import { createPublicKey, generateKeyPairSync } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:https";
import path from "node:path";

const { ISSUER_DIR: dir, ISSUER_URL: issuer } = process.env;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = (name) => path.join(dir, name);
const openssl = (...args) => execFileSync("openssl", args, { cwd: dir, stdio: ["ignore", "ignore", "pipe"] });

// The API only talks to an issuer over HTTPS. This certificate authority is trusted by the test copy of
// the API and by nothing else, and its key is deleted as soon as the certificate is signed.
writeFileSync(file("openssl.cnf"), `[req]
distinguished_name = name
prompt = no
[name]
CN = SpendSense browser tests
[ca]
basicConstraints = critical, CA:TRUE
keyUsage = critical, keyCertSign
[server]
basicConstraints = CA:FALSE
subjectAltName = IP:127.0.0.1
`);
openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-config", "openssl.cnf", "-extensions", "ca", "-keyout", "ca.key", "-out", "ca.pem");
openssl("req", "-newkey", "rsa:2048", "-nodes", "-config", "openssl.cnf", "-keyout", "server.key", "-out", "server.csr");
openssl("x509", "-req", "-days", "2", "-in", "server.csr", "-CA", "ca.pem", "-CAkey", "ca.key", "-set_serial", "1", "-extfile", "openssl.cnf", "-extensions", "server", "-out", "server.pem");
rmSync(file("ca.key"));

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
writeFileSync(file("signing.pem"), privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
const jwk = { ...createPublicKey(privateKey).export({ format: "jwk" }), kid: "browser-tests", use: "sig", alg: "RS256" };

const answers = {
  "/.well-known/openid-configuration": () => ({ issuer, jwks_uri: `${issuer}keys`, userinfo_endpoint: `${issuer}userinfo` }),
  "/keys": () => ({ keys: [jwk] }),
  // The API has already checked the token's signature when it asks this.
  "/userinfo": (request) => {
    const { sub } = JSON.parse(Buffer.from(request.headers.authorization.split(".")[1], "base64url").toString());
    return { sub, email: `${sub.replace(/[^a-z0-9]+/gi, "-")}@example.com` };
  },
};
createServer({ key: readFileSync(file("server.key")), cert: readFileSync(file("server.pem")) }, (request, response) => {
  try {
    const answer = answers[request.url]?.(request);
    response.writeHead(answer ? 200 : 404, { "Content-Type": "application/json" }).end(JSON.stringify(answer ?? {}));
  } catch {
    response.writeHead(401).end();
  }
}).listen(Number(new URL(issuer).port), "127.0.0.1");
