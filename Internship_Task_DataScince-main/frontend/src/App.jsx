import React from "react";
import { predictRows, predictCSV } from "./api";

const demoRow = {
  sentiment_class: 1,
  sentiment_1d: 1,
  sentiment_3d: 1,
  execution_price: 68000,
  size_usd: 1000,
  side_num: 1, // BUY=1, SELL=-1
};

export default function App() {
  const [rows, setRows] = React.useState([demoRow]);
  const [preds, setPreds] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const fileRef = React.useRef(null);
  const [error, setError] = React.useState("");

  function updateRow(i, key, value) {
    const next = [...rows];
    next[i] = { ...next[i], [key]: value };
    setRows(next);
  }

  function addRow() {
    setRows((r) => [
      ...r,
      { sentiment_class: 0, sentiment_1d: 0, sentiment_3d: 0, execution_price: "", size_usd: "", side_num: 1 },
    ]);
  }

  function removeRow(i) {
    setRows((r) => r.filter((_, idx) => idx !== i));
  }

  async function onPredict() {
    setLoading(true); setError(""); setPreds([]);
    try {
      const payload = rows.map((r) => ({ ...r }));
      const out = await predictRows(payload);
      setPreds(out.predictions);
    } catch (e) {
      setError(e.message || "Prediction failed");
    } finally {
      setLoading(false);
    }
  }

  async function onUploadCSV(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true); setError(""); setPreds([]);
    try {
      const out = await predictCSV(file);
      setPreds(out.predictions);
    } catch (e) {
      setError(e.message || "Upload failed");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white/70 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            📊 <span className="text-slate-800">Sentiment → Profitability</span> <span className="text-sky-600">Predictor</span>
          </h1>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500">
            <span className="Kbd">BUY = 1</span>
            <span className="Kbd">SELL = -1</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 grid gap-6">
        {/* Instructions */}
        <section className="Card p-5 md:p-6">
          <h2 className="text-lg font-semibold text-slate-800">Inputs</h2>
          <p className="mt-1 text-sm text-slate-600">
            Provide rows manually or upload a CSV with columns:
            <code className="mx-2 rounded bg-slate-100 px-1.5 py-0.5 text-[12px]">sentiment_class, sentiment_1d, sentiment_3d, execution_price, size_usd, side_num</code>
            <span className="text-slate-500">(or use <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-[12px]">side</code> as BUY/SELL)</span>.
          </p>

          {/* Rows editor */}
          <div className="mt-4 grid gap-3">
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center rounded-xl border border-slate-200 bg-white p-3">
                <input className="Input md:col-span-2" placeholder="sentiment_class (-1/0/1 or Fear/Neutral/Greed)"
                  value={r.sentiment_class} onChange={(e) => updateRow(i, "sentiment_class", e.target.value)} />
                <input className="Input md:col-span-2" placeholder="sentiment_1d (-1/0/1)"
                  value={r.sentiment_1d} onChange={(e) => updateRow(i, "sentiment_1d", e.target.value)} />
                <input className="Input md:col-span-2" placeholder="sentiment_3d (-1/0/1)"
                  value={r.sentiment_3d} onChange={(e) => updateRow(i, "sentiment_3d", e.target.value)} />
                <input className="Input md:col-span-2" placeholder="execution_price"
                  value={r.execution_price} onChange={(e) => updateRow(i, "execution_price", e.target.value)} />
                <input className="Input md:col-span-2" placeholder="size_usd"
                  value={r.size_usd} onChange={(e) => updateRow(i, "size_usd", e.target.value)} />
                <div className="md:col-span-1 flex items-center gap-2">
                  <input className="Input" placeholder="side_num (1/-1) or use side"
                    value={r.side_num ?? ""} onChange={(e) => updateRow(i, "side_num", e.target.value)} />
                </div>
                <button onClick={() => removeRow(i)} className="Btn Btn-secondary md:col-span-1">
                  Remove
                </button>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <button onClick={addRow} className="Btn Btn-secondary">+ Add row</button>
            <button onClick={onPredict} disabled={loading} className="Btn Btn-primary">
              {loading ? "Predicting…" : "Predict"}
            </button>
            <label className="Btn Btn-secondary cursor-pointer">
              Upload CSV
              <input type="file" accept=".csv" ref={fileRef} onChange={onUploadCSV} className="hidden" />
            </label>
          </div>

          {error && (
            <p className="mt-3 text-sm text-rose-600">
              <span className="font-semibold">Error:</span> {error}
            </p>
          )}
        </section>

        {/* Results */}
        {preds.length > 0 && (
          <section className="Card p-5 md:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-800">Results</h2>
              <span className="text-xs text-slate-500">{preds.length} rows</span>
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="Table">
                <thead>
                  <tr>
                    <th className="Th">#</th>
                    <th className="Th">Profit Probability</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {preds.map((p, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="Td text-slate-600">{p.row_id}</td>
                      <td className="Td font-medium text-slate-800">
                        {(p.profit_prob * 100).toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Tip: probabilities are from your trained XGBoost model. Higher = more likely profitable (historically).
            </p>
          </section>
        )}
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-10 text-center text-xs text-slate-500">
        Built by Basavaraj • Powered by XGBoost + Flask + React + Tailwind
      </footer>
    </div>
  );
}
