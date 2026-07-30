export const cartItems = (cart) =>
  (Array.isArray(cart?.items) ? cart.items : [])
    .filter((item) => item.product)
    .map((item) => ({
      id: item._id || item.product._id,
      productId: item.product._id,
      title: item.product.title,
      price: item.product.discountPrice ?? item.product.price,
      image: item.product.images?.[0] || '',
      seller: item.product.seller?.name || 'Independent maker',
      stock: item.product.stock,
      quantity: item.quantity,
    }));
