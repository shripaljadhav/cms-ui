/** Avoid open redirects when using `location.state.from` after login/register. */
export function safePostAuthPath(from) {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//')) return '/dashboard'
  return from
}
