import React from "react";
import { Navigate } from "react-router-dom";
import Loading from "../components/common/Loading.jsx";
import useAuth from "../hooks/useAuth.js";

export default function Guard({ roles, children }) {
  const { user, loading, authenticated } = useAuth();

  if (loading) {
    return (
      <main className="wrap">
        <Loading text="Verifying your account…" />
      </main>
    );
  }

  if (!authenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
