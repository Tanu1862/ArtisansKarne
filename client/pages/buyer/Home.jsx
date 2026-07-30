import React from "react";
import { Link } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";

import Empty from "../../components/common/Empty.jsx";
import Loading from "../../components/common/Loading.jsx";
import SectionHead from "../../components/common/SectionHead.jsx";
import ProductGrid from "../../components/product/ProductGrid.jsx";
import useApiRequest from "../../hooks/useApiRequest.js";
import { getCategories } from "../../services/categoryService.js";

function Categories() {
  const state = useApiRequest(
    (signal) => getCategories({ signal }),
    { errorMessage: "Unable to load categories." },
  );
  const categories = Array.isArray(state.data?.categories)
    ? state.data.categories
    : [];

  if (state.loading) return <Loading text="Loading categories…" />;
  if (state.error) return <Empty title="Categories are unavailable" text={state.error} action="Retry" onAction={state.retry} />;
  if (!categories.length) return <Empty title="No categories yet" text="Categories will appear here when they are published." action="Retry" onAction={state.retry} />;

  return <div className="category-grid">{categories.map((category) => (
    <Link className="category" to={`/products?category=${encodeURIComponent(category.name)}`} key={category._id}>
      {category.image && <img loading="lazy" src={category.image} alt={`${category.name} category`} />}
      <span><b>{category.name}<small>{category.description || ""}</small></b><FiArrowRight /></span>
    </Link>
  ))}</div>;
}

export default function Home() {
  return <main className="home">
    <section className="hero">
      <div>
        <p className="eyebrow">Made by independent artisans</p>
        <h1>Objects with a <i>beautiful</i> story.</h1>
        <p>Discover handmade goods offered by the makers on Artisan’s Corner.</p>
        <div className="hero-actions"><Link className="button light" to="/products">Explore the collection <FiArrowRight /></Link><Link className="hero-link" to="/become-seller">Become a seller</Link></div>
      </div>
    </section>

    <section className="wrap home-section">
      <SectionHead eyebrow="Browse by craft" title="Shop categories" />
      <Categories />
    </section>

    <section className="wrap home-section"><ProductGrid params={{ limit: 8, sort: "popular" }} title="Trending products" /></section>
    <section className="wrap home-section">
      <ProductGrid params={{ limit: 8, featured: true }} title="Featured products" />
    </section>
    <section className="wrap home-section"><ProductGrid params={{ limit: 8, sort: "newest" }} title="Latest products" /></section>
  </main>;
}
