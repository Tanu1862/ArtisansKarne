import React from 'react';
import { Link } from 'react-router-dom';
import Empty from '../../components/common/Empty.jsx';
import Loading from '../../components/common/Loading.jsx';
import useApiRequest from '../../hooks/useApiRequest.js';
import { getMyOrders } from '../../services/orderService.js';
import { money } from '../../utils/helpers.js';

export default function Orders() {
  const state = useApiRequest(
    (signal) => getMyOrders({}, { signal }),
    { errorMessage: 'Unable to load orders.' },
  );
  const orders = Array.isArray(state.data?.orders) ? state.data.orders : [];

  if (state.loading) return <main className="wrap"><Loading text="Loading orders…" /></main>;

  return (
    <main className="wrap simple">
      <p className="eyebrow">Your Artisan’s Corner</p>
      <h1>My orders</h1>
      {state.error ? <Empty title="Orders unavailable" text={state.error} action="Retry" onAction={state.retry} /> : orders.length ? (
        <div className="table-card">
          <div className="table-row table-head">
            <span>Order</span><span>Date</span><span>Status</span><span>Total</span>
          </div>
          {orders.map((order) => (
            <Link className="table-row" to={`/orders/${order._id}`} key={order._id}>
              <span>#{order._id.slice(-8).toUpperCase()}</span>
              <span>{new Date(order.createdAt).toLocaleDateString()}</span>
              <span className="status">{order.orderStatus}</span>
              <span>{money(order.grandTotal)}</span>
            </Link>
          ))}
        </div>
      ) : <Empty title="No orders yet" text="Your handmade finds will appear here." action="Browse the marketplace" />}
    </main>
  );
}
