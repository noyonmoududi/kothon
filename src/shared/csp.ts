/**
 * Content Security Policy for every renderer page. The development policy only
 * adds what Vite hot reload needs; packaged builds always get the strict one.
 */
export function contentSecurityPolicy(isDevServer: boolean): string {
  const inline = isDevServer ? " 'unsafe-inline'" : ''
  const directives = [
    "default-src 'none'",
    `script-src 'self'${inline}`,
    `style-src 'self'${inline}`,
    "img-src 'self' data:",
    "font-src 'self'",
    isDevServer ? "connect-src 'self' ws://localhost:*" : "connect-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ]
  return directives.join('; ')
}
