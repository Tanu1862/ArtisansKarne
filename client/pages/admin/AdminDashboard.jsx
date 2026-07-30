import React, { useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiAlertCircle, FiBarChart2, FiBell, FiBox, FiChevronRight,
  FiCreditCard, FiFileText, FiGlobe, FiGrid, FiHome, FiLogOut, FiMenu,
  FiPackage, FiPlus, FiSettings, FiShield, FiTrash2, FiUser, FiUsers, FiX,
} from "react-icons/fi";

import Empty from "../../components/common/Empty.jsx";
import Loading from "../../components/common/Loading.jsx";
import useApiRequest from "../../hooks/useApiRequest.js";
import NotificationsPage from "../NotificationsPage.jsx";
import Profile from "../buyer/Profile.jsx";
import {
  createAdminCategory, createAdminCoupon, deleteAdminCategory, deleteAdminCoupon,
  deleteAdminProduct, deleteAdminUser, getAdminCategories, getAdminCoupons,
  getAdminDashboard, getAdminOrders, getAdminProducts, getAdminStores,
  getAdminUsers, getAdminAnalytics, getAdminReports, updateAdminCategory, updateAdminCoupon, updateAdminOrderStatus,
  updateAdminProduct, updateAdminStoreStatus, updateAdminUserRole,
} from "../../services/adminService.js";
import { apiMessage } from "../../utils/helpers.js";
import "./admin.css";

const links = [
  ["Dashboard", "/admin", FiHome],
  ["Users", "/admin/users", FiUsers],
  ["Sellers", "/admin/sellers", FiShield],
  ["Products", "/admin/products", FiBox],
  ["Categories", "/admin/categories", FiGrid],
  ["Coupons", "/admin/coupons", FiCreditCard],
  ["Orders", "/admin/orders", FiPackage],
  ["Reports", "/admin/reports", FiFileText],
  ["Analytics", "/admin/analytics", FiBarChart2],
  ["Profile", "/admin/profile", FiUser],
  ["Notifications", "/admin/notifications", FiBell],
  ["Settings", "/admin/settings", FiSettings],
];

const money = (value) => `$${Number(value || 0).toFixed(2)}`;
const date = (value) => value ? new Date(value).toLocaleDateString() : "—";
const Badge = ({ children }) => (
  <em className={`admin-badge ${String(children || "").toLowerCase().replaceAll(" ", "-")}`}>
    {children}
  </em>
);

function Shell({ children }) {
  const [drawer, setDrawer] = useState(false);
  const path = useLocation().pathname;
  const current = links.find((item) => item[1] === path)?.[0] || "Admin";

  return (
    <div className="admin-app">
      <aside className={`admin-side ${drawer ? "open" : ""}`}>
        <div className="admin-brand"><span>AC</span><b>Artisan’s <i>Admin</i></b><button onClick={() => setDrawer(false)}><FiX /></button></div>
        <p className="admin-label">WORKSPACE</p>
        <nav>{links.map(([name, to, Icon]) => <NavLink end={to === "/admin"} to={to} key={name} onClick={() => setDrawer(false)}><Icon />{name}</NavLink>)}</nav>
        <div className="side-foot"><Link to="/"><FiGlobe /> Visit marketplace</Link><Link to="/"><FiLogOut /> Leave console</Link></div>
      </aside>
      {drawer && <button className="admin-scrim" onClick={() => setDrawer(false)} />}
      <section className="admin-content">
        <header className="admin-top">
          <button className="admin-menu" onClick={() => setDrawer(true)}><FiMenu /></button>
          <div className="admin-crumb"><span>Admin console</span><FiChevronRight /><b>{current}</b></div>
          <div className="admin-tools"><FiBell /></div>
        </header>
        <main>{children}</main>
      </section>
    </div>
  );
}

function Head({ title, kicker, children }) {
  return <div className="admin-head"><div>{kicker && <p>{kicker}</p>}<h1>{title}</h1></div><div>{children}</div></div>;
}

function Card({ icon: Icon, label, value, detail, color = "violet" }) {
  return <article className="admin-card"><i className={color}><Icon /></i><div><p>{label}</p><h2>{value}</h2><small>{detail}</small></div></article>;
}

function RequestState({ state, empty = false, children }) {
  if (state.loading) return <Loading text="Loading admin data…" />;
  if (state.error) return <Empty title="Unable to load data" text={state.error} action="Retry" onAction={state.retry} />;
  if (empty) return <Empty title="No records found" text="The backend returned no records for this page." action="Retry" onAction={state.retry} />;
  return children;
}

function Dashboard() {
  const state = useApiRequest(
    (signal) => getAdminDashboard({ signal }),
    { errorMessage: "Unable to load dashboard." },
  );
  const dashboard = state.data?.dashboard;
  return (
    <>
      <Head kicker="Platform overview" title="Dashboard" />
      <RequestState state={state} empty={!state.loading && !state.error && !dashboard}>
        {dashboard && <div className="admin-cards">
          <Card icon={FiUsers} label="Users" value={dashboard.users?.totalUsers || 0} detail={`${dashboard.users?.totalSellers || 0} sellers`} />
          <Card icon={FiShield} label="Stores" value={dashboard.stores?.totalStores || 0} detail={`${dashboard.stores?.pendingStores || 0} pending`} color="blue" />
          <Card icon={FiBox} label="Products" value={dashboard.products?.totalProducts || 0} detail={`${dashboard.products?.outOfStockProducts || 0} out of stock`} color="orange" />
          <Card icon={FiPackage} label="Orders" value={dashboard.orders?.totalOrders || 0} detail={`${dashboard.orders?.pendingOrders || 0} pending`} color="green" />
          <Card icon={FiCreditCard} label="Revenue" value={money(dashboard.totalRevenue)} detail="Paid order revenue" color="pink" />
        </div>}
      </RequestState>
    </>
  );
}

function DataPage({ title, kicker, load, select, columns, renderRow, actions }) {
  const state = useApiRequest(load);
  const rows = select(state.data);
  return (
    <>
      <Head title={title} kicker={kicker}>{actions?.(state.retry)}</Head>
      <RequestState state={state} empty={!state.loading && !state.error && Array.isArray(rows) && rows.length === 0}>
        {Array.isArray(rows) && <article className="admin-panel admin-table-panel"><div className="admin-table">
          <div className="table-header">{columns.map((column) => <span key={column}>{column}</span>)}</div>
          {rows.map((row) => renderRow(row, state.retry))}
        </div></article>}
      </RequestState>
    </>
  );
}

const usersLoad = (signal) => getAdminUsers({}, { signal });
const storesLoad = (signal) => getAdminStores({}, { signal });
const productsLoad = (signal) => getAdminProducts({}, { signal });
const ordersLoad = (signal) => getAdminOrders({}, { signal });
const categoriesLoad = (signal) => getAdminCategories({ signal });
const couponsLoad = (signal) => getAdminCoupons({ signal });
const analyticsLoad = (signal) => getAdminAnalytics({}, { signal });
const reportsLoad = (signal) => getAdminReports({}, { signal });

function Users() {
  return <DataPage title="Users" kicker="Identity" load={usersLoad} select={(data) => data?.users} columns={["User", "Role", "Created", "Actions"]} renderRow={(user, retry) => <div className="table-data" key={user._id}>
    <span><b>{user.name || "Unnamed user"}<small>{user.email || "—"}</small></b></span>
    <span><select value={user.role} onChange={async (event) => { try { await updateAdminUserRole(user._id, event.target.value); retry(); } catch (error) { toast.error(apiMessage(error)); } }}><option value="buyer">buyer</option><option value="seller">seller</option><option value="admin">admin</option></select></span>
    <span>{date(user.createdAt)}</span>
    <span className="actions"><button title="Delete" onClick={async () => { if (!window.confirm("Delete this user?")) return; try { await deleteAdminUser(user._id); retry(); } catch (error) { toast.error(apiMessage(error)); } }}><FiTrash2 /></button></span>
  </div>} />;
}

function Sellers() {
  return <DataPage title="Sellers" kicker="Marketplace" load={storesLoad} select={(data) => data?.stores} columns={["Store", "Owner", "Contact", "Status", "Actions"]} renderRow={(store, retry) => <div className="table-data" key={store._id}>
    <span><b>{store.name || "Unnamed store"}<small>/{store.slug || ""}</small></b></span><span>{store.owner?.name || "—"}</span><span>{store.contact?.email || store.owner?.email || "—"}</span><span><Badge>{store.status}</Badge></span>
    <span><select value={store.status} onChange={async (event) => { const status = event.target.value; const reason = status === "rejected" ? window.prompt("Rejection reason:") : ""; if (status === "rejected" && !reason) return; try { await updateAdminStoreStatus(store._id, status, reason); retry(); } catch (error) { toast.error(apiMessage(error)); } }}><option value="pending">pending</option><option value="approved">approved</option><option value="rejected">rejected</option><option value="suspended">suspended</option></select></span>
  </div>} />;
}

function Products() {
  return <DataPage title="Products" kicker="Catalog" load={productsLoad} select={(data) => data?.products} columns={["Product", "Seller", "Category", "Price", "Stock", "Status", "Actions"]} renderRow={(product, retry) => <div className="table-data" key={product._id}>
    <span><b>{product.title || "Untitled"}<small>{product.sku || "—"}</small></b></span><span>{product.seller?.name || "—"}</span><span>{product.category?.name || product.category || "—"}</span><span>{money(product.discountPrice ?? product.price)}</span><span>{product.stock || 0}</span><span><Badge>{product.status}</Badge></span>
    <span className="actions"><button onClick={async () => { try { await updateAdminProduct(product._id, { isFeatured: !product.isFeatured }); retry(); } catch (error) { toast.error(apiMessage(error)); } }}>{product.isFeatured ? "Unfeature" : "Feature"}</button><button onClick={async () => { if (!window.confirm("Remove this product?")) return; try { await deleteAdminProduct(product._id); retry(); } catch (error) { toast.error(apiMessage(error)); } }}><FiTrash2 /></button></span>
  </div>} />;
}

function Orders() {
  const statuses = ["Pending", "Confirmed", "Processing", "Packed", "Shipped", "Delivered", "Cancelled"];
  return <DataPage title="Orders" kicker="Commerce" load={ordersLoad} select={(data) => data?.orders} columns={["Order", "Buyer", "Items", "Amount", "Payment", "Status"]} renderRow={(order, retry) => <div className="table-data" key={order._id}>
    <span><b>#{String(order._id).slice(-8)}<small>{date(order.createdAt)}</small></b></span><span>{order.buyer?.name || "—"}</span><span>{order.products?.length || 0}</span><span>{money(order.grandTotal)}</span><span><Badge>{order.paymentStatus}</Badge></span>
    <span><select value={order.orderStatus} onChange={async (event) => { try { await updateAdminOrderStatus(order._id, event.target.value); retry(); } catch (error) { toast.error(apiMessage(error)); } }}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></span>
  </div>} />;
}

function Categories() {
  return <DataPage title="Categories" kicker="Catalog" load={categoriesLoad} select={(data) => data?.categories} columns={["Category", "Slug", "Status", "Actions"]} actions={(retry) => <button className="admin-primary" onClick={async () => { const name = window.prompt("Category name:")?.trim(); if (!name) return; try { await createAdminCategory({ name }); retry(); } catch (error) { toast.error(apiMessage(error)); } }}><FiPlus /> Create</button>} renderRow={(category, retry) => <div className="table-data" key={category._id}>
    <span><b>{category.name}</b></span><span>/{category.slug}</span><span><Badge>{category.isActive ? "Active" : "Hidden"}</Badge></span><span className="actions"><button onClick={async () => { const name = window.prompt("Category name:", category.name)?.trim(); if (!name) return; try { await updateAdminCategory(category._id, { name }); retry(); } catch (error) { toast.error(apiMessage(error)); } }}>Edit</button><button onClick={async () => { if (!window.confirm("Delete this category?")) return; try { await deleteAdminCategory(category._id); retry(); } catch (error) { toast.error(apiMessage(error)); } }}><FiTrash2 /></button></span>
  </div>} />;
}

function Coupons() {
  return <DataPage title="Coupons" kicker="Promotions" load={couponsLoad} select={(data) => data?.coupons} columns={["Code", "Discount", "Usage", "Expires", "Status", "Actions"]} actions={(retry) => <button className="admin-primary" onClick={async () => { const code = window.prompt("Coupon code:")?.trim(); const discountValue = Number(window.prompt("Percentage discount:")); if (!code || !discountValue) return; try { await createAdminCoupon({ code, discountType: "percentage", discountValue, expiresAt: new Date(Date.now() + 2592000000).toISOString() }); retry(); } catch (error) { toast.error(apiMessage(error)); } }}><FiPlus /> Create</button>} renderRow={(coupon, retry) => <div className="table-data" key={coupon._id}>
    <span><b>{coupon.code}</b></span><span>{coupon.discountType === "percentage" ? `${coupon.discountValue}%` : money(coupon.discountValue)}</span><span>{coupon.usedCount || 0}</span><span>{date(coupon.expiresAt)}</span><span><Badge>{coupon.isActive ? "Active" : "Inactive"}</Badge></span><span className="actions"><button onClick={async () => { try { await updateAdminCoupon(coupon._id, { isActive: !coupon.isActive }); retry(); } catch (error) { toast.error(apiMessage(error)); } }}>Toggle</button><button onClick={async () => { if (!window.confirm("Delete this coupon?")) return; try { await deleteAdminCoupon(coupon._id); retry(); } catch (error) { toast.error(apiMessage(error)); } }}><FiTrash2 /></button></span>
  </div>} />;
}

function ApiMissing({ title }) {
  return <><Head title={title} kicker="Backend integration" /><Empty icon={<FiAlertCircle />} title={`${title} unavailable`} text={`No backend API currently exists for admin ${title.toLowerCase()}. No placeholder data is shown.`} /></>;
}

function Analytics() {
  const state = useApiRequest(analyticsLoad);
  const analytics = state.data?.analytics;
  return <><Head title="Analytics" kicker="Marketplace intelligence" /><RequestState state={state} empty={!state.loading && !state.error && !analytics}>
    {analytics && <><div className="admin-cards"><Card icon={FiCreditCard} label="Revenue" value={money(analytics.monthly?.reduce((sum, item) => sum + item.revenue, 0))} detail="Selected period" /><Card icon={FiPackage} label="Orders" value={analytics.monthly?.reduce((sum, item) => sum + item.orders, 0) || 0} detail="Paid orders" color="green" /><Card icon={FiUsers} label="New users" value={analytics.userGrowth?.reduce((sum, item) => sum + item.users, 0) || 0} detail="Selected period" color="blue" /></div><article className="admin-panel"><h3>Category sales</h3>{analytics.categorySales?.length ? analytics.categorySales.map((item) => <p key={item.category}>{item.category} · {item.units} units · {money(item.revenue)}</p>) : <p>No category sales in this period.</p>}</article></>}
  </RequestState></>;
}

function Reports() {
  const state = useApiRequest(reportsLoad);
  const report = state.data?.report;
  return <><Head title="Reports" kicker="Operational summary" /><RequestState state={state} empty={!state.loading && !state.error && !report}>
    {report && <div className="admin-cards"><Card icon={FiPackage} label="Orders" value={report.summary.orders} detail="Created in period" /><Card icon={FiBox} label="Products" value={report.summary.products} detail="Created in period" color="orange" /><Card icon={FiShield} label="Sellers" value={report.summary.sellers} detail="Created in period" color="blue" /><Card icon={FiCreditCard} label="Revenue" value={money(report.summary.revenue)} detail="Paid orders" color="green" /></div>}
  </RequestState></>;
}

export default function AdminDashboard() {
  return <Shell><Routes>
    <Route index element={<Dashboard />} /><Route path="dashboard" element={<Dashboard />} />
    <Route path="users" element={<Users />} /><Route path="sellers" element={<Sellers />} /><Route path="vendors" element={<Sellers />} />
    <Route path="products" element={<Products />} /><Route path="orders" element={<Orders />} /><Route path="categories" element={<Categories />} /><Route path="coupons" element={<Coupons />} />
    <Route path="reports" element={<Reports />} /><Route path="analytics" element={<Analytics />} />
    <Route path="profile" element={<Profile />} /><Route path="notifications" element={<NotificationsPage />} /><Route path="settings" element={<ApiMissing title="Settings" />} />
    <Route path="*" element={<ApiMissing title="Page" />} />
  </Routes></Shell>;
}
