from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import numpy as np
from xgboost import XGBClassifier
import os

# ---- Config ----
MODEL_PATH = os.environ.get("MODEL_PATH", "sentiment_profit_model.json")
ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173").split(",")

# ---- App ----
app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": ALLOWED_ORIGINS}})

# ---- Load model ----
model = XGBClassifier()
model.load_model(MODEL_PATH)

# Features expected by the model (same order used during training)
FEATURES = [
    "sentiment_class", "sentiment_1d", "sentiment_3d",
    "execution_price", "size_usd", "side_num"
]

# Helper: map side text → numeric
SIDE_MAP = {"BUY": 1, "SELL": -1}

# Helper: map sentiment words → numeric (if user passes text)
SENT_MAP = {
    "fear": -1, "extreme fear": -1,
    "greed": 1, "extreme greed": 1,
    "neutral": 0
}

def coerce_inputs(df: pd.DataFrame) -> pd.DataFrame:
    """Ensure required columns exist and are numeric; derive side_num if only 'side' present."""
    # If side_num not provided, derive from 'side'
    if "side_num" not in df.columns and "side" in df.columns:
        df["side_num"] = (
            df["side"].astype(str).str.upper().map(SIDE_MAP)
        )

    # Allow sentiment labels as text
    for col in ["sentiment_class", "sentiment_1d", "sentiment_3d"]:
        if col in df.columns:
            # Try numeric first; fallback: map text
            coerced = pd.to_numeric(df[col], errors="coerce")
            needs_map = coerced.isna()
            if needs_map.any():
                df.loc[needs_map, col] = (
                    df.loc[needs_map, col]
                      .astype(str).str.strip().str.lower()
                      .map(SENT_MAP)
                )
            # Final numeric conversion
            df[col] = pd.to_numeric(df[col], errors="coerce")

    # Ensure all required columns exist
    missing = [c for c in FEATURES if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns: {missing}")

    # Convert all to numeric
    for c in FEATURES:
        df[c] = pd.to_numeric(df[c], errors="coerce")

    # Drop rows with any NA in features
    clean = df.dropna(subset=FEATURES)
    return clean

@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": True}

@app.post("/predict")
def predict():
    """
    Accepts:
      - JSON with {"rows":[ {...}, {...} ]}
      - or CSV upload as multipart/form-data under key "file"
    Returns:
      - JSON with probabilities for each valid row
    """
    try:
        if request.files.get("file"):
            df = pd.read_csv(request.files["file"])
        else:
            payload = request.get_json(silent=True) or {}
            rows = payload.get("rows", [])
            df = pd.DataFrame(rows)

        if df.empty:
            return jsonify({"error": "No data provided"}), 400

        clean = coerce_inputs(df.copy())

        if clean.empty:
            return jsonify({"error": "All rows invalid or missing required fields"}), 400

        X = clean[FEATURES].values
        probs = model.predict_proba(X)[:, 1]

        clean_out = clean.copy()
        clean_out["profit_prob"] = probs

        # Return original index mapping if present
        return jsonify({
            "count": int(len(clean_out)),
            "predictions": clean_out.assign(row_id=clean_out.index)[
                ["row_id", "profit_prob"]
            ].to_dict(orient="records")
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 400

if __name__ == "__main__":
    # Flask dev server
    app.run(host="0.0.0.0", port=8000, debug=True)
