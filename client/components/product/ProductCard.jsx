import React, { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiEye, FiHeart, FiShoppingBag, FiX } from 'react-icons/fi';
import useCart from '../../hooks/useCart.js';
import useWishlist from '../../hooks/useWishlist.js';
import { money } from '../../utils/helpers.js';
import Stars from '../common/Stars.jsx';

function ProductCard({ product }) {
  const [quickView, setQuickView] = useState(false);
  const { add, busy } = useCart();
  const { products, toggle } = useWishlist();
  const saved = products.some((item) => item._id === product._id);
  const price = product.discountPrice ?? product.price;
  const discount = product.discountPrice && product.price
    ? Math.round((1 - product.discountPrice / product.price) * 100)
    : 0;

  return (
    <>
      <article className="product">
        <div className="product-img">
          <Link to={`/products/${product._id}`} aria-label={`View ${product.title}`}>
            {product.images?.[0] ? <img loading="lazy" src={product.images[0]} alt={product.title} /> : <span className="product-image-empty">No image available</span>}
          </Link>
          <button className={`wishlist-toggle ${saved ? 'saved' : ''}`} type="button" aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={saved} onClick={() => toggle(product)}>
            <FiHeart fill={saved ? 'currentColor' : 'none'} />
          </button>
          {discount > 0 && <em>−{discount}%</em>}
          <span className={`stock-chip ${product.stock > 0 ? 'in-stock' : 'sold-out'}`}>
            {product.stock > 0 ? 'In stock' : 'Sold out'}
          </span>
          <button className="quick-view-trigger" type="button" onClick={() => setQuickView(true)}>
            <FiEye /> Quick view
          </button>
        </div>
        <div className="product-copy">
          <p className="maker-line">
            <span>{product.seller?.name || 'Independent maker'}</span>
            {product.seller && <i>Verified</i>}
          </p>
          <Link to={`/products/${product._id}`}>{product.title}</Link>
          <div className="product-meta"><Stars value={product.ratings} /><span>{product.stock > 0 ? `${product.stock} available` : 'Unavailable'}</span></div>
          <div className="product-price">
            <strong>{money(price)} {product.discountPrice && <del>{money(product.price)}</del>}</strong>
            <button className="quick" disabled={busy || product.stock < 1} onClick={() => add(product)} aria-label={`Add ${product.title} to bag`}>
              <FiShoppingBag /> <span>{product.stock ? 'Add' : 'Sold out'}</span>
            </button>
          </div>
        </div>
      </article>

      {quickView && (
        <div className="modal-backdrop quick-view-modal" role="presentation" onMouseDown={() => setQuickView(false)}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby={`quick-${product._id}`} onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" aria-label="Close quick view" onClick={() => setQuickView(false)}><FiX /></button>
            <div className="quick-view-grid">
              <div className="quick-view-image">
                {product.images?.[0] ? <img src={product.images[0]} alt={product.title} /> : <span className="product-image-empty">No image available</span>}
              </div>
              <div>
                <p className="eyebrow">{product.seller?.name || 'Independent maker'}</p>
                <h2 id={`quick-${product._id}`}>{product.title}</h2>
                <Stars value={product.ratings} />
                <strong className="quick-view-price">{money(price)}</strong>
                <p>{product.description || 'A thoughtfully made piece from an independent artisan.'}</p>
                <button className="button" disabled={busy || product.stock < 1} onClick={() => add(product)}>
                  <FiShoppingBag /> {product.stock ? 'Add to bag' : 'Out of stock'}
                </button>
                <Link className="text-link" to={`/products/${product._id}`}>View full details →</Link>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export default memo(ProductCard);
