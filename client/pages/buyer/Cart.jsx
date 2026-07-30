import React from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import Empty from '../../components/common/Empty.jsx';
import Loading from '../../components/common/Loading.jsx';
import useCart from '../../hooks/useCart.js';
import { money } from '../../utils/helpers.js';

export default function Cart() {
  const { items, busy, error, update, remove, clear, refresh } = useCart();
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = subtotal >= 75 ? 0 : 8.95;
  const tax = subtotal * 0.08;

  return (
    <main className="wrap cart-page">
      <div>
        <p className="eyebrow">Your collection</p>
        <h1>Shopping bag <small>({items.length})</small></h1>
        {busy && !items.length ? <Loading text="Loading cart…" /> : error ? <Empty title="Cart unavailable" text={error} action="Retry" onAction={() => refresh(true)} /> : items.length ? items.map((item) => (
          <div className="cart-line" key={item.id}>
            <img src={item.image} alt={item.title} />
            <div>
              <b>{item.title}</b>
              <p>{item.seller}</p>
              <button disabled={busy} onClick={() => remove(item)}>Remove</button>
            </div>
            <div className="stepper">
              <button disabled={busy || item.quantity <= 1} onClick={() => update(item, item.quantity - 1)}>−</button>
              <span>{item.quantity}</span>
              <button disabled={busy || item.quantity >= item.stock} onClick={() => update(item, item.quantity + 1)}>+</button>
            </div>
            <strong>{money(item.price * item.quantity)}</strong>
          </div>
        )) : <Empty title="Your bag is waiting" text="Find a little something made with care." action="Browse the marketplace" />}
      </div>
      {items.length > 0 && (
        <aside className="order-summary">
          <h3>Order summary</h3>
          <p>Subtotal <b>{money(subtotal)}</b></p>
          <p>Shipping <b>{money(shipping)}</b></p>
          <p>Estimated tax <b>{money(tax)}</b></p>
          <hr />
          <h3>Total <b>{money(subtotal + shipping + tax)}</b></h3>
          <Link className="button" to="/checkout">Checkout securely <FiArrowRight /></Link>
          <button className="link-btn" disabled={busy} onClick={clear}>Clear cart</button>
        </aside>
      )}
    </main>
  );
}
