export function getProductAction(product, user, authLoading, sessionError) {
  if (authLoading) return 'loading';
  if (sessionError) return 'error';
  if (user && String(user._id) === String(product.seller)) return 'edit';
  if (product.status !== 'Available') return 'unavailable';
  if (!user) return 'login';
  return 'offer';
}
