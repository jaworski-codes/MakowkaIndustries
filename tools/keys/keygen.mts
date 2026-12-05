// Generates the demo signing key: encrypted secret key → keys/demo.key.enc, public key hex → stdout.
// Run from the repo root: node tools/keys/keygen.mts
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { generateKeyPair } from '../../packages/protocol/src/auth.ts';
import { decryptSecretKey, encryptSecretKey } from '../../packages/protocol/src/keyfile.ts';

const OUT = 'keys/demo.key.enc';

// readline has no hidden input: mute its echo and print prompts ourselves.
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
(rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = () => {};
const lines = rl[Symbol.asyncIterator]();
async function askHidden(question: string): Promise<string> {
  process.stdout.write(question);
  const { value, done } = await lines.next();
  process.stdout.write('\n');
  return done ? '' : value;
}

if (existsSync(OUT)) {
  rl.close();
  console.error(`${OUT} already exists. Refusing to overwrite the demo key; move it away first.`);
  process.exit(1);
}
const password = await askHidden('Password for the key file: ');
if (password.length < 12) {
  console.error('Password must have at least 12 characters.');
  process.exit(1);
}
if ((await askHidden('Repeat password: ')) !== password) {
  console.error('Passwords differ.');
  process.exit(1);
}

rl.close();
const { secretKey, publicKey } = generateKeyPair();
const file = await encryptSecretKey(secretKey, password);
await decryptSecretKey(file, password);
mkdirSync('keys', { recursive: true });
writeFileSync(OUT, file, { mode: 0o600, flag: 'wx' });
console.log(`Wrote ${OUT}. Keep it and the password out of the repo.`);
console.log(`Public key (key ID 0x00) for the decoder trust list:\n${Buffer.from(publicKey).toString('hex')}`);
