import bcrypt from "bcryptjs";
import crypto from "crypto";
import mongoose from "mongoose";

import "../config/env.js";
import Cart from "../models/Cart.js";
import Notification from "../models/Notification.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import Store from "../models/Store.js";
import User from "../models/User.js";
import Wishlist from "../models/Wishlist.js";

if (process.env.NODE_ENV === "production") {
  throw new Error("Release smoke tests are disabled in production.");
}

const apiUrl = process.env.RELEASE_TEST_API_URL || "http://127.0.0.1:5000/api";
const runId = crypto.randomUUID();
const password = `Release${crypto.randomBytes(8).toString("hex")}7`;
const createdUsers = [];
const createdOrders = [];
const createdProducts = [];
const createdStores = [];
const checks = [];

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const request = async (path, { token, ...options } = {}) => {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${options.method || "GET"} ${path} returned ${response.status}: ${data.message || "Unknown error"}`);
  }
  return data;
};

const register = async (role = "buyer", label = role) => {
  const email = `${label}-${runId}@example.test`;
  const result = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name: `${label} smoke user`, email, password, role }),
  });
  createdUsers.push(result.user._id);
  return { ...result, email };
};

const cleanup = async () => {
  if (mongoose.connection.readyState !== 1) await mongoose.connect(process.env.MONGO_URI);
  if (createdOrders.length) {
    const paidOrders = await Order.find({ _id: { $in: createdOrders }, stockDeducted: true });
    for (const order of paidOrders) {
      for (const item of order.products) {
        await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
      }
    }
  }
  await Promise.all([
    Notification.deleteMany({ $or: [{ user: { $in: createdUsers } }, { relatedId: { $in: createdOrders } }] }),
    Review.deleteMany({ user: { $in: createdUsers } }),
    Cart.deleteMany({ user: { $in: createdUsers } }),
    Wishlist.deleteMany({ user: { $in: createdUsers } }),
    Order.deleteMany({ _id: { $in: createdOrders } }),
    Product.deleteMany({ _id: { $in: createdProducts } }),
    Store.deleteMany({ _id: { $in: createdStores } }),
    User.deleteMany({ _id: { $in: createdUsers } }),
  ]);
  await mongoose.disconnect();
};

try {
  await mongoose.connect(process.env.MONGO_URI);

  const health = await request("/health");
  assert(health.success, "Health endpoint failed.");
  checks.push("health");

  const catalogue = await request("/products?limit=12&sort=newest");
  const product = catalogue.products?.find((item) => item.stock > 1 && item.status === "Active");
  assert(product?._id, "An active product with at least two stock units is required.");
  const productDetails = await request(`/products/${product._id}`);
  assert(String(productDetails._id) === String(product._id), "Product details mismatch.");
  await request(`/products?search=${encodeURIComponent(product.title.slice(0, 20))}&sort=price-asc`);
  checks.push("catalogue, search, sorting and product details");

  const buyer = await register("buyer");
  const login = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: buyer.email, password }),
  });
  const buyerToken = login.token;
  const me = await request("/auth/me", { token: buyerToken });
  assert(me.user?.role === "buyer", "Buyer session role mismatch.");

  await request("/wishlist", {
    token: buyerToken,
    method: "POST",
    body: JSON.stringify({ productId: product._id }),
  });
  const wishlist = await request("/wishlist", { token: buyerToken });
  assert(wishlist.wishlist?.products?.length === 1, "Wishlist mutation failed.");

  const addedCart = await request("/cart", {
    token: buyerToken,
    method: "POST",
    body: JSON.stringify({ productId: product._id, quantity: 1 }),
  });
  const cartItem = addedCart.cart?.items?.[0];
  assert(cartItem?._id, "Cart add failed.");
  await request(`/cart/${cartItem._id}`, {
    token: buyerToken,
    method: "PUT",
    body: JSON.stringify({ quantity: 2 }),
  });

  await request("/users/me/addresses", {
    token: buyerToken,
    method: "POST",
    body: JSON.stringify({
      label: "Release test", fullName: "Buyer Smoke", phone: "+15555550123",
      address: "1 Release Lane", city: "Test City", state: "CA",
      pincode: "90001", country: "US", type: "both", isDefault: true,
    }),
  });
  const addresses = await request("/users/me/addresses", { token: buyerToken });
  const address = addresses.addresses?.[0];
  assert(address?._id, "Address creation failed.");

  const orderResult = await request("/orders", {
    token: buyerToken,
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ shippingAddress: address, billingAddress: address }),
  });
  createdOrders.push(orderResult.order._id);
  assert(orderResult.order?.buyer?._id || orderResult.order?.buyer, "Order buyer was not stored.");
  assert(orderResult.order?.grandTotal > 0, "Server order total was not calculated.");
  assert(orderResult.order?.paymentStatus !== "Paid", "Fallback order was incorrectly marked paid.");
  await request("/orders/my-orders", { token: buyerToken });
  await request(`/orders/${orderResult.order._id}`, { token: buyerToken });
  await request(`/orders/${orderResult.order._id}/cancel`, { token: buyerToken, method: "PATCH" });
  checks.push("buyer auth, wishlist, cart, address, pending checkout and orders");

  const seller = await register("buyer", "seller");
  const storeResult = await request("/store", {
    token: seller.token,
    method: "POST",
    body: JSON.stringify({
      name: `Release Store ${runId.slice(0, 8)}`,
      description: "Disposable release verification store.",
      contact: { email: seller.email, phone: "+15555550124" },
      address: { line1: "2 Release Lane", city: "Test City", country: "US" },
    }),
  });
  const storeId = storeResult.store?._id;
  assert(storeId, "Store creation failed.");
  createdStores.push(storeId);
  await Store.updateOne({ _id: storeId }, { $set: { status: "approved" } });

  const sellerProduct = await request("/seller/products", {
    token: seller.token,
    method: "POST",
    body: JSON.stringify({
      title: `Release Product ${runId.slice(0, 8)}`,
      description: "A disposable product used for release verification.",
      category: "Release Test",
      price: 25,
      stock: 3,
      status: "Active",
      images: [],
    }),
  });
  const sellerProductId = sellerProduct.product?._id || sellerProduct._id;
  assert(sellerProductId, "Seller product creation failed.");
  createdProducts.push(sellerProductId);
  await request(`/seller/products/${sellerProductId}`, {
    token: seller.token,
    method: "PUT",
    body: JSON.stringify({ price: 27, stock: 4 }),
  });
  await request("/seller/products", { token: seller.token });
  await request("/seller/dashboard", { token: seller.token });
  await request("/seller/orders", { token: seller.token });
  await request("/seller/analytics", { token: seller.token });
  await request(`/seller/products/${sellerProductId}`, { token: seller.token, method: "DELETE" });
  createdProducts.splice(createdProducts.indexOf(sellerProductId), 1);
  checks.push("seller onboarding, approval, product CRUD, dashboard, orders and analytics");

  const adminEmail = `admin-${runId}@example.test`;
  const admin = await User.create({
    name: "Admin smoke user",
    email: adminEmail,
    password: await bcrypt.hash(password, 12),
    role: "admin",
  });
  createdUsers.push(admin._id);
  const adminLogin = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: adminEmail, password }),
  });
  const adminToken = adminLogin.token;
  for (const path of [
    "/admin/dashboard", "/admin/users", "/admin/stores", "/admin/products",
    "/admin/orders", "/categories/admin", "/coupons", "/admin/analytics", "/admin/reports",
  ]) {
    await request(path, { token: adminToken });
  }
  checks.push("admin authentication, dashboard, users, stores, products, orders, categories, coupons and reports");

  await request("/auth/logout", { token: buyerToken, method: "POST" });
  checks.push("logout");

  process.stdout.write(JSON.stringify({ success: true, checks }) + "\n");
} finally {
  await cleanup();
}
