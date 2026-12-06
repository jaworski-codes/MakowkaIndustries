import { readFile, rename, writeFile } from 'node:fs/promises';
import { buildBroadcast, decryptSecretKey, generateKeyPair, toHex, type RegionState } from '@fala/protocol';
import { TEST_KEY } from '@fala/protocol/testing';
import { nextIssue, parseIssueRecord, type IssueRecord } from './issue';

export const DEMO_KEY_ID = 0;
/** BHL-107: the validity the operator may choose. At least 30 min because SPEC re-signs at < 15 min left; at most 1 h (THREATS T13). */
export const VALIDITY_MINUTES = [30, 60] as const;
export type ValidMinutes = (typeof VALIDITY_MINUTES)[number];
export const DEFAULT_VALID_MINUTES: ValidMinutes = 60;

export const isValidMinutes = (v: unknown): v is ValidMinutes => VALIDITY_MINUTES.some((m) => m === v);

export type UnlockResult = { ok: true } | { ok: false; reason: string };

export type SignResult =
  | { ok: true; messageId: number; issuedAt: number; validUntil: number; frames: Uint8Array[]; clockBehind: boolean; forged: boolean }
  | { ok: false; reason: string };

type Options = { keyFile: string; issueFile: string; now?: () => number };

// The secret key lives only in this closure (main process); callers get signed frames, never the key.
export function createSigner({ keyFile, issueFile, now = () => Date.now() / 1000 }: Options) {
  let secretKey: Uint8Array | null = null;
  // Demo only (BHL-99): a random key under the demo key ID, as an attacker posing as the sender. Never on disk.
  let forgedKey: Uint8Array | null = null;

  // One operation at a time: two signs in flight would read the same counter and issue the same message ID.
  let queue: Promise<unknown> = Promise.resolve();
  function serial<A extends unknown[], R>(fn: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
    return (...args) => {
      const run = queue.then(() => fn(...args));
      queue = run.catch(() => {});
      return run;
    };
  }

  function useForged(on: boolean): void {
    forgedKey?.fill(0);
    forgedKey = on ? generateKeyPair().secretKey : null;
  }

  function forget(): void {
    secretKey?.fill(0);
    secretKey = null;
    useForged(false);
  }

  async function unlock(password: unknown): Promise<UnlockResult> {
    forget();
    if (typeof password !== 'string' || password.length === 0) return { ok: false, reason: 'Wpisz hasło do klucza.' };
    let file: Uint8Array;
    try {
      file = new Uint8Array(await readFile(keyFile));
    } catch {
      return { ok: false, reason: `Brak pliku klucza: ${keyFile}` };
    }
    let sk: Uint8Array;
    try {
      sk = await decryptSecretKey(file, password);
    } catch {
      return { ok: false, reason: 'Złe hasło albo uszkodzony plik klucza. Nic nie zostanie nadane.' };
    }
    if (toHex(sk) === TEST_KEY.secretKeyHex) {
      sk.fill(0);
      return { ok: false, reason: 'To publiczny klucz testowy ze SPEC. Na demo podpisuje tylko klucz z tools/keys/keygen.mts.' };
    }
    secretKey = sk;
    return { ok: true };
  }

  async function readIssue(): Promise<IssueRecord | undefined | null> {
    let text: string;
    try {
      text = await readFile(issueFile, 'utf8');
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'ENOENT' ? undefined : null;
    }
    try {
      return parseIssueRecord(JSON.parse(text));
    } catch {
      return null;
    }
  }

  async function sign(state: RegionState, validMinutes: ValidMinutes = DEFAULT_VALID_MINUTES): Promise<SignResult> {
    if (!isValidMinutes(validMinutes)) return { ok: false, reason: `Niedozwolona ważność: ${String(validMinutes)} min.` };
    if (!secretKey) return { ok: false, reason: 'Klucz jest zablokowany. Bez klucza konsola nie nadaje.' };
    const last = await readIssue();
    if (last === null) {
      return { ok: false, reason: `Zapisany licznik wiadomości jest uszkodzony (${issueFile}). Nie podpisuję, żeby nie powtórzyć ID.` };
    }
    const issue = nextIssue(last, now());
    if (!issue.ok) {
      return {
        ok: false,
        reason: `Zegar komputera jest ${issue.behindMinutes} min za ostatnią podpisaną wiadomością. Popraw zegar albo świadomie usuń plik z zapisanym czasem wydania: ${issueFile}`,
      };
    }

    let frames: Uint8Array[];
    try {
      frames = buildBroadcast(
        state,
        issue.messageId,
        { keyId: DEMO_KEY_ID, issuedAt: issue.issuedAt, validMinutes },
        forgedKey ?? secretKey,
      );
    } catch (e) {
      return { ok: false, reason: `Stanu rejonu nie da się zakodować: ${(e as Error).message}` };
    }

    // A forgery leaves the counter alone: phones reject it, so the next real message may reuse its ID.
    if (!forgedKey) {
      // Persist before the frames leave, so a crash never reuses a message ID.
      const record: IssueRecord = { messageId: issue.messageId, issuedAt: issue.issuedAt };
      try {
        await writeFile(`${issueFile}.tmp`, JSON.stringify(record));
        await rename(`${issueFile}.tmp`, issueFile);
      } catch {
        return { ok: false, reason: `Nie da się zapisać licznika wiadomości (${issueFile}). Nie nadaję.` };
      }
    }

    return {
      ok: true,
      messageId: issue.messageId,
      issuedAt: issue.issuedAt,
      validUntil: issue.issuedAt + validMinutes * 60,
      frames,
      clockBehind: issue.clockBehind,
      forged: forgedKey !== null,
    };
  }

  return {
    unlock: serial(unlock),
    sign: serial(sign),
    lock: serial(async () => forget()),
    isUnlocked: () => secretKey !== null,
    setForged: serial(async (on: boolean) => {
      if (secretKey) useForged(on);
      return forgedKey !== null;
    }),
    isForged: () => forgedKey !== null,
  };
}
