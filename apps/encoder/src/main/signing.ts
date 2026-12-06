import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { join } from 'node:path';
import type { RegionState } from '@fala/protocol';
import { SAMPLE_RATE, framesToSamples } from '../audio/ggwave';
import { createBroadcaster } from './broadcast';
import { DEMO_KEY_ID, createSigner, isValidMinutes } from './signer';

// keys/ at the repo root is where tools/keys/keygen.mts writes the demo key; FALA_KEY_FILE overrides it.
const keyFile = () => process.env['FALA_KEY_FILE'] ?? join(app.getAppPath(), '../../keys/demo.key.enc');

const fromOurWindow = (e: IpcMainInvokeEvent) => BrowserWindow.fromWebContents(e.sender) !== null;

export function registerSigning(): void {
  const signer = createSigner({
    keyFile: keyFile(),
    issueFile: join(app.getPath('userData'), `issue-key${DEMO_KEY_ID}.json`),
  });

  ipcMain.handle('key:status', (e) => fromOurWindow(e) && signer.isUnlocked());
  ipcMain.handle('key:unlock', (e, password: unknown) =>
    fromOurWindow(e) ? signer.unlock(password) : { ok: false, reason: 'forbidden' },
  );
  const broadcaster = createBroadcaster({ sign: signer.sign, toSamples: (frames) => framesToSamples(frames) });

  ipcMain.handle('key:forged', (e) => fromOurWindow(e) && signer.isForged());
  // The cached message was signed with the other key, so switching drops it.
  ipcMain.handle('key:setForged', async (e, on: unknown) => {
    if (!fromOurWindow(e) || typeof on !== 'boolean') return signer.isForged();
    await broadcaster.forget();
    return signer.setForged(on);
  });

  ipcMain.handle('key:lock', async (e) => {
    if (!fromOurWindow(e)) return;
    await broadcaster.forget();
    await signer.lock();
  });
  // Signing and the decision to sign again stay here; the renderer gets only the audio to play and a summary.
  ipcMain.handle('broadcast:prepare', async (e, state: RegionState, validMinutes: unknown) => {
    if (!fromOurWindow(e)) return { ok: false, reason: 'forbidden' };
    if (!isValidMinutes(validMinutes)) return { ok: false, reason: `Niedozwolona ważność: ${String(validMinutes)} min.` };
    const r = await broadcaster.prepare(state, validMinutes);
    return r.ok ? { ...r, sampleRate: SAMPLE_RATE } : r;
  });
}
