import{__ns as R}from"./react.js";
export function createPortal(children, container, key) {
  return { $$typeof: Symbol.for("react.portal"), key: key == null ? null : "" + key, children, containerInfo: container, implementation: null };
}
export function flushSync(fn, a) { if (typeof fn === "function") fn(a); }
export const version = "19.3.1";
export const __DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = {};
export const unstable_batchedUpdates = (fn) => fn();
export default R;
