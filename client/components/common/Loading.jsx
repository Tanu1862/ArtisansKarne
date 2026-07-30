import React, { memo } from "react";

function Loading({ text = "Loading…" }) {
  return (
    <div
      className="loading-state"
      role="status"
      aria-live="polite"
    >
      <div className="skeleton-grid" aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div
            className="skeleton-card"
            key={item}
          >
            <span />
            <i />
            <i />
          </div>
        ))}
      </div>

      <p>{text}</p>
    </div>
  );
}

export default memo(Loading);
