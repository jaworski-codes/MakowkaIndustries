import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { join } from 'node:path';
import type { RegionState } from '@fala/protocol';
import { DEMO_KEY_ID, createSigner } from './signer';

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
  ipcMain.handle('key:lock', async (e) => {
    if (fromOurWindow(e)) await signer.lock();
  });
  // The renderer gets a summary only; signed frames never leave the main process.
  ipcMain.handle('broadcast:sign', async (e, state: RegionState) => {
    if (!fromOurWindow(e)) return { ok: false, reason: 'forbidden' };
    const r = await signer.sign(state);
    if (!r.ok) return r;
    const { frames, ...summary } = r;
    return { ...summary, frames: frames.length };
  });
}
