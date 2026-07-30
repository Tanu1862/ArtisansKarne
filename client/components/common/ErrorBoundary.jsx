import React from "react";
import { FiAlertCircle } from "react-icons/fi";

export default class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error("Frontend render error:", error, info);
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="wrap empty" role="alert">
        <FiAlertCircle />
        <h1>Something went wrong</h1>
        <p>This page could not be displayed.</p>
        <button className="button" type="button" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </main>
    );
  }
}
