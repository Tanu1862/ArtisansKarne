import React from "react";
import { Link } from "react-router-dom";
import { FiShoppingCart } from "react-icons/fi";

export default function Empty({
  icon = <FiShoppingCart />,
  title,
  text,
  action,
  to = "/products",
  onAction,
}) {
  return (
    <div className="empty">
      {icon}

      <h2>{title}</h2>

      <p>{text}</p>

      {action && (onAction ? (
        <button className="button" type="button" onClick={onAction}>{action}</button>
      ) : (
        <Link className="button" to={to}>{action}</Link>
      ))}
    </div>
  );
}
