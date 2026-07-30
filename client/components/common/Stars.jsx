import React, { memo } from 'react';
import { FiStar } from 'react-icons/fi';

function Stars({ value = 0 }) {
  const rating = Number(value || 0);
  return (
    <span className="stars" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      <FiStar aria-hidden="true" fill="currentColor" />
      <b>{rating.toFixed(1)}</b>
    </span>
  );
}

export default memo(Stars);
