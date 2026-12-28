"""
XPhish Real Training, Cross-Domain Evaluation, SHAP & LIME Audit Pipeline
Uses the real CSV datasets inside backend/data/:
  Training Pool (3 corpora):
    - archive/StealthPhisher.csv          (Label: Legitimate=0, Phishing=1)
    - archive (1)/phishing_site_urls.csv  (Label: good=0, bad=1)
    - archive (2)/malicious_phish.csv     (type: benign=0, phishing=1)
  External Cross-Domain Holdout (overlap-removed):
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
from sklearn.model_selection import StratifiedKFold
from sklearn.naive_bayes import GaussianNB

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
PER_CLASS_PER_CORPUS = 20_000  # 120,000 total multi-corpus training candidates


def norm_key(u: str) -> str:
    return str(u).strip().lower().rstrip("/")


def sample_binary(df: pd.DataFrame, url_col: str, label_col: str, pos_vals: set, neg_vals: set, n_per_class: int, source_name: str):
    df = df.copy()
    df["raw_url"] = df[url_col].astype(str).str.strip()
    df["lbl_raw"] = df[label_col].astype(str).str.strip()
    pos = df[df["lbl_raw"].isin(pos_vals)][["raw_url"]].assign(label=1, source=source_name)
    neg = df[df["lbl_raw"].isin(neg_vals)][["raw_url"]].assign(label=0, source=source_name)
    pos = pos.sample(n=min(len(pos), n_per_class), random_state=RNG_SEED)
    neg = neg.sample(n=min(len(neg), n_per_class), random_state=RNG_SEED)
    return pd.concat([pos, neg], ignore_index=True)


def extract_matrix(df: pd.DataFrame):
    rows = []
    labels = []
    sources = []
    urls = []
    domains = []
    skipped = 0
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
        sources.append(rec.source)
        urls.append(u)
        domains.append((urlsplit(parsed).hostname or "").lower())
    X = pd.DataFrame(rows, columns=FEATURE_NAMES)
    y = np.array(labels, dtype=np.int64)
    return X, y, urls, domains, sources, skipped


def compute_metrics(y_true: np.ndarray, y_prob: np.ndarray, threshold: float = 0.5):
    y_pred = (y_prob >= threshold).astype(np.int64)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    spec = tn / max(tn + fp, 1)
    fpr = fp / max(fp + tn, 1)
    fnr = fn / max(fn + tp, 1)
    return {
        "n": int(len(y_true)),
        "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp),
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
    t_start = time.perf_counter()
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
    print(f"   Deduplicated training candidates: {len(train_raw)}")

    print("2) Loading external cross-domain holdout (phishing_features.csv) & removing exact URL overlap ...")
    ext_full = pd.read_csv(DATA_DIR / "archive (3)" / "phishing_features.csv", usecols=["url", "label"])
    ext_full["raw_url"] = ext_full["url"].astype(str).str.strip()
    ext_full["key"] = ext_full["raw_url"].map(norm_key)
    ext_clean = ext_full[~ext_full["key"].isin(train_keys)].drop_duplicates(subset=["key"]).copy()
    ext_pos = ext_clean[ext_clean["label"] == 1].sample(n=min(820, (ext_clean["label"] == 1).sum()), random_state=RNG_SEED)
    ext_neg = ext_clean[ext_clean["label"] == 0].copy()
    ext_bal = pd.concat([ext_neg, ext_pos], ignore_index=True)
    ext_bal["source"] = "PhishingFeatures_External"
    print(f"   Overlap removed! Balanced external test pool: {len(ext_bal)} (0={len(ext_neg)}, 1={len(ext_pos)})")

    print("3) Extracting 30 lexical URL features for training & external test ...")
    t_feat = time.perf_counter()
    X_train, y_train, _, domains_train, _, skipped_tr = extract_matrix(train_raw)
    X_ext, y_ext, urls_ext, _, _, skipped_ext = extract_matrix(ext_bal)
    print(f"   Extracted train={len(X_train)} (skipped={skipped_tr}), ext={len(X_ext)} (skipped={skipped_ext}) in {time.perf_counter()-t_feat:.1f}s")

    print("4) Running 5-fold Stratified Cross-Validation on training pool ...")
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=RNG_SEED)
    cv_accs, cv_f1s, cv_bals, cv_aucs, cv_fprs = [], [], [], [], []
    for tr_idx, va_idx in skf.split(X_train, y_train):
        m = GaussianNB(var_smoothing=1e-9)
        m.fit(X_train.iloc[tr_idx], y_train[tr_idx])
        p = m.predict_proba(X_train.iloc[va_idx])[:, 1]
        cm = compute_metrics(y_train[va_idx], p, 0.5)
        cv_accs.append(cm["accuracy"] / 100)
        cv_f1s.append(cm["f1_score"] / 100)
        cv_bals.append(cm["balanced_accuracy"] / 100)
        cv_aucs.append(cm["roc_auc"])
        cv_fprs.append(cm["fpr"] / 100)

    print("5) Fitting final GaussianNB(var_smoothing=1e-9) on full training pool ...")
    t_fit = time.perf_counter()
    model = GaussianNB(var_smoothing=1e-9)
    model.fit(X_train, y_train)
    fit_sec = time.perf_counter() - t_fit

    # Evaluate on untouched overlap-removed external holdout
    ext_prob = model.predict_proba(X_ext)[:, 1]
    ext_metrics = compute_metrics(y_ext, ext_prob, 0.5)
    print(f"   EXTERNAL METRICS (N={ext_metrics['n']}): Acc={ext_metrics['accuracy']}% Prec={ext_metrics['precision']}% Rec={ext_metrics['recall']}% F1={ext_metrics['f1_score']}% Spec={ext_metrics['specificity']}% AUC={ext_metrics['roc_auc']} MCC={ext_metrics['mcc']}")

    # Save SHAP background (1,000 stratified rows)
    bg_pos = X_train[y_train == 1].sample(n=500, random_state=RNG_SEED)
    bg_neg = X_train[y_train == 0].sample(n=500, random_state=RNG_SEED)
    bg_df = pd.concat([bg_neg, bg_pos], ignore_index=True)
    bg_path = ART_DIR / "SHAP_Background_Features.csv"
    bg_df.to_csv(bg_path, index=False)

    # Save Joblib model
    model_path = ART_DIR / "XPhish_Final_Model.joblib"
    joblib.dump(model, model_path)
    model_bytes = model_path.stat().st_size
    model_sha = hashlib.sha256(model_path.read_bytes()).hexdigest()

    # Save LIME fidelity audit on 40 external instances
    print("6) Running real LIME local surrogate fidelity audit (40 external URLs) ...")
    from lime.lime_tabular import LimeTabularExplainer

    lime_exp = LimeTabularExplainer(
        training_data=bg_df.to_numpy(dtype=np.float64),
        feature_names=FEATURE_NAMES,
        class_names=["Legitimate", "Phishing"],
        mode="classification",
        discretize_continuous=False,
        random_state=RNG_SEED,
    )
    rng = np.random.default_rng(RNG_SEED)
    sample_idx = rng.choice(len(X_ext), size=min(40, len(X_ext)), replace=False)
    r2_list, err_list, agree_list = [], [], []
    X_ext_np = X_ext.to_numpy(dtype=np.float64)
    for idx in sample_idx:
        row = X_ext_np[idx]
        p_true = float(ext_prob[idx])
        y_hat = int(p_true >= 0.5)
        e = lime_exp.explain_instance(
            row,
            lambda arr: model.predict_proba(pd.DataFrame(arr, columns=FEATURE_NAMES)),
            num_features=10,
            labels=(1,),
        )
        local_p = float(e.local_pred[0]) if len(e.local_pred) else p_true
        r2_list.append(float(e.score))
        err_list.append(abs(p_true - local_p))
        agree_list.append(int((local_p >= 0.5) == (y_hat == 1)))

    lime_audit = {
        "evaluated_instances": int(len(sample_idx)),
        "average_r2": round(float(np.mean(r2_list)), 4),
        "approximation_error": round(float(np.mean(err_list)), 4),
        "prediction_agreement_pct": round(float(np.mean(agree_list) * 100), 2),
    }
    print(f"   LIME AUDIT: R²={lime_audit['average_r2']} Error={lime_audit['approximation_error']} Agreement={lime_audit['prediction_agreement_pct']}%")

    # Real Kernel SHAP spot-check on 5 external instances
    print("7) Running real Kernel SHAP verification (5 external URLs, kmeans=25, nsamples=128) ...")
    import shap

    bg_sum = shap.kmeans(bg_df, 25)

    def log_odds(arr):
        f = pd.DataFrame(arr, columns=FEATURE_NAMES)
        pr = np.clip(model.predict_proba(f), 1e-15, 1.0 - 1e-15)
        return np.log(pr[:, 1] / pr[:, 0])

    k_exp = shap.KernelExplainer(log_odds, bg_sum)
    sv = k_exp.shap_values(X_ext.iloc[:5], nsamples=128, silent=True)
    if isinstance(sv, list):
        sv = sv[0]
    sv_arr = np.asarray(sv)
    mean_abs = np.abs(sv_arr).mean(axis=0)
    top_idx = np.argsort(-mean_abs)[:5]
    shap_top5 = [
        {"feature": FEATURE_NAMES[i], "mean_abs_shap": round(float(mean_abs[i]), 4)}
        for i in top_idx
    ]
    print(f"   KERNEL SHAP TOP 5: {shap_top5}")

    # Save Config JSON & Metadata JSON
    config = {
        "framework": "XPhish",
        "model_name": "Gaussian Naive Bayes",
        "model_parameters": {"var_smoothing": 1e-09},
        "feature_selection": "All Features",
        "feature_count": len(FEATURE_NAMES),
        "features": FEATURE_NAMES,
        "sample_weighting": "W1 - Unweighted",
        "decision_threshold": 0.5,
        "training_datasets": ["StealthPhisher", "PhishingSiteURLs", "MaliciousPhish"],
        "external_dataset": "PhishingFeatures_External",
        "label_mapping": {"0": "Legitimate", "1": "Phishing"},
        "random_state": RNG_SEED,
        "development_performance": {
            "mean_accuracy": float(np.mean(cv_accs)),
            "mean_f1_score": float(np.mean(cv_f1s)),
            "mean_balanced_accuracy": float(np.mean(cv_bals)),
            "mean_roc_auc": float(np.mean(cv_aucs)),
            "mean_false_positive_rate": float(np.mean(cv_fprs)),
        },
        "external_evaluation_protocol": {
            "remove_exact_url_overlap": True,
            "allow_external_model_tuning": False,
        },
        "explainability_methods": ["Exact GNB LLR", "SHAP", "LIME"],
        "sklearn_version": sklearn.__version__,
        "configuration_frozen": True,
        "external_evaluation_completed": True,
        "frozen_at_utc": datetime.now(timezone.utc).isoformat(),
    }
    cfg_path = ART_DIR / "XPhish_Final_Configuration.json"
    cfg_path.write_text(json.dumps(config, indent=2), encoding="utf-8")

    metadata = {
        "framework": "XPhish",
        "model_name": "Gaussian Naive Bayes",
        "model_parameters": {"var_smoothing": 1e-09},
        "training_records": int(len(X_train)),
        "legitimate_records": int((y_train == 0).sum()),
        "phishing_records": int((y_train == 1).sum()),
        "unique_domain_groups": int(len(set(domains_train))),
        "feature_count": len(FEATURE_NAMES),
        "features": FEATURE_NAMES,
        "training_datasets": ["StealthPhisher", "PhishingSiteURLs", "MaliciousPhish"],
        "decision_threshold": 0.5,
        "training_time_seconds": round(fit_sec, 4),
        "model_size_bytes": int(model_bytes),
        "model_sha256": model_sha,
        "sklearn_version": sklearn.__version__,
        "external_dataset": "PhishingFeatures_External",
        "external_dataset_used_for_training": False,
        "external_evaluation_completed": True,
    }
    (ART_DIR / "XPhish_Final_Model_Metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    report = {
        "trained_from": "backend/data/ (real CSVs)",
        "total_pipeline_seconds": round(time.perf_counter() - t_start, 2),
        "external_metrics": ext_metrics,
        "cv_5fold": config["development_performance"],
        "lime_audit": lime_audit,
        "kernel_shap_top5": shap_top5,
        "training_metadata": metadata,
    }
    (ART_DIR / "XPhish_Evaluation_Report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"DONE in {report['total_pipeline_seconds']}s! Saved artifacts to {ART_DIR}")


if __name__ == "__main__":
    main()
