import React, { memo } from "react";

function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        type="button"
        disabled={page <= 1}
        aria-label="Previous page"
        onClick={() => onChange(page - 1)}
      >
        ‹
      </button>
      <button type="button" className="current" aria-current="page">
        {page}
      </button>
      <button
        type="button"
        disabled={page >= pages}
        aria-label="Next page"
        onClick={() => onChange(page + 1)}
      >
        ›
      </button>
    </nav>
  );
}

export default memo(Pagination);
