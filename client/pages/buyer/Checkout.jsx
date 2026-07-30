import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import Empty from '../../components/common/Empty.jsx';
import Loading from '../../components/common/Loading.jsx';
import useApiRequest from '../../hooks/useApiRequest.js';
import useCart from '../../hooks/useCart.js';
import { createOrder } from '../../services/orderService.js';
import { confirmOrderPayment } from '../../services/paymentService.js';
import { getAddresses } from '../../services/userService.js';
import { stripePromise } from '../../utils/constants.js';
import { apiMessage, money } from '../../utils/helpers.js';

function PaymentForm({ order, onDone }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const checkoutKey = useRef(
    globalThis.crypto?.randomUUID?.() ||
      `checkout_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  );
  const navigate = useNavigate();

  const pay = async (event) => {
    event.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError('');
    const { error: submitError } = await elements.submit();
    if (submitError) {
      setError(submitError.message);
      setBusy(false);
      return;
    }
    const { error: paymentError, paymentIntent } = await stripe.confirmPayment({
      elements,
      clientSecret: order.payment.clientSecret,
      redirect: 'if_required',
    });
    if (paymentError) {
      setError(paymentError.message || 'Payment could not be completed.');
      setBusy(false);
      return;
    }
    if (!paymentIntent?.id) {
      setError('Stripe did not return a payment confirmation. Please try again.');
      setBusy(false);
      return;
    }
    try {
      await confirmOrderPayment(order._id, paymentIntent.id);
      onDone();
      navigate(`/payment-success?order=${order._id}`);
    } catch (requestError) {
      setError(apiMessage(requestError, 'Payment succeeded but order confirmation failed. Please contact support.'));
      setBusy(false);
    }
  };

  return (
    <form className="checkout-step" onSubmit={pay}>
      <PaymentElement />
      <p className="intro">Use Stripe test card 4242 4242 4242 4242 in development.</p>
      {error && <p className="form-error">{error}</p>}
      <button className="button" disabled={!stripe || busy}>
        {busy ? 'Processing payment…' : `Pay ${money(order.grandTotal)}`}
      </button>
    </form>
  );
}

export default function Checkout() {
  const { items, refresh } = useCart();
  const [shippingId, setShippingId] = useState('');
  const [billingId, setBillingId] = useState('');
  const [sameBilling, setSameBilling] = useState(true);
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const addressState = useApiRequest(
    (signal) => getAddresses({ signal }),
    { errorMessage: 'Unable to load saved addresses.' },
  );
  const addresses = useMemo(
    () => Array.isArray(addressState.data?.addresses)
      ? addressState.data.addresses
      : [],
    [addressState.data],
  );

  useEffect(() => {
    const selected = addresses.find((address) => address.isDefault)?._id || addresses[0]?._id || '';
    setShippingId(selected);
    setBillingId(selected);
  }, [addresses]);

  const create = async (event) => {
    event.preventDefault();
    const shippingAddress = addresses.find((address) => address._id === shippingId);
    const billingAddress = addresses.find((address) => address._id === billingId);
    if (!shippingAddress || (!sameBilling && !billingAddress)) {
      setError('Select complete shipping and billing addresses before continuing.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await createOrder(
        {
          shippingAddress,
          billingAddress: sameBilling ? shippingAddress : billingAddress,
        },
        checkoutKey.current,
      );
      setOrder({ ...data.order, payment: data.payment });
    } catch (requestError) {
      setError(apiMessage(requestError, 'Unable to create your order.'));
    } finally {
      setBusy(false);
    }
  };

  if (!items.length && !order) {
    return <main className="wrap"><Empty title="Your cart is empty" text="Add an item before checkout." action="Browse the marketplace" /></main>;
  }
  if (addressState.loading) {
    return <main className="wrap"><Loading text="Loading checkout…" /></main>;
  }
  if (addressState.error) {
    return <main className="wrap"><Empty title="Checkout unavailable" text={addressState.error} action="Retry" onAction={addressState.retry} /></main>;
  }

  return (
    <main className="checkout wrap">
      <div>
        <Link className="brand" to="/">artisan’s <i>corner</i></Link>
        <h1>Checkout</h1>
        {!order ? (
          <form onSubmit={create}>
            <div className="checkout-step">
              <h3>Delivery address</h3>
              {addresses.length ? (
                <select value={shippingId} onChange={(event) => setShippingId(event.target.value)}>
                  {addresses.map((address) => <option key={address._id} value={address._id}>{address.label}: {address.address}, {address.city}</option>)}
                </select>
              ) : <p>Add an address in your profile before checkout.</p>}
              <Link className="text-link" to="/profile">Manage addresses</Link>
            </div>
            <div className="checkout-step">
              <label><input type="checkbox" checked={sameBilling} onChange={(event) => setSameBilling(event.target.checked)} /> Billing address is the same as shipping</label>
              {!sameBilling && (
                <select value={billingId} onChange={(event) => setBillingId(event.target.value)}>
                  {addresses.map((address) => <option key={address._id} value={address._id}>{address.label}: {address.address}, {address.city}</option>)}
                </select>
              )}
            </div>
            {error && <p className="form-error">{error}</p>}
            <button className="button" disabled={busy || !shippingId || (!sameBilling && !billingId)}>
              {busy ? 'Preparing secure payment…' : 'Continue to payment'}
            </button>
          </form>
        ) : stripePromise && order.payment?.clientSecret ? (
          <Elements stripe={stripePromise} options={{ clientSecret: order.payment.clientSecret, appearance: { theme: 'stripe' } }}>
            <PaymentForm order={order} onDone={refresh} />
          </Elements>
        ) : <p className="form-error">Online payment is currently unavailable. Your order remains pending.</p>}
      </div>
      <aside className="checkout-summary">
        <h3>Order summary</h3>
        {items.map((item) => (
          <div key={item.id}>
            <img src={item.image} alt={item.title} />
            <span>{item.title}<small>Qty {item.quantity}</small></span>
            <b>{money(item.price * item.quantity)}</b>
          </div>
        ))}
        {order && <><hr /><p>Total <b>{money(order.grandTotal)}</b></p></>}
      </aside>
    </main>
  );
}
