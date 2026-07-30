import React from 'react';
import { FiHeart } from 'react-icons/fi';
import Empty from '../../components/common/Empty.jsx';
import Loading from '../../components/common/Loading.jsx';
import ProductCard from '../../components/product/ProductCard.jsx';
import useWishlist from '../../hooks/useWishlist.js';

export default function Wishlist() {
  const { products, busy, error, refresh } = useWishlist();

  return (
    <main className="wrap simple">
      <p className="eyebrow">Your Artisan’s Corner</p>
      <h1>Wishlist</h1>
      {busy && !products.length ? <Loading text="Loading wishlist…" /> : error ? (
        <Empty icon={<FiHeart />} title="Wishlist unavailable" text={error} action="Retry" onAction={() => refresh(true)} />
      ) : products.length ? (
        <div className="product-grid">
          {products.map((product) => <ProductCard product={product} key={product._id} />)}
        </div>
      ) : <Empty icon={<FiHeart />} title="Your wishlist is waiting" text="Save pieces you love to find them later." action="Browse the marketplace" />}
    </main>
  );
}
