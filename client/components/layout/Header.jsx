import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiChevronDown,
  FiHeart,
  FiMenu,
  FiMoon,
  FiSearch,
  FiShoppingBag,
  FiSun,
  FiUser,
} from "react-icons/fi";

import useAuth from "../../hooks/useAuth.js";
import useCart from "../../hooks/useCart.js";
import useWishlist from "../../hooks/useWishlist.js";
import useApiRequest from "../../hooks/useApiRequest.js";
import { getCategories } from "../../services/categoryService.js";
import Notifications from "./Notifications.jsx";

export default function Header() {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [dark, setDark] = useState(
    () => localStorage.getItem("ac-theme") === "dark",
  );

  const { user } = useAuth();
  const navigate = useNavigate();
  const { items } = useCart();
  const { products } = useWishlist();
  const categoryState = useApiRequest(() => getCategories(), {
    errorMessage: "Unable to load categories.",
  });
  const categories = Array.isArray(categoryState.data?.categories)
    ? categoryState.data.categories
    : [];

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("ac-theme", dark ? "dark" : "light");
  }, [dark]);

  const quantity = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0,
  );

  return (
    <>
      <div className="notice">
        Handmade with heart · Free shipping over $75
      </div>

      <header>
        <Link className="brand" to="/">
          artisan’s <i>corner</i>
        </Link>

        <nav className={open ? "open" : ""}>
          <div className="mega-trigger">
            <Link to="/products" onClick={() => setOpen(false)}>
              Shop <FiChevronDown />
            </Link>
            <div className="mega-menu">
              <div>
                <small>Shop by craft</small>
                {categories.slice(0, 4).map((category) => (
                  <Link key={category._id} to={`/products?category=${encodeURIComponent(category.name)}`}>
                    {category.name}
                  </Link>
                ))}
              </div>
              <div>
                <small>Discover</small>
                <Link to="/products?sort=newest">New arrivals</Link>
                <Link to="/products?sort=popular">Trending now</Link>
                <Link to="/products?sort=price-asc&maxPrice=50">Gifts under $50</Link>
                <Link to="/become-seller">Meet our makers</Link>
              </div>
              <aside>
                <b>The studio edit</b>
                <p>Small batches, thoughtful details, exceptional craft.</p>
                <Link to="/products">Explore the edit →</Link>
              </aside>
            </div>
          </div>

          <Link to="/become-seller" onClick={() => setOpen(false)}>
            Sell with us
          </Link>

          {user?.role === "seller" && (
            <Link to="/dashboard" onClick={() => setOpen(false)}>
              Seller dashboard
            </Link>
          )}

          {user?.role === "admin" && (
            <Link to="/admin" onClick={() => setOpen(false)}>
              Admin
            </Link>
          )}
        </nav>

        <form
          className="header-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const query = search.trim();
            navigate(query ? `/products?search=${encodeURIComponent(query)}` : "/products");
            setOpen(false);
          }}
        >
          <FiSearch />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search handmade finds"
            aria-label="Search products"
          />
          <kbd>⌘ K</kbd>
        </form>

        <div className="nav-tools">
          <button
            type="button"
            aria-label="Toggle dark mode"
            onClick={() => setDark((current) => !current)}
          >
            {dark ? <FiSun /> : <FiMoon />}
          </button>

          <Notifications />

          <Link
            to="/wishlist"
            aria-label="Wishlist"
            className="cart"
          >
            <FiHeart />

            {products.length > 0 && <b>{products.length}</b>}
          </Link>

          <Link
            to="/cart"
            className="cart"
            aria-label="Cart"
          >
            <FiShoppingBag />
            <b>{quantity}</b>
          </Link>

          <div className="profile-dropdown">
            <button
              type="button"
              className="profile"
              aria-label="Open profile menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((value) => !value)}
            >
              <FiUser />
            </button>
            {profileOpen && (
              <div className="profile-menu-card">
                <span>
                  <b>{user?.name || "Welcome"}</b>
                  <small>{user?.email || "Sign in to view your account"}</small>
                </span>
                {user ? (
                  <>
                    <Link to="/profile" onClick={() => setProfileOpen(false)}>My profile</Link>
                    <Link to="/orders" onClick={() => setProfileOpen(false)}>My orders</Link>
                    <Link to="/wishlist" onClick={() => setProfileOpen(false)}>Saved items</Link>
                    {user.role === "seller" && <Link to="/dashboard">Seller dashboard</Link>}
                  </>
                ) : (
                  <Link className="profile-signin" to="/login" onClick={() => setProfileOpen(false)}>Sign in</Link>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="mobile"
            aria-label="Open menu"
            onClick={() => setOpen((current) => !current)}
          >
            <FiMenu />
          </button>
        </div>
      </header>
    </>
  );
}
