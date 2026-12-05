import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('fala', {
  platform: process.platform,
});
