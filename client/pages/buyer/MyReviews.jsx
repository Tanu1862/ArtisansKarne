import React from "react";
import { Link } from "react-router-dom";

import Empty from "../../components/common/Empty.jsx";
import Loading from "../../components/common/Loading.jsx";
import Stars from "../../components/common/Stars.jsx";
import useApiRequest from "../../hooks/useApiRequest.js";
import { getMyReviews } from "../../services/reviewService.js";

export default function MyReviews() {
  const state = useApiRequest(
    (signal) => getMyReviews({}, { signal }),
    { errorMessage: "Unable to load reviews." },
  );
  const reviews = Array.isArray(state.data?.reviews)
    ? state.data.reviews
    : [];

  if (state.loading) return <main className="wrap"><Loading text="Loading reviews…" /></main>;
  if (state.error) return <main className="wrap"><Empty title="Reviews unavailable" text={state.error} action="Retry" onAction={state.retry} /></main>;
  return <main className="wrap simple"><p className="eyebrow">Your feedback</p><h1>My reviews</h1>
    {reviews.length ? reviews.map((review) => <article className="table-card" key={review._id}>
      <Link to={`/products/${review.product?._id}`}><b>{review.product?.title || "Product"}</b></Link>
      <Stars value={review.rating} /><p>{review.comment}</p><small>{new Date(review.createdAt).toLocaleDateString()}</small>
    </article>) : <Empty title="No reviews yet" text="Reviews you publish will appear here." action="Browse products" />}
  </main>;
}
