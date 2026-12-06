import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('fala', {
  platform: process.platform,
  keyStatus: () => ipcRenderer.invoke('key:status'),
  unlockKey: (password: string) => ipcRenderer.invoke('key:unlock', password),
  lockKey: () => ipcRenderer.invoke('key:lock'),
  signBroadcast: (state: unknown) => ipcRenderer.invoke('broadcast:sign', state),
});
