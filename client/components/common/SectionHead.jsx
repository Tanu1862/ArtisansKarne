import React from "react";
import { Link } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";

export default function SectionHead({ eyebrow, title }) {
  return (
    <div className="section-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>

      <Link className="text-link" to="/products">
        View all <FiArrowRight />
      </Link>
    </div>
  );
}