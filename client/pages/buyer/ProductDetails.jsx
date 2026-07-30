import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { FiCheck, FiHeart, FiTruck } from 'react-icons/fi';
import Empty from '../../components/common/Empty.jsx';
import Loading from '../../components/common/Loading.jsx';
import Stars from '../../components/common/Stars.jsx';
import useAuth from '../../hooks/useAuth.js';
import useCart from '../../hooks/useCart.js';
import useWishlist from '../../hooks/useWishlist.js';
import { getProductById } from '../../services/productService.js';
import { createReview, getProductReviews, removeReview } from '../../services/reviewService.js';
import { apiMessage, currentUser, money } from '../../utils/helpers.js';

export default function ProductDetails() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [count, setCount] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const { add, busy } = useCart();
  const { products, toggle } = useWishlist();
  const { authenticated } = useAuth();

  const load = useCallback(async (signal) => {
    setLoading(true);
    try {
      const [{ data: productData }, { data: reviewData }] = await Promise.all([
        getProductById(id, signal ? { signal } : {}),
        getProductReviews(id, {}, signal ? { signal } : {}),
      ]);
      setProduct(productData);
      setReviews(Array.isArray(reviewData?.reviews) ? reviewData.reviews : []);
      setError('');
    } catch (requestError) {
      if (!signal?.aborted) setError(apiMessage(requestError, 'Unable to load this product.'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (loading) return <main className="wrap"><Loading text="Loading product…" /></main>;
  if (error || !product) {
    return <main className="wrap"><Empty title="Product unavailable" text={error || 'This product no longer exists.'} action={error ? "Retry" : "Back to shop"} onAction={error ? () => load() : undefined} /></main>;
  }

  const saved = products.some((item) => item._id === product._id);
  const price = product.discountPrice ?? product.price;

  const submitReview = async (event) => {
    event.preventDefault();
    try {
      await createReview({ productId: product._id, rating, comment });
      toast.success('Review published');
      setComment('');
      await load();
    } catch (requestError) {
      toast.error(apiMessage(requestError, 'Unable to publish review.'));
    }
  };

  return (
    <main className="wrap details">
      <div className="breadcrumbs">Shop / {product.category} / {product.title}</div>
      <div className="detail-grid">
        <div className="gallery">
          {product.images?.[0] ? <img src={product.images[0]} alt={product.title} /> : <div className="product-image-empty">No product image available</div>}
          <div>{product.images?.slice(1).map((image) => <img key={image} src={image} alt="Product detail" />)}</div>
        </div>
        <div className="purchase">
          <p className="eyebrow">{product.seller?.name || 'Independent maker'}</p>
          <h1>{product.title}</h1>
          <div className="review-line"><Stars value={product.ratings} /> <u>{product.reviews || 0} reviews</u></div>
          <strong className="price">{money(price)} {product.discountPrice && <del>{money(product.price)}</del>}</strong>
          <p>{product.description}</p>
          <div className="buy-row">
            <div className="stepper">
              <button disabled={count <= 1} onClick={() => setCount(count - 1)}>−</button>
              <span>{count}</span>
              <button disabled={count >= product.stock} onClick={() => setCount(count + 1)}>+</button>
            </div>
            <button className="button" disabled={busy || !product.stock} onClick={() => add(product, count)}>
              {product.stock ? `Add to bag · ${money(price * count)}` : 'Out of stock'}
            </button>
            <button className="icon-button" onClick={() => toggle(product)} aria-label="Toggle wishlist">
              <FiHeart fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>
          <div className="assurances">
            <span><FiTruck /> Free shipping over $75</span>
            <span><FiCheck /> Secure checkout</span>
          </div>
        </div>
      </div>
      <section className="product-description">
        <h2>Customer reviews</h2>
        <Stars value={product.ratings} />
        <p>Based on {product.reviews || 0} verified reviews</p>
        {reviews.map((review) => (
          <article className="table-card" key={review._id}>
            <b>{review.user?.name}</b>
            <Stars value={review.rating} />
            <p>{review.comment}</p>
            <small>Verified purchase · {new Date(review.createdAt).toLocaleDateString()}</small>
            {currentUser()?._id === review.user?._id && (
              <button onClick={async () => { await removeReview(review._id); await load(); }}>Delete</button>
            )}
          </article>
        ))}
        {!reviews.length && <Empty title="No reviews yet" text="Reviews from verified buyers will appear here." />}
        {authenticated && (
          <form className="review-form" onSubmit={submitReview}>
            <h3>Leave a review</h3>
            <label>
              Your rating{' '}
              <select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
                {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} star{value > 1 ? 's' : ''}</option>)}
              </select>
            </label>
            <textarea value={comment} onChange={(event) => setComment(event.target.value)} minLength="3" maxLength="1000" placeholder="What did you love about it?" required />
            <button className="button">Publish review</button>
          </form>
        )}
      </section>
    </main>
  );
}
