import { Component, type ReactNode } from 'react';

/**
 * Keeps one broken screen from blanking the whole app. The tabs stay usable, so
 * the person can move on and the shop is not stuck at the counter.
 */
export class ScreenErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidUpdate(previous: { resetKey: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.failed)
      this.setState({ failed: false });
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-2xl px-4 pt-16 text-center">
        <p className="text-lg font-semibold">This screen could not be shown</p>
        <p className="mt-1 text-muted-foreground">Try another tab, or reload the page.</p>
        <button
          type="button"
          className="mt-6 h-12 rounded-2xl border-[1.5px] px-6 font-semibold"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </div>
    );
  }
}
