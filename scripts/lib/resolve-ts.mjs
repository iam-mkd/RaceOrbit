// The app's sources import without extensions (Vite resolves them). Import this first in a script
// that loads them with Node's type stripping: it resolves those imports to .ts files.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
});
