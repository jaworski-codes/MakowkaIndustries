import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('fala', {
  platform: process.platform,
  keyStatus: () => ipcRenderer.invoke('key:status'),
  unlockKey: (password: string) => ipcRenderer.invoke('key:unlock', password),
  lockKey: () => ipcRenderer.invoke('key:lock'),
  keyForged: () => ipcRenderer.invoke('key:forged'),
  setKeyForged: (on: boolean) => ipcRenderer.invoke('key:setForged', on),
  prepareBroadcast: (state: unknown, validMinutes: number) => ipcRenderer.invoke('broadcast:prepare', state, validMinutes),
});
