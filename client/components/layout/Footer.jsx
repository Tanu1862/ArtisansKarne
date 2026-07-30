import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer>
      <div className="footer-brand">
        <div className="brand">
          artisan’s <i>corner</i>
        </div>

        <p>
          A considered marketplace for things made slowly, beautifully,
          and with purpose.
        </p>
      </div>

      <div>
        <b>Discover</b>

        <Link to="/products">All products</Link>

        <Link to="/products?sort=popular">
          Popular finds
        </Link>

        <Link to="/become-seller">
          Sell on Artisan’s
        </Link>
      </div>

      <div>
        <b>Customer care</b>

        <Link to="/orders">
          Orders &amp; shipping
        </Link>

        <Link to="/wishlist">
          Saved pieces
        </Link>

        <Link to="/profile">
          My account
        </Link>
      </div>

      <div className="footer-note">
        <b>Thoughtfully made</b>

        <p>
          Small-batch goods, secure checkout, and real people behind every
          order.
        </p>
      </div>

      <small>
        © {new Date().getFullYear()} Artisan’s Corner. Made for mindful shopping.
      </small>
    </footer>
  );
}
