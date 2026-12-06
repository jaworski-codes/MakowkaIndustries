import { Component, type ReactNode } from 'react';

type State = { error: Error | null };

/** Shows the error instead of a blank window when a screen crashes. */
export class ScreenBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="history-screen">
        <h1 style={{ fontSize: 24 }}>Ten ekran się wysypał</h1>
        <p className="section-sub">Przełącz zakładkę albo uruchom konsolę ponownie. Szczegóły: {this.state.error.message}</p>
      </main>
    );
  }
}
