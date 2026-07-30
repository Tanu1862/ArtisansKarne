import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import Empty from '../../components/common/Empty.jsx';
import Loading from '../../components/common/Loading.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import ProductCard from '../../components/product/ProductCard.jsx';
import useApiRequest from '../../hooks/useApiRequest.js';
import { getProducts } from '../../services/productService.js';
import { getCategories } from '../../services/categoryService.js';

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debounced, setDebounced] = useState(search);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    debounced ? next.set('search', debounced) : next.delete('search');
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  }, [debounced]);

  const page = Number(searchParams.get('page') || 1);
  const query = Object.fromEntries(searchParams.entries());
  const queryKey = searchParams.toString();
  const productState = useApiRequest(
    (signal) => getProducts({ ...query, page, limit: 12 }, { signal }),
    {
      dependencyKey: queryKey,
      errorMessage: 'Unable to load products.',
    },
  );
  const categoryState = useApiRequest(
    () => getCategories(),
    { errorMessage: 'Unable to load categories.' },
  );
  const products = Array.isArray(productState.data?.products)
    ? productState.data.products
    : [];
  const categories = Array.isArray(categoryState.data?.categories)
    ? categoryState.data.categories
    : [];
  const total = productState.data?.total || 0;
  const pages = productState.data?.pages || 1;

  const setFilter = (name, value) => {
    const next = new URLSearchParams(searchParams);
    value ? next.set(name, value) : next.delete(name);
    if (name !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  return (
    <main className="wrap listing">
      <div className="breadcrumbs">Home / Shop</div>
      <h1>Discover handmade</h1>
      <p className="intro">One-of-a-kind work from independent artists and makers.</p>
      <div className="listing-tools">
        <label><FiSearch /><input aria-label="Search marketplace products" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the marketplace" /></label>
        <select aria-label="Sort products" value={searchParams.get('sort') || 'newest'} onChange={(event) => setFilter('sort', event.target.value)}>
          <option value="newest">Newest arrivals</option>
          <option value="popular">Most popular</option>
          <option value="rating">Highest rated</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
      </div>
      <div className="catalog">
        <aside>
          <b>Categories</b>
          {categoryState.loading && <span>Loading categories…</span>}
          {categoryState.error && <button className="link-btn" onClick={categoryState.retry}>Retry categories</button>}
          {categories.map((category) => (
            <label key={category._id}>
              <input type="radio" name="category" checked={searchParams.get('category') === category.name} onChange={() => setFilter('category', category.name)} /> {category.name}
            </label>
          ))}
          <button className="link-btn" onClick={() => setFilter('category', '')}>Clear category</button>
          <hr />
          <b>Price range</b>
          <input type="number" min="0" placeholder="Min" value={searchParams.get('minPrice') || ''} onChange={(event) => setFilter('minPrice', event.target.value)} />
          <input type="number" min="0" placeholder="Max" value={searchParams.get('maxPrice') || ''} onChange={(event) => setFilter('maxPrice', event.target.value)} />
          <hr />
          <b>Availability</b>
          <label><input type="checkbox" checked={searchParams.get('availability') === 'in-stock'} onChange={(event) => setFilter('availability', event.target.checked ? 'in-stock' : '')} /> In stock</label>
          <label><input type="checkbox" checked={searchParams.get('minRating') === '4'} onChange={(event) => setFilter('minRating', event.target.checked ? '4' : '')} /> 4 stars & up</label>
        </aside>
        <div>
          <p className="result-count">{total} thoughtfully made finds</p>
          {productState.loading ? <Loading text="Searching the marketplace…" /> : productState.error ? <Empty title="Search unavailable" text={productState.error} action="Retry" onAction={productState.retry} /> : (
            <div className="product-grid three">
              {products.map((product) => <ProductCard key={product._id} product={product} />)}
            </div>
          )}
          {!productState.loading && !productState.error && !products.length && <Empty title="No products found" text="Try changing your filters." action="Clear filters" onAction={() => setSearchParams({ page: "1" })} />}
          <Pagination page={page} pages={pages} onChange={(nextPage) => setFilter('page', nextPage)} />
        </div>
      </div>
    </main>
  );
}
