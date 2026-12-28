# XPhish — Explainable AI for Cross-Domain Phishing URL Detection

A full-stack web application and research pipeline for **URL-only phishing detection**, **cross-domain evaluation**, **Explainable AI (Exact GNB Log-Odds, Kernel SHAP, TreeSHAP, and LIME)**, and **pre-click cybersecurity heuristic checks**.

## Project Structure
```
xphish-web/
├── backend/
│   ├── main.py                  # FastAPI REST API
│   ├── model_service.py         # GaussianNB + Exact LLR + Kernel SHAP + LIME + heuristics
│   ├── feature_extractor.py     # 30 deterministic lexical URL features (offline tldextract)
│   ├── dataset_service.py       # Dynamic benchmark, XGBoost comparison & data/ CSV inventory
│   ├── auth_service.py          # PBKDF2-HMAC-SHA256 + HMAC bearer token auth
│   ├── database.py              # SQLite persistence (users, scans, alerts, contact_messages)
│   ├── train_pipeline.py        # Multi-corpus GaussianNB training + overlap purge + SHAP/LIME
│   ├── train_xgboost.py         # Tuned XGBoost (depths 6/8/10) + native C++ TreeSHAP
│   ├── artifacts/               # Saved joblib models, configs, and JSON evaluation reports
│   └── data/                    # 4 raw CSV datasets (1,697,364 total rows)
└── frontend/                    # React 18 + TypeScript + Vite + Tailwind CSS + Recharts
```

## Model Comparison & Observed Accuracy (`backend/data/`)

| Model | Pool / Eval Split | Accuracy | Precision | Recall | F1-Score | Specificity | ROC-AUC |
|---|---|---:|---:|---:|---:|---:|---:|
| **GaussianNB (`var_smoothing=1e-9`)** | External Holdout (`N=1,637`, overlap-removed) | **80.21%** | **100.00%** | 60.49% | 75.38% | **100.00%** | 0.8614 |
| **XGBoost (`Depth 6`, hist)** | Internal 80/20 Val (`N=51,084`) | 91.01% | — | — | 91.02% | — | 0.9710 |
| **XGBoost (`Depth 8`, Winner)** | Internal 80/20 Val (`N=51,084`) | **91.21%** | — | — | **91.22%** | — | **0.9722** |
| **XGBoost (`Depth 10`, hist)** | Internal 80/20 Val (`N=51,084`) | 91.18% | — | — | 91.21% | — | **0.9724** |
| **XGBoost (`Depth 8`)** | Raw External Holdout (`N=1,634`) | 49.88% | 50.03% | 99.39% | 66.56% | 0.00% | 0.4785 |

> **Why keep `GaussianNB` as the live web default?**
> Inspection of `backend/data/` revealed a cross-dataset **URL scheme artifact**: `phishing_features.csv` has **100% scheme-less** legitimate rows (`google.com`) and **100% schemed** phishing rows (`http://` / `https://`), while `StealthPhisher.csv` has **100% `https://`** for legitimate rows. Deep XGBoost trees latched onto scheme/slash shortcuts, dropping external specificity to `0.00%` despite `91.21%` internal validation accuracy.

### Original IEEE Reference Benchmark (`PhishBench`, `N = 549`)
- **Accuracy:** `89.0710%` | **Precision:** `97.7778%` | **Recall:** `80.0000%` | **F1:** `88.0000%` | **Specificity:** `98.1752%` | **ROC-AUC:** `0.917684` | **MCC:** `0.794780`
- **Confusion Matrix:** `TN = 269`, `FP = 5`, `FN = 55`, `TP = 220`

## Explainability Audits
- **XGBoost Native C++ TreeSHAP (Top 5):** `path_length` (`1.9173`), `slash_count` (`1.4227`), `tld_length` (`1.2409`), `https_flag` (`0.7002`), `path_segment_count` (`0.6873`)
- **Kernel SHAP (GaussianNB, Top 5):** `url_entropy` (`1.1006`), `special_char_ratio` (`0.5272`), `suspicious_keyword_count` (`0.3535`), `ampersand_count` (`0.2203`), `query_length` (`0.1755`)
- **LIME Fidelity Audit (GaussianNB, 40 external URLs):** Average `R² = 0.0097`, approximation error `0.6174`, prediction agreement `32.5%` (vs. `0.2344` / `0.3811` / `75%` in original paper).

## Quick Start
```powershell
# 1) Start FastAPI Backend
cd xphish-web\backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000

# 2) Start React Frontend (new terminal)
cd xphish-web\frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
- **Web App:** http://127.0.0.1:5173
- **Swagger API Docs:** http://127.0.0.1:8000/docs

## Retraining Scripts
```powershell
cd xphish-web\backend
python train_pipeline.py   # GaussianNB + cross-domain holdout + Kernel SHAP + LIME
python train_xgboost.py    # Tuned XGBoost (depths 6/8/10) + native C++ TreeSHAP
```

## Disclaimer
Predictions are probabilistic decision-support estimates, not absolute guarantees of website safety.
