// UI navigation only. The API independently validates every protected operation.
export function routeAccess({ loading, user, requiredRole }) {
  if (loading) return { kind: 'loading' };
  if (!user || !['customer','admin'].includes(user.role)) return { kind: 'redirect', to: requiredRole === 'admin' ? '/admin/login' : '/login' };
  if (user.role !== requiredRole) return { kind: 'redirect', to: user.role === 'admin' ? '/admin' : '/dashboard' };
  return { kind: 'allow' };
}
