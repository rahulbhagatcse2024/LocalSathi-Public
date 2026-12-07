export function localAuthPath(value) {
  if (typeof value !== 'string') return '/dashboard';
  return /^\/(jobs(?:\/[a-z0-9-]+)?|workers|post-job|dashboard)(\?[A-Za-z0-9_=&%.-]+)?$/.test(value) ? value : '/dashboard';
}
