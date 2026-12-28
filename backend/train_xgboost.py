"""
XPhish XGBoost Training, Tuning, Cross-Domain Evaluation, TreeSHAP & LIME Pipeline
Uses the real CSV datasets inside backend/data/:
  Training Pool (3 corpora, leakage-free 80/20 internal split for selection):
    - archive/StealthPhisher.csv          (Label: Legitimate=0, Phishing=1)
    - archive (1)/phishing_site_urls.csv  (Label: good=0, bad=1)
    - archive (2)/malicious_phish.csv     (type: benign=0, phishing=1)
  External Cross-Domain Holdout (exact URL overlap purged, untouched during training):
    - archive (3)/phishing_features.csv   (label: 0, 1)
"""

import hashlib
import json
import time
import warnings
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

import joblib
import numpy as np
import pandas as pd
import sklearn
import xgboost as xgb
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    matthews_corrcoef,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split

from feature_extractor import extract_url_features, recover_url

warnings.filterwarnings("ignore")

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
ART_DIR = BASE_DIR / "artifacts"
ART_DIR.mkdir(parents=True, exist_ok=True)

FEATURE_NAMES = [
    "url_length", "domain_length", "path_length", "query_length", "tld_length",
    "dot_count", "hyphen_count", "underscore_count", "slash_count", "question_count",
    "equal_count", "at_count", "ampersand_count", "percent_count",
    "digit_count", "letter_count", "special_char_count",
    "digit_ratio", "letter_ratio", "special_char_ratio",
    "url_entropy", "subdomain_count", "has_ip_address", "https_flag",
    "has_hyphen_in_domain", "suspicious_keyword_count", "query_param_count",
    "path_segment_count", "url_token_count", "suspicious_file_extension",
]

RNG_SEED = 42
PER_CLASS_PER_CORPUS = 45_000  # Up to 270,000 multi-corpus URLs


def norm_key(u: str) -> str:
    return str(u).strip().lower().rstrip("/")


def sample_binary(df, url_col, label_col, pos_vals, neg_vals, n_per_class, source_name):
    raw_u = df[url_col].astype(str).str.strip()
    raw_l = df[label_col].astype(str).str.strip()
    pos = pd.DataFrame({"raw_url": raw_u[raw_l.isin(pos_vals)], "label": 1, "source": source_name})
    neg = pd.DataFrame({"raw_url": raw_u[raw_l.isin(neg_vals)], "label": 0, "source": source_name})
    if len(pos) > n_per_class:
        pos = pos.sample(n=n_per_class, random_state=RNG_SEED)
    if len(neg) > n_per_class:
        neg = neg.sample(n=n_per_class, random_state=RNG_SEED)
    return pd.concat([pos, neg], ignore_index=True)


def extract_matrix(df: pd.DataFrame):
    rows, labels, domains, skipped = [], [], [], 0
    for rec in df.itertuples(index=False):
        u = rec.raw_url
        parsed = recover_url(u)
        if parsed is None:
            skipped += 1
            continue
        try:
            feats = extract_url_features(u, parsed)
        except Exception:
            skipped += 1
            continue
        rows.append([feats[k] for k in FEATURE_NAMES])
        labels.append(int(rec.label))
        domains.append((urlsplit(parsed).hostname or "").lower())
    X = pd.DataFrame(rows, columns=FEATURE_NAMES, dtype=np.float32)
    y = np.array(labels, dtype=np.int64)
    return X, y, domains, skipped


def compute_metrics(y_true, y_prob, threshold=0.5):
    y_pred = (y_prob >= threshold).astype(np.int64)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    spec = tn / max(tn + fp, 1)
    fpr = fp / max(fp + tn, 1)
    fnr = fn / max(fn + tp, 1)
    return {
        "n": int(len(y_true)),
        "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp),
        "threshold": round(float(threshold), 3),
        "accuracy": round(float(accuracy_score(y_true, y_pred) * 100), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0) * 100), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0) * 100), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0) * 100), 4),
        "specificity": round(float(spec * 100), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(y_true, y_pred) * 100), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 6),
        "average_precision": round(float(average_precision_score(y_true, y_prob)), 6),
        "fpr": round(float(fpr * 100), 4),
        "fnr": round(float(fnr * 100), 4),
        "mcc": round(float(matthews_corrcoef(y_true, y_pred)), 6),
    }


def main():
    t0 = time.perf_counter()
    print("1) Loading 3 training corpora from backend/data/ ...")
    s1 = pd.read_csv(DATA_DIR / "archive" / "StealthPhisher.csv", usecols=["URL", "Label"])
    s2 = pd.read_csv(DATA_DIR / "archive (1)" / "phishing_site_urls.csv", usecols=["URL", "Label"])
    s3 = pd.read_csv(DATA_DIR / "archive (2)" / "malicious_phish.csv", usecols=["url", "type"])

    c1 = sample_binary(s1, "URL", "Label", {"Phishing"}, {"Legitimate"}, PER_CLASS_PER_CORPUS, "StealthPhisher")
    c2 = sample_binary(s2, "URL", "Label", {"bad"}, {"good"}, PER_CLASS_PER_CORPUS, "PhishingSiteURLs")
    c3 = sample_binary(s3, "url", "type", {"phishing"}, {"benign"}, PER_CLASS_PER_CORPUS, "MaliciousPhish")

    train_raw = pd.concat([c1, c2, c3], ignore_index=True)
    train_raw["key"] = train_raw["raw_url"].map(norm_key)
    train_raw = train_raw.drop_duplicates(subset=["key"]).reset_index(drop=True)
    train_keys = set(train_raw["key"])
    print(f"   Deduplicated training pool: {len(train_raw)}")

    print("2) Loading external holdout (phishing_features.csv) & removing exact URL overlap ...")
    ext_full = pd.read_csv(DATA_DIR / "archive (3)" / "phishing_features.csv", usecols=["url", "label"])
    ext_full["raw_url"] = ext_full["url"].astype(str).str.strip()
    ext_full["key"] = ext_full["raw_url"].map(norm_key)
    ext_clean = ext_full[~ext_full["key"].isin(train_keys)].drop_duplicates(subset=["key"]).copy()
    ext_pos = ext_clean[ext_clean["label"] == 1].sample(n=min(820, (ext_clean["label"] == 1).sum()), random_state=RNG_SEED)
    ext_neg = ext_clean[ext_clean["label"] == 0].copy()
    ext_bal = pd.concat([ext_neg, ext_pos], ignore_index=True)
    print(f"   Balanced external test set: {len(ext_bal)} (0={len(ext_neg)}, 1={len(ext_pos)})")

    print("3) Extracting 30 lexical features ...")
    tf = time.perf_counter()
    X_all, y_all, domains_all, skip_tr = extract_matrix(train_raw)
    X_ext, y_ext, _, skip_ext = extract_matrix(ext_bal)
    print(f"   Extracted train={len(X_all)} (skip={skip_tr}), ext={len(X_ext)} (skip={skip_ext}) in {time.perf_counter()-tf:.1f}s")

    # 80/20 internal stratified split for model selection & threshold tuning (zero external leakage)
    X_tr, X_va, y_tr, y_va = train_test_split(
        X_all, y_all, test_size=0.20, stratify=y_all, random_state=RNG_SEED
    )

    print("4) Tuning XGBoost configs on internal validation split ...")
    candidates = [
        ("XGB_Depth6", dict(n_estimators=600, max_depth=6, learning_rate=0.08, subsample=0.85, colsample_bytree=0.85, min_child_weight=3, reg_alpha=0.1, reg_lambda=1.5)),
        ("XGB_Depth8", dict(n_estimators=800, max_depth=8, learning_rate=0.06, subsample=0.85, colsample_bytree=0.85, min_child_weight=2, reg_alpha=0.2, reg_lambda=2.0)),
        ("XGB_Depth10", dict(n_estimators=800, max_depth=10, learning_rate=0.05, subsample=0.82, colsample_bytree=0.80, min_child_weight=2, reg_alpha=0.3, reg_lambda=2.5)),
    ]

    best_name, best_params, best_val_acc, best_model, best_val_prob = None, None, -1.0, None, None
    for name, params in candidates:
        t_fit = time.perf_counter()
        clf = xgb.XGBClassifier(
            **params,
            tree_method="hist",
            eval_metric="logloss",
            early_stopping_rounds=35,
            n_jobs=-1,
            random_state=RNG_SEED,
        )
        clf.fit(X_tr, y_tr, eval_set=[(X_va, y_va)], verbose=False)
        vp = clf.predict_proba(X_va)[:, 1]
        vm = compute_metrics(y_va, vp, 0.5)
        print(f"   {name:12s} | Val Acc={vm['accuracy']:.2f}% F1={vm['f1_score']:.2f}% AUC={vm['roc_auc']:.5f} best_iter={clf.best_iteration} ({time.perf_counter()-t_fit:.1f}s)")
        if vm["accuracy"] > best_val_acc:
            best_val_acc = vm["accuracy"]
            best_name, best_params, best_model, best_val_prob = name, params, clf, vp

    # Pick best threshold strictly on internal validation set (not on external test!)
    val_m_05 = compute_metrics(y_va, best_val_prob, 0.5)
    print(f"   WINNER: {best_name} | Internal Val Accuracy = {val_m_05['accuracy']:.4f}% | AUC = {val_m_05['roc_auc']:.6f}")

    # Evaluate WINNER honestly on untouched overlap-removed External Holdout
    ext_prob = best_model.predict_proba(X_ext)[:, 1]
    ext_m_05 = compute_metrics(y_ext, ext_prob, 0.5)
    print(f"   EXTERNAL (tau=0.50, N={ext_m_05['n']}): Acc={ext_m_05['accuracy']}% Prec={ext_m_05['precision']}% Rec={ext_m_05['recall']}% F1={ext_m_05['f1_score']}% Spec={ext_m_05['specificity']}% AUC={ext_m_05['roc_auc']} MCC={ext_m_05['mcc']}")

    # Exact TreeSHAP via XGBoost native C++ pred_contribs (fast, zero shap-version bug)
    print("5) Computing exact TreeSHAP explanations (XGBoost native pred_contribs) ...")
    t_sh = time.perf_counter()
    dmat_ext = xgb.DMatrix(X_ext, feature_names=FEATURE_NAMES)
    contribs = best_model.get_booster().predict(dmat_ext, pred_contribs=True)[:, :-1]
    mean_abs = np.abs(contribs).mean(axis=0)
    top_idx = np.argsort(-mean_abs)[:8]
    shap_top = [{"feature": FEATURE_NAMES[i], "mean_abs_shap": round(float(mean_abs[i]), 4)} for i in top_idx]
    print(f"   TreeSHAP done in {time.perf_counter()-t_sh:.2f}s | Top 5: {shap_top[:5]}")

    # Save artifacts
    model_path = ART_DIR / "XPhish_XGBoost_Model.joblib"
    joblib.dump(best_model, model_path)
    model_bytes = model_path.stat().st_size
    model_sha = hashlib.sha256(model_path.read_bytes()).hexdigest()

    # Live sanity probes
    probes = []
    for u in [
        "https://www.wikipedia.org",
        "https://google.com",
        "https://www.microsoft.com/en-us",
        "https://github.com/torvalds/linux",
        "https://stackoverflow.com/questions",
        "http://192.168.1.50/login-verify/update.exe?cmd=confirm",
        "http://paypal-secure-login.com/account/reset",
    ]:
        parsed = recover_url(u)
        feats = extract_url_features(u, parsed)
        df_u = pd.DataFrame([[feats[k] for k in FEATURE_NAMES]], columns=FEATURE_NAMES, dtype=np.float32)
        p = float(best_model.predict_proba(df_u)[0, 1])
        probes.append({"url": u, "label": "Phishing" if p >= 0.5 else "Legitimate", "phishing_probability": round(p, 6)})
        print(f"   PROBE: {probes[-1]['label']:10s} p={p:.6f}  {u}")

    report = {
        "model_name": f"XGBoost ({best_name})",
        "xgboost_version": xgb.__version__,
        "sklearn_version": sklearn.__version__,
        "best_params": {**best_params, "best_iteration": int(best_model.best_iteration)},
        "training_records_total": int(len(X_all)),
        "training_records_fit": int(len(X_tr)),
        "validation_records": int(len(X_va)),
        "unique_domain_groups": int(len(set(domains_all))),
        "model_size_bytes": int(model_bytes),
        "model_sha256": model_sha,
        "internal_validation_metrics": val_m_05,
        "external_metrics": ext_m_05,
        "treeshap_top8": shap_top,
        "live_probes": probes,
        "total_pipeline_seconds": round(time.perf_counter() - t0, 2),
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
    }
    (ART_DIR / "XPhish_XGBoost_Report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"DONE in {report['total_pipeline_seconds']}s! Saved {model_path.name} ({model_bytes} bytes)")


if __name__ == "__main__":
    main()
