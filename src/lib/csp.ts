const MAPS_SCRIPT = "https://maps.googleapis.com";
const MAPS_IMAGES = "https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com";

export function buildCsp(nonce: string, options: { dev: boolean; realtimeUrl?: string }) {
  const socket = options.realtimeUrl
    ? new URL(options.realtimeUrl).origin.replace(/^http/, "ws")
    : "";
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${options.dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${options.dev ? "'unsafe-inline'" : `'nonce-${nonce}'`} https://fonts.googleapis.com`,
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' blob: data: ${MAPS_IMAGES}`,
    "font-src 'self' https://fonts.gstatic.com",
    `connect-src 'self' ${MAPS_SCRIPT} https://*.googleapis.com https://*.gstatic.com https://*.google.com data: blob: ${socket}`.trim(),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
  ];
  return directives.join("; ");
}
