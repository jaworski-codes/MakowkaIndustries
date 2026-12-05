// Encrypted secret-key file: version u8 | salt 16 B | iv 12 B | AES-256-GCM(sk 32 B) + tag 16 B = 77 B.
// Key = PBKDF2-SHA256(password, salt, 600k iterations). The version and salt are bound as GCM AAD.
const VERSION = 1;
const ITERATIONS = 600_000;
const SALT_LEN = 16;
const IV_LEN = 12;
const SK_LEN = 32;
export const KEY_FILE_LEN = 1 + SALT_LEN + IV_LEN + SK_LEN + 16;

export async function encryptSecretKey(secretKey: Uint8Array, password: string): Promise<Uint8Array> {
  if (secretKey.length !== SK_LEN) throw new RangeError(`secret key must be ${SK_LEN} bytes`);
  if (password.length === 0) throw new RangeError('password must not be empty');
  const file = new Uint8Array(KEY_FILE_LEN);
  file[0] = VERSION;
  crypto.getRandomValues(file.subarray(1, 1 + SALT_LEN + IV_LEN));
  const head = file.subarray(0, 1 + SALT_LEN);
  const iv = file.subarray(1 + SALT_LEN, 1 + SALT_LEN + IV_LEN);
  const key = await deriveKey(password, head.subarray(1));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, key, secretKey.slice());
  file.set(new Uint8Array(ct), 1 + SALT_LEN + IV_LEN);
  return file;
}

// Throws on a wrong password or a corrupted file: never returns a garbage key.
export async function decryptSecretKey(file: Uint8Array, password: string): Promise<Uint8Array> {
  if (file.length !== KEY_FILE_LEN || file[0] !== VERSION) throw new Error('not a Fala key file');
  const head = file.slice(0, 1 + SALT_LEN);
  const iv = file.slice(1 + SALT_LEN, 1 + SALT_LEN + IV_LEN);
  const key = await deriveKey(password, head.subarray(1));
  try {
    const sk = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: head },
      key,
      file.slice(1 + SALT_LEN + IV_LEN),
    );
    return new Uint8Array(sk);
  } catch {
    throw new Error('wrong password or corrupted key file');
  }
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
