import { Component } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

/** Если что-то сломалось, показываем причину и выход, а не пустой экран */
class Guard extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  reset = () => { for (const k of ["symbol", "tf", "view"]) try { localStorage.removeItem("signal-" + k); } catch { /* память браузера закрыта */ } location.reload(); };
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="crash" role="alert"><h1>Этот график не открылся</h1><p>Вернись к биткоину на 4 часах. Журнал и ключи останутся.</p><button type="button" className="main" onClick={this.reset}>Открыть BTC</button><p className="dim">{String(this.state.error?.message || this.state.error)}</p></div>;
  }
}
createRoot(document.getElementById("root")).render(<Guard><App /></Guard>);
