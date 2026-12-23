import { Component } from "react";
import { Notice } from "./ui.jsx";

/** Keeps the rest of the app usable if a view fails. */
export class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return <Notice tone="error" title="This report could not be displayed"><p>Try scanning the project again.</p></Notice>;
  }
}
