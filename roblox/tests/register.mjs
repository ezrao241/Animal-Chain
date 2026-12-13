// Lets Node run the shared roblox-ts modules straight from src/shared: extensionless imports resolve to .ts, and the
// few Luau globals they use (math.*) are provided.
import { register } from "node:module";
register("data:text/javascript," + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if ((spec.startsWith("./") || spec.startsWith("../")) && !/\\.[cm]?[jt]s$/.test(spec)) {
    try { return await next(spec + ".ts", ctx); } catch {}
  }
  return next(spec, ctx);
}`));
globalThis.math = { floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max, sqrt: Math.sqrt, abs: Math.abs, huge: Infinity, pi: Math.PI,
  clamp: (x, lo, hi) => Math.max(lo, Math.min(hi, x)) };
