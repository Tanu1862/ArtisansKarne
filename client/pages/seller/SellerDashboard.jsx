import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiAlertCircle, FiBarChart2, FiBox, FiDollarSign, FiGrid, FiHome, FiMenu,
  FiPlus, FiSettings, FiShoppingBag, FiTrash2, FiUser, FiX,
} from "react-icons/fi";

import Empty from "../../components/common/Empty.jsx";
import Loading from "../../components/common/Loading.jsx";
import useApiRequest from "../../hooks/useApiRequest.js";
import Profile from "../buyer/Profile.jsx";
import NotificationsPage from "../NotificationsPage.jsx";
import { getSellerAnalytics, getSellerDashboard, getSellerRevenue } from "../../services/dashboardService.js";
import { getSellerOrders, updateSellerOrderStatus } from "../../services/orderService.js";
import { createProduct, getSellerProducts, removeProduct, updateProduct } from "../../services/productService.js";
import { createStore, getMyStore, updateMyStore } from "../../services/storeService.js";
import { uploadImages } from "../../services/uploadService.js";
import { apiMessage } from "../../utils/helpers.js";
import "./seller.css";

const nav = [
  ["Overview", "/dashboard", FiHome],
  ["Products", "/dashboard/products", FiBox],
  ["Orders", "/dashboard/orders", FiShoppingBag],
  ["Analytics", "/dashboard/analytics", FiBarChart2],
  ["Earnings", "/dashboard/earnings", FiDollarSign],
  ["Store", "/dashboard/store", FiGrid],
  ["Profile", "/dashboard/profile", FiUser],
  ["Notifications", "/dashboard/notifications", FiAlertCircle],
  ["Settings", "/dashboard/settings", FiSettings],
];
const money = (value) => `$${Number(value || 0).toFixed(2)}`;
const statuses = ["Pending", "Confirmed", "Processing", "Packed", "Shipped", "Delivered", "Cancelled"];
const PRODUCT_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const PRODUCT_IMAGE_ACCEPT = PRODUCT_IMAGE_TYPES.join(",");
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_PRODUCT_IMAGES = 5;

function SellerShell({ children }) {
  const [drawer, setDrawer] = useState(false);
  const path = useLocation().pathname;
  return <div className="seller-app">
    <aside className={`seller-sidebar ${drawer ? "show" : ""}`}>
      <div className="seller-mark"><Link to="/">Artisan’s <i>Corner</i></Link><button onClick={() => setDrawer(false)}><FiX /></button></div>
      <nav>{nav.map(([name, to, Icon]) => <NavLink end={to === "/dashboard"} to={to} key={name} onClick={() => setDrawer(false)}><Icon />{name}</NavLink>)}</nav>
    </aside>
    {drawer && <button className="sidebar-scrim" onClick={() => setDrawer(false)} />}
    <section className="seller-content"><header className="seller-top"><button className="menu-toggle" onClick={() => setDrawer(true)}><FiMenu /></button><b>{nav.find((item) => item[1] === path)?.[0] || "Seller"}</b><Link to="/">View marketplace</Link></header><main>{children}</main></section>
  </div>;
}

function PageHead({ eyebrow, title, children }) {
  return <div className="seller-page-head"><div><p>{eyebrow}</p><h1>{title}</h1></div><div>{children}</div></div>;
}

function State({ state, empty, children }) {
  if (state.loading) return <Loading text="Loading seller data…" />;
  if (state.error) return <Empty title="Unable to load data" text={state.error} action="Retry" onAction={state.retry} />;
  if (empty) return <Empty title="Nothing here yet" text="The backend returned no records." action="Retry" onAction={state.retry} />;
  return children;
}

const dashboardLoad = (signal) => getSellerDashboard({ signal });
const productsLoad = (signal) => getSellerProducts({}, { signal });
const ordersLoad = (signal) => getSellerOrders({}, { signal });
const analyticsLoad = (signal) => getSellerAnalytics({}, { signal });
const revenueLoad = (signal) => getSellerRevenue({}, { signal });

function Overview() {
  const state = useApiRequest(dashboardLoad, { errorMessage: "Unable to load seller dashboard." });
  const dashboard = state.data?.dashboard;
  const stats = dashboard?.stats;
  return <><PageHead eyebrow="Seller workspace" title={dashboard?.store?.name || "Dashboard"}><Link className="primary-btn" to="/dashboard/products/add"><FiPlus /> Add product</Link></PageHead>
    <State state={state} empty={!state.loading && !state.error && !dashboard}>
      {stats && <div className="metrics">
        <article className="metric"><FiDollarSign /><span><small>Revenue</small><b>{money(stats.totalRevenue)}</b></span></article>
        <article className="metric"><FiShoppingBag /><span><small>Orders</small><b>{stats.totalOrders || 0}</b></span></article>
        <article className="metric"><FiBox /><span><small>Products</small><b>{stats.totalProducts || 0}</b></span></article>
        <article className="metric"><FiAlertCircle /><span><small>Out of stock</small><b>{stats.outOfStockProducts || 0}</b></span></article>
      </div>}
      {dashboard && <section className="panel orders-panel"><div className="panel-title"><div><p>Live activity</p><h3>Recent orders</h3></div><Link to="/dashboard/orders">View all</Link></div>
        {dashboard.recentOrders?.length ? dashboard.recentOrders.map((order) => <Link className="order-mini" to={`/dashboard/orders/${order._id}`} key={order._id}><span><b>#{order._id.slice(-8)}</b><small>{order.buyer?.name || "Buyer"}</small></span><em className={`pill ${String(order.orderStatus).toLowerCase()}`}>{order.orderStatus}</em><strong>{money(order.grandTotal)}</strong></Link>) : <Empty title="No recent orders" text="New orders will appear here." />}
      </section>}
    </State>
  </>;
}

function Products() {
  const state = useApiRequest(productsLoad);
  const rows = state.data?.products;
  return <><PageHead eyebrow="Catalog" title="Products"><Link className="primary-btn" to="/dashboard/products/add"><FiPlus /> Add product</Link></PageHead>
    <State state={state} empty={!state.loading && !state.error && Array.isArray(rows) && !rows.length}>
      {Array.isArray(rows) && <section className="panel product-panel"><div className="data-table"><div className="data-head"><span>Product</span><span>Price</span><span>Stock</span><span>Status</span><span>Actions</span></div>
        {rows.map((product) => <div className="data-row" key={product._id}><span><b>{product.title}</b><small>{product.sku || "—"}</small></span><span>{money(product.discountPrice ?? product.price)}</span><span>{product.stock || 0}</span><span><em className={`pill ${String(product.status).toLowerCase()}`}>{product.status}</em></span><span className="row-actions"><Link to={`/dashboard/products/edit/${product._id}`}>Edit</Link><button onClick={async () => { if (!window.confirm("Delete this product?")) return; try { await removeProduct(product._id); state.retry(); } catch (error) { toast.error(apiMessage(error)); } }}><FiTrash2 /></button></span></div>)}
      </div></section>}
    </State>
  </>;
}

function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const edit = Boolean(id);
  const load = useCallback((config = {}) => getSellerProducts({ limit: 100 }, config), []);
  const state = useApiRequest((signal) => load({ signal }));
  const existing = state.data?.products?.find((product) => product._id === id);
  const fileInputRef = useRef(null);
  const [form, setForm] = useState({ title: "", description: "", price: "", stock: "", category: "", status: "Draft", images: [] });
  const [ready, setReady] = useState(!edit);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  useEffect(() => {
    if (!edit || !existing || ready) return;
    setForm({ title: existing.title || "", description: existing.description || "", price: existing.price ?? "", stock: existing.stock ?? "", category: existing.category?._id || existing.category || "", status: existing.status || "Draft", images: Array.isArray(existing.images) ? existing.images : [] });
    setReady(true);
  }, [edit, existing, ready]);
  const selectImages = async (event) => {
    const input = event.currentTarget;
    const files = Array.from(input.files || []);
    input.value = "";
    setImageError("");
    if (!files.length) return;

    const unsupported = files.find((file) => !PRODUCT_IMAGE_TYPES.includes(String(file.type).toLowerCase()));
    if (unsupported) {
      setImageError("Unsupported image. Choose a JPG, JPEG, PNG, or WEBP file.");
      return;
    }
    const oversized = files.find((file) => file.size > MAX_IMAGE_SIZE);
    if (oversized) {
      setImageError("Each image must be 5 MB or smaller.");
      return;
    }
    if (form.images.length + files.length > MAX_PRODUCT_IMAGES) {
      setImageError(`You can upload up to ${MAX_PRODUCT_IMAGES} images.`);
      return;
    }

    setUploading(true);
    try {
      const { data } = await uploadImages(files);
      const urls = (data.images || []).map((image) => image.url).filter(Boolean);
      setForm((current) => ({ ...current, images: [...current.images, ...urls] }));
    } catch (error) {
      setImageError(apiMessage(error));
    } finally {
      setUploading(false);
    }
  };
  const removeImage = (index) => {
    setForm((current) => ({ ...current, images: current.images.filter((_, imageIndex) => imageIndex !== index) }));
    setImageError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };
  if (edit && state.loading) return <Loading text="Loading product…" />;
  if (edit && state.error) return <Empty title="Unable to load product" text={state.error} action="Retry" onAction={state.retry} />;
  if (edit && !existing) return <Empty title="Product not found" text="The backend did not return this product." action="Back to products" to="/dashboard/products" />;
  return <><PageHead eyebrow="Catalog" title={edit ? "Edit product" : "Add product"} /><form className="panel settings-section" onSubmit={async (event) => { event.preventDefault(); setSaving(true); const payload = { ...form, price: Number(form.price), stock: Number(form.stock) }; try { if (edit) await updateProduct(id, payload); else await createProduct(payload); navigate("/dashboard/products"); } catch (error) { toast.error(apiMessage(error)); } finally { setSaving(false); } }}>
    <label>Title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></label>
    <label>Description<textarea rows="6" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></label>
    <div className="two-fields"><label>Price<input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required /></label><label>Stock<input type="number" min="0" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} required /></label></div>
    <label>Category ID<input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} required /></label>
    <div>
      <label className="upload-zone">
        <FiPlus />
        <span>{uploading ? "Uploading images…" : "Choose product images"}</span>
        <small>JPG, JPEG, PNG or WEBP · maximum 5 MB each</small>
        <input
          ref={fileInputRef}
          type="file"
          accept={PRODUCT_IMAGE_ACCEPT}
          multiple
          disabled={uploading || form.images.length >= MAX_PRODUCT_IMAGES}
          onClick={(event) => { event.currentTarget.value = ""; }}
          onChange={selectImages}
          aria-describedby={imageError ? "product-image-error" : undefined}
        />
      </label>
      {imageError && <p id="product-image-error" className="form-error" role="alert">{imageError}</p>}
      {form.images.length > 0 && <div className="image-previews">
        {form.images.map((image, index) => <div key={`${image}-${index}`}>
          <img src={image} alt={`Product preview ${index + 1}`} />
          <button type="button" onClick={() => removeImage(index)} aria-label={`Remove product image ${index + 1}`}><FiX /></button>
        </div>)}
      </div>}
    </div>
    <label>Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option>Draft</option><option>Active</option><option>Inactive</option></select></label>
    <button className="primary-btn" disabled={saving || uploading}>{saving ? "Saving…" : uploading ? "Uploading…" : "Save product"}</button>
  </form></>;
}

function Orders() {
  const state = useApiRequest(ordersLoad);
  const rows = state.data?.orders;
  return <><PageHead eyebrow="Sales" title="Orders" /><State state={state} empty={!state.loading && !state.error && Array.isArray(rows) && !rows.length}>
    {Array.isArray(rows) && <section className="panel product-panel"><div className="data-table orders-table"><div className="data-head"><span>Order</span><span>Buyer</span><span>Items</span><span>Payment</span><span>Status</span><span>Total</span></div>
      {rows.map((order) => <div className="data-row" key={order._id}><span><b>#{order._id.slice(-8)}</b><small>{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "—"}</small></span><span>{order.buyer?.name || "—"}</span><span>{order.products?.length || 0}</span><span><em className="pill">{order.paymentStatus}</em></span><span><select value={order.orderStatus} onChange={async (event) => { try { await updateSellerOrderStatus(order._id, event.target.value); state.retry(); } catch (error) { toast.error(apiMessage(error)); } }}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></span><span>{money(order.grandTotal)}</span></div>)}
    </div></section>}
  </State></>;
}

function OrderDetails() {
  const { id } = useParams();
  const state = useApiRequest(
    (signal) => getSellerOrders({ limit: 100 }, { signal }),
    {
      dependencyKey: id,
      errorMessage: "Unable to load order.",
    },
  );
  const order = state.data?.orders?.find((item) => item._id === id);

  return <><PageHead eyebrow="Sales" title="Order details" /><State state={state} empty={!state.loading && !state.error && !order}>
    {order && <section className="panel"><h2>#{order._id.slice(-8)}</h2><p>{order.buyer?.name || "Buyer"} · {order.paymentStatus} · {order.orderStatus}</p><div className="data-table"><div className="data-head"><span>Product</span><span>Quantity</span><span>Status</span><span>Total</span></div>{order.products?.map((item) => <div className="data-row" key={item._id}><span><b>{item.title}</b></span><span>{item.quantity}</span><span>{item.status}</span><span>{money(item.unitPrice * item.quantity)}</span></div>)}</div></section>}
  </State></>;
}

function Store() {
  const load = useCallback((config = {}) => getMyStore(config), []);
  const state = useApiRequest((signal) => load({ signal }));
  const [form, setForm] = useState({ name: "", description: "", email: "", phone: "", address: "" });
  const [initialized, setInitialized] = useState(false);
  const store = state.data?.store;
  useEffect(() => { if (!store || initialized) return; setForm({ name: store.name || "", description: store.description || "", email: store.contact?.email || "", phone: store.contact?.phone || "", address: store.address?.line1 || "" }); setInitialized(true); }, [store, initialized]);
  if (state.loading) return <Loading text="Loading store…" />;
  const notFound = state.error && /not found/i.test(state.error);
  if (state.error && !notFound) return <Empty title="Unable to load store" text={state.error} action="Retry" onAction={state.retry} />;
  return <><PageHead eyebrow="Storefront" title="Store" /><form className="panel settings-section" onSubmit={async (event) => { event.preventDefault(); const payload = { name: form.name, description: form.description, contact: { email: form.email, phone: form.phone }, address: { line1: form.address } }; try { if (store) await updateMyStore(payload); else await createStore(payload); toast.success("Store saved"); state.retry(); } catch (error) { toast.error(apiMessage(error)); } }}>
    <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label><label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><div className="two-fields"><label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label>Phone<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label></div><label>Address<input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label><button className="primary-btn">Save store</button>
  </form></>;
}

function ApiMissing({ title }) {
  return <><PageHead eyebrow="Backend integration" title={title} /><Empty title={`${title} unavailable`} text={`No backend API currently exists for seller ${title.toLowerCase()}. No placeholder data is shown.`} /></>;
}

function Analytics() {
  const state = useApiRequest(analyticsLoad);
  const data = state.data?.analytics;
  return <><PageHead eyebrow="Performance" title="Analytics" /><State state={state} empty={!state.loading && !state.error && !data}>
    {data && <><div className="metrics"><article className="metric"><FiShoppingBag /><span><small>Orders in range</small><b>{data.monthly?.reduce((sum, item) => sum + item.orders, 0) || 0}</b></span></article><article className="metric"><FiDollarSign /><span><small>Revenue in range</small><b>{money(data.monthly?.reduce((sum, item) => sum + item.revenue, 0))}</b></span></article><article className="metric"><FiBox /><span><small>Stock units</small><b>{data.inventory?.stockUnits || 0}</b></span></article></div><section className="panel"><h3>Top products</h3>{data.topProducts?.length ? data.topProducts.map((product) => <p key={product.productId}>{product.title} · {product.units} units · {money(product.revenue)}</p>) : <p>No paid sales in this period.</p>}</section></>}
  </State></>;
}

function Earnings() {
  const state = useApiRequest(revenueLoad);
  const data = state.data?.revenue;
  return <><PageHead eyebrow="Paid sales" title="Earnings" /><State state={state} empty={!state.loading && !state.error && !data}>
    {data && <><div className="metrics"><article className="metric"><FiDollarSign /><span><small>Gross revenue</small><b>{money(data.grossRevenue)}</b></span></article></div><section className="panel">{data.orders?.length ? data.orders.map((order) => <p key={order._id}>#{order._id.slice(-8)} · {order.buyer?.name || "Buyer"} · {money(order.sellerRevenue)}</p>) : <p>No paid orders in this period.</p>}</section></>}
  </State></>;
}

export default function SellerDashboard() {
  return <SellerShell><Routes>
    <Route index element={<Overview />} /><Route path="products" element={<Products />} /><Route path="products/add" element={<ProductForm />} /><Route path="products/edit/:id" element={<ProductForm />} />
    <Route path="orders" element={<Orders />} /><Route path="orders/:id" element={<OrderDetails />} /><Route path="order/:id" element={<OrderDetails />} />
    <Route path="store" element={<Store />} /><Route path="profile" element={<Profile />} />
    <Route path="analytics" element={<Analytics />} /><Route path="earnings" element={<Earnings />} /><Route path="notifications" element={<NotificationsPage />} /><Route path="settings" element={<ApiMissing title="Settings" />} />
    <Route path="*" element={<ApiMissing title="Page" />} />
  </Routes></SellerShell>;
}
