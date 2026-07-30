import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Empty from '../../components/common/Empty.jsx';
import Loading from '../../components/common/Loading.jsx';
import { cancelMyOrder, getMyOrder } from '../../services/orderService.js';
import { apiMessage, money } from '../../utils/helpers.js';

export default function OrderDetails() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(
    (signal) => getMyOrder(id, signal ? { signal } : {})
      .then(({ data }) => {
        if (!data?.order) {
          throw new Error('Order data is unavailable.');
        }
        setOrder(data.order);
        setError('');
      })
      .catch((requestError) => {
        if (!signal?.aborted) setError(apiMessage(requestError, 'Unable to load order.'));
      }),
    [id],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (!order && !error) return <main className="wrap"><Loading text="Loading order…" /></main>;
  if (error) return <main className="wrap"><Empty title="Order unavailable" text={error} action="Retry" onAction={() => load()} /></main>;

  const cancellable = ['Pending', 'Processing'].includes(order.orderStatus);
  return (
    <main className="wrap simple">
      <div className="breadcrumbs">My orders / #{order._id.slice(-8)}</div>
      <h1>Order #{order._id.slice(-8).toUpperCase()}</h1>
      <p className="intro">{order.orderStatus} · {order.paymentStatus} · {money(order.grandTotal)}</p>
      <section className="table-card">
        {(order.products || []).map((item) => (
          <div className="cart-line" key={item._id}>
            <img src={item.image} alt={item.title} />
            <div><b>{item.title}</b><p>Qty {item.quantity} · {item.status}</p></div>
            <strong>{money(item.unitPrice * item.quantity)}</strong>
          </div>
        ))}
      </section>
      <section className="order-summary">
        <h3>Shipping details</h3>
        <p>{order.shippingAddress?.fullName}<br />{order.shippingAddress?.address}<br />{order.shippingAddress?.city}, {order.shippingAddress?.pincode}</p>
      </section>
      {cancellable && (
        <button
          className="button"
          onClick={async () => {
            try {
              await cancelMyOrder(order._id);
              toast.success('Order cancelled');
              load();
            } catch (requestError) {
              toast.error(apiMessage(requestError, 'Unable to cancel order.'));
            }
          }}
        >
          Cancel order
        </button>
      )}
    </main>
  );
}
