// Server security helpers: the CSRF/origin guard. Pure, so security.test.js can test it without a server.

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// True only for the local machine. IPv4-mapped IPv6 (::ffff:127.0.0.1) is
// unwrapped first.
export const isLoopbackAddress = (addr) => {
  if (!addr) return false;
  const a = String(addr).replace(/^::ffff:/i, "");
  return a === "::1" || a === "127.0.0.1" || /^127\./.test(a);
};

// Decide whether a state-changing request may proceed (CSRF / drive-by guard).
// Allowed: safe methods; same-origin app writes (Origin host === Host); and
// native clients with no Origin BUT only from loopback. A foreign Origin, or a
// no-Origin write from a non-loopback host (the hostile-LAN case the Origin
// check can't see), is rejected. Returns { allowed, reason }.
export const crossOriginWriteAllowed = ({ method, origin, host, remoteAddress, allowAll = false }) => {
  if (allowAll) return { allowed: true, reason: "override" };
  if (SAFE_METHODS.has(String(method || "").toUpperCase())) return { allowed: true, reason: "safe-method" };

  if (!origin) {
    return isLoopbackAddress(remoteAddress)
      ? { allowed: true, reason: "loopback" }
      : { allowed: false, reason: "no-origin-nonloopback" };
  }

  let originHost;
  try {
    originHost = new URL(origin).host;
  } catch {
    return { allowed: false, reason: "invalid-origin" };
  }
  return originHost === host
    ? { allowed: true, reason: "same-origin" }
    : { allowed: false, reason: "cross-origin" };
};
