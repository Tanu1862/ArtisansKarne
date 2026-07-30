import React, { memo, useMemo } from "react";

import { getProducts } from "../../services/productService.js";
import useApiRequest from "../../hooks/useApiRequest.js";

import Empty from "../common/Empty.jsx";
import Loading from "../common/Loading.jsx";
import SectionHead from "../common/SectionHead.jsx";
import ProductCard from "./ProductCard.jsx";

function ProductGrid({ params = {}, title }) {
  const paramsKey = useMemo(() => JSON.stringify(params), [params]);
  const state = useApiRequest(
    (signal) => getProducts(params, { signal }),
    {
      errorMessage: "Unable to load products.",
      dependencyKey: paramsKey,
    },
  );
  const products = Array.isArray(state.data?.products)
    ? state.data.products
    : [];

  if (state.loading) {
    return <Loading text="Loading handmade finds…" />;
  }

  if (state.error) {
    return (
      <Empty
        title="Products are unavailable"
        text={state.error}
        action="Try again"
        onAction={state.retry}
      />
    );
  }

  return (
    <>
      {title && (
        <SectionHead
          eyebrow="Marketplace"
          title={title}
        />
      )}

      <div className="product-grid">
        {products.map((product) => (
          <ProductCard
            key={product._id}
            product={product}
          />
        ))}
      </div>

      {products.length === 0 && (
        <Empty
          title="No products found"
          text="Try changing your search or filters."
          action="Browse all products"
          to="/products"
        />
      )}
    </>
  );
}

export default memo(ProductGrid);
