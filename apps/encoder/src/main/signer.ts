import { readFile, rename, writeFile } from 'node:fs/promises';
import { buildBroadcast, decryptSecretKey, type RegionState } from '@fala/protocol';
import { nextIssue, parseIssueRecord, type IssueRecord } from './issue';

export const DEMO_KEY_ID = 0;
export const DEFAULT_VALID_MINUTES = 60;

export type UnlockResult = { ok: true } | { ok: false; reason: string };

export type SignResult =
  | { ok: true; messageId: number; issuedAt: number; validUntil: number; frames: Uint8Array[]; clockBehind: boolean }
  | { ok: false; reason: string };

type Options = { keyFile: string; issueFile: string; now?: () => number };

// The secret key lives only in this closure (main process); callers get signed frames, never the key.
export function createSigner({ keyFile, issueFile, now = () => Date.now() / 1000 }: Options) {
  let secretKey: Uint8Array | null = null;

  async function unlock(password: unknown): Promise<UnlockResult> {
    if (typeof password !== 'string' || password.length === 0) return { ok: false, reason: 'Wpisz hasło do klucza.' };
    let file: Uint8Array;
    try {
      file = new Uint8Array(await readFile(keyFile));
    } catch {
      return { ok: false, reason: `Brak pliku klucza: ${keyFile}` };
    }
    try {
      secretKey = await decryptSecretKey(file, password);
      return { ok: true };
    } catch {
      secretKey = null;
      return { ok: false, reason: 'Złe hasło albo uszkodzony plik klucza. Nic nie zostanie nadane.' };
    }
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

  async function sign(state: RegionState): Promise<SignResult> {
    if (!secretKey) return { ok: false, reason: 'Klucz jest zablokowany. Bez klucza konsola nie nadaje.' };
    const last = await readIssue();
    if (last === null) {
      return { ok: false, reason: `Zapisany licznik wiadomości jest uszkodzony (${issueFile}). Nie podpisuję, żeby nie powtórzyć ID.` };
    }
    const issue = nextIssue(last, now());
    if (!issue.ok) return issue;

    let frames: Uint8Array[];
    try {
      frames = buildBroadcast(
        state,
        issue.messageId,
        { keyId: DEMO_KEY_ID, issuedAt: issue.issuedAt, validMinutes: DEFAULT_VALID_MINUTES },
        secretKey,
      );
    } catch (e) {
      return { ok: false, reason: `Stanu rejonu nie da się zakodować: ${(e as Error).message}` };
    }

    // Persist before the frames leave, so a crash never reuses a message ID.
    const record: IssueRecord = { messageId: issue.messageId, issuedAt: issue.issuedAt };
    try {
      await writeFile(`${issueFile}.tmp`, JSON.stringify(record));
      await rename(`${issueFile}.tmp`, issueFile);
    } catch {
      return { ok: false, reason: `Nie da się zapisać licznika wiadomości (${issueFile}). Nie nadaję.` };
    }

    return {
      ok: true,
      messageId: issue.messageId,
      issuedAt: issue.issuedAt,
      validUntil: issue.issuedAt + DEFAULT_VALID_MINUTES * 60,
      frames,
      clockBehind: issue.clockBehind,
    };
  }

  return {
    unlock,
    sign,
    lock: () => {
      secretKey?.fill(0);
      secretKey = null;
    },
    isUnlocked: () => secretKey !== null,
  };
}
