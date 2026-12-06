// Lets plain `node` load the workspace TS sources, whose relative imports have no extension.
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function resolve(s, c, n) {
      try { return await n(s, c); } catch (e) {
        if (s.startsWith('.') && !/\\.[a-z]+$/.test(s)) return n(s + '.ts', c);
        throw e;
      }
    }`),
);
