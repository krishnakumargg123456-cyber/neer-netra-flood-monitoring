"""
NeerNetra — Team CipherNova
Optional Python Retraining Script (scikit-learn Random Forest + PyTorch/Keras LSTM ready)

Usage (when real IMD / CWC / India-WRIS historical CSV logs are available):
    pip install pandas numpy scikit-learn joblib
    python server/ml/train_rf_lstm.py --csv server/ml/training-dataset.csv --out server/ml/python_rf_model.joblib

Default dataset columns:
    archetype,rainfall_24h_mm,rainfall_72h_mm,discharge_surge_ratio,
    soil_moisture_pct,pressure_drop_3h_hpa,elevation_m,slope_deg,
    seismic_proximity_idx,flood_event
"""

import argparse
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, brier_score_loss, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split

FEATURES = [
    "rainfall_24h_mm",
    "rainfall_72h_mm",
    "discharge_surge_ratio",
    "soil_moisture_pct",
    "pressure_drop_3h_hpa",
    "elevation_m",
    "slope_deg",
    "seismic_proximity_idx",
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", default="server/ml/training-dataset.csv")
    parser.add_argument("--out", default="server/ml/python_rf_model.joblib")
    parser.add_argument("--metrics-out", default="server/ml/python_metrics.json")
    args = parser.parse_args()

    df = pd.read_csv(args.csv)
    X = df[FEATURES].to_numpy(dtype=np.float32)
    y = df["flood_event"].to_numpy(dtype=np.int32)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    base_rf = RandomForestClassifier(
        n_estimators=200,
        max_depth=10,
        min_samples_leaf=4,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )
    model = CalibratedClassifierCV(base_rf, method="isotonic", cv=5)
    model.fit(X_train, y_train)

    probs = model.predict_proba(X_test)[:, 1]
    preds = (probs >= 0.5).astype(int)

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_auc = cross_val_score(base_rf, X, y, cv=skf, scoring="roc_auc").mean()

    metrics = {
        "accuracy": round(float(accuracy_score(y_test, preds)) * 100, 2),
        "precision": round(float(precision_score(y_test, preds)) * 100, 2),
        "recall": round(float(recall_score(y_test, preds)) * 100, 2),
        "f1": round(float(f1_score(y_test, preds)) * 100, 2),
        "roc_auc": round(float(roc_auc_score(y_test, probs)), 4),
        "cv5_roc_auc": round(float(cv_auc), 4),
        "brier_score": round(float(brier_score_loss(y_test, probs)), 4),
    }

    joblib.dump({"model": model, "features": FEATURES, "metrics": metrics}, args.out)
    Path(args.metrics_out).write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print("Saved Python model:", args.out)
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
