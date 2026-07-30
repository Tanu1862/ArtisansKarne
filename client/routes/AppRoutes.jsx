import React, { lazy, Suspense, useEffect, useState } from "react";
import {
  Link,
  Route,
  Routes,
  useSearchParams,
} from "react-router-dom";

import Empty from "../components/common/Empty.jsx";
import Loading from "../components/common/Loading.jsx";
import { getMyOrder } from "../services/orderService.js";
import { apiMessage } from "../utils/helpers.js";

import Guard from "./Guard.jsx";

const Auth = lazy(() => import("../pages/auth/Auth.jsx"));
const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboard.jsx"));
const SellerDashboard = lazy(() => import("../pages/seller/SellerDashboard.jsx"));
const BecomeSeller = lazy(() => import("../pages/buyer/BecomeSeller.jsx"));
const Cart = lazy(() => import("../pages/buyer/Cart.jsx"));
const Checkout = lazy(() => import("../pages/buyer/Checkout.jsx"));
const Home = lazy(() => import("../pages/buyer/Home.jsx"));
const OrderDetails = lazy(() => import("../pages/buyer/OrderDetails.jsx"));
const Orders = lazy(() => import("../pages/buyer/Orders.jsx"));
const ProductDetails = lazy(() => import("../pages/buyer/ProductDetails.jsx"));
const Products = lazy(() => import("../pages/buyer/Products.jsx"));
const Profile = lazy(() => import("../pages/buyer/Profile.jsx"));
const Wishlist = lazy(() => import("../pages/buyer/Wishlist.jsx"));
const NotificationsPage = lazy(() => import("../pages/NotificationsPage.jsx"));
const MyReviews = lazy(() => import("../pages/buyer/MyReviews.jsx"));

function PaymentSuccess() {
  const [params] = useSearchParams();
  const id = params.get("order");
  const [state, setState] = useState({
    order: null,
    loading: Boolean(id),
    error: id ? "" : "The order reference is missing.",
  });

  useEffect(() => {
    if (!id) return;

    const controller = new AbortController();
    getMyOrder(id, { signal: controller.signal })
      .then(({ data }) => {
        if (data?.order?.paymentStatus !== "Paid") {
          setState({
            order: null,
            loading: false,
            error: "Payment confirmation is still pending.",
          });
          return;
        }
        setState({
          order: data.order,
          loading: false,
          error: "",
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState({
          order: null,
          loading: false,
          error: apiMessage(error, "Unable to verify this payment."),
        });
      });

    return () => controller.abort();
  }, [id]);

  if (state.loading) {
    return <main className="wrap"><Loading text="Verifying payment…" /></main>;
  }

  if (state.error) {
    return <main className="wrap"><Empty title="Payment not confirmed" text={state.error} action="View my orders" to="/orders" /></main>;
  }

  return (
    <main className="wrap simple">
      <p className="eyebrow">Payment successful</p>

      <h1>Order confirmed</h1>

      <p className="intro">
        Your payment is complete and your makers have been notified.
      </p>

      {state.order && (
        <Link className="button" to={`/orders/${id}`}>
          View order
        </Link>
      )}
    </main>
  );
}

function NotFound() {
  return (
    <main className="wrap">
      <Empty
        title="Page not found"
        text="The page you requested does not exist."
        action="Back to home"
        to="/"
      />
    </main>
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<main className="wrap"><Loading text="Preparing your experience…" /></main>}>
      <Routes>
      <Route path="/" element={<Home />} />

      <Route path="/products" element={<Products />} />

      <Route
        path="/products/:id"
        element={<ProductDetails />}
      />

      <Route path="/cart" element={<Cart />} />

      <Route
        path="/checkout"
        element={
          <Guard>
            <Checkout />
          </Guard>
        }
      />

      <Route
        path="/payment-success"
        element={
          <Guard>
            <PaymentSuccess />
          </Guard>
        }
      />

      <Route path="/login" element={<Auth />} />

      <Route
        path="/register"
        element={<Auth mode="register" />}
      />

      <Route
        path="/forgot-password"
        element={<Auth mode="forgot" />}
      />

      <Route
        path="/reset-password"
        element={<Auth mode="reset" />}
      />

      <Route path="/wishlist" element={<Wishlist />} />

      <Route
        path="/orders"
        element={
          <Guard>
            <Orders />
          </Guard>
        }
      />

      <Route
        path="/orders/:id"
        element={
          <Guard>
            <OrderDetails />
          </Guard>
        }
      />

      <Route
        path="/profile"
        element={
          <Guard>
            <Profile />
          </Guard>
        }
      />

      <Route path="/addresses" element={<Guard><Profile /></Guard>} />
      <Route path="/notifications" element={<Guard><NotificationsPage /></Guard>} />
      <Route path="/reviews" element={<Guard><MyReviews /></Guard>} />

      <Route
        path="/become-seller"
        element={<BecomeSeller />}
      />

      <Route
        path="/dashboard/*"
        element={
          <Guard roles={["seller", "admin"]}>
            <SellerDashboard />
          </Guard>
        }
      />

      <Route
        path="/admin/*"
        element={
          <Guard roles={["admin"]}>
            <AdminDashboard />
          </Guard>
        }
      />

      <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
