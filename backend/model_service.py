"""
XPhish Backend - Model & Explainability Service
Loads the real trained Gaussian Naive Bayes model (XPhish_Final_Model.joblib),
30-feature configuration, metadata, and 1,000-row SHAP background dataset.

Supports two explanation engines:
1. "exact_gnb": Exact analytical Gaussian Naive Bayes log-odds attribution
   relative to the 1,000-row background expectation (<1 ms, zero variance).
2. "kernel_shap": Approximate Kernel SHAP (256 samples) matching the IEEE paper
   and Streamlit prototype.
"""

import json
import time
import warnings
from pathlib import Path
from typing import Any, Dict, List, Tuple
from urllib.parse import urlsplit

import joblib
import numpy as np
import pandas as pd

from feature_extractor import extract_url_features, recover_url

warnings.filterwarnings("ignore", category=UserWarning)

_base = Path(__file__).resolve()
DEPLOYMENT_DIR = _base.parent / "artifacts"
if not (DEPLOYMENT_DIR / "XPhish_Final_Model.joblib").exists() and len(_base.parents) > 2:
    DEPLOYMENT_DIR = _base.parents[2] / "XPhish_Deployment (1)"

FEATURE_CATALOG: List[Dict[str, str]] = [
    # Length Descriptors (5)
    {"name": "url_length", "category": "Length Descriptors", "description": "Total character count of the raw URL string."},
    {"name": "domain_length", "category": "Length Descriptors", "description": "Character length of the extracted hostname."},
    {"name": "path_length", "category": "Length Descriptors", "description": "Length of the resource path segment after the host."},
    {"name": "query_length", "category": "Length Descriptors", "description": "Character count of the query string after '?'."},
    {"name": "tld_length", "category": "Length Descriptors", "description": "Length of the top-level domain suffix (0 for raw IPs)."},
    # Delimiter & Symbol Counts (9)
    {"name": "dot_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '.' used for subdomains or obfuscation."},
    {"name": "hyphen_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '-' across the full URL."},
    {"name": "underscore_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '_' in paths or query parameters."},
    {"name": "slash_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '/' indicating directory depth."},
    {"name": "question_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '?' starting query strings."},
    {"name": "equal_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '=' key-value assignment tokens."},
    {"name": "at_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '@' often abused to mask real hosts."},
    {"name": "ampersand_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '&' chaining query parameters."},
    {"name": "percent_count", "category": "Delimiter & Symbol Counts", "description": "Occurrences of '%' indicating URL-encoded characters."},
    # Composition & Ratios (6)
    {"name": "digit_count", "category": "Composition & Ratios", "description": "Total numeric digit characters (0-9)."},
    {"name": "letter_count", "category": "Composition & Ratios", "description": "Total alphabetic letter characters (a-z, A-Z)."},
    {"name": "special_char_count", "category": "Composition & Ratios", "description": "Total non-alphanumeric symbol characters."},
    {"name": "digit_ratio", "category": "Composition & Ratios", "description": "Proportion of digits to total URL length."},
    {"name": "letter_ratio", "category": "Composition & Ratios", "description": "Proportion of alphabetic characters to URL length."},
    {"name": "special_char_ratio", "category": "Composition & Ratios", "description": "Proportion of symbols to total URL length."},
    # Information Complexity (1)
    {"name": "url_entropy", "category": "Information Complexity", "description": "Shannon character entropy measuring randomness/obfuscation."},
    # Host & Transport Flags (4)
    {"name": "subdomain_count", "category": "Host & Transport Flags", "description": "Number of subdomain levels preceding the registered domain."},
    {"name": "has_ip_address", "category": "Host & Transport Flags", "description": "Binary flag indicating an IPv4/IPv6 literal host."},
    {"name": "https_flag", "category": "Host & Transport Flags", "description": "Binary flag indicating the HTTPS scheme."},
    {"name": "has_hyphen_in_domain", "category": "Host & Transport Flags", "description": "Binary flag for hyphens inside the hostname (brand spoofing)."},
    # Lexical & Token Semantics (5)
    {"name": "suspicious_keyword_count", "category": "Lexical & Token Semantics", "description": "Hits across 15 phishing keywords (login, verify, banking, etc.)."},
    {"name": "query_param_count", "category": "Lexical & Token Semantics", "description": "Parsed key-value query parameters."},
    {"name": "path_segment_count", "category": "Lexical & Token Semantics", "description": "Count of non-empty directory segments in path."},
    {"name": "url_token_count", "category": "Lexical & Token Semantics", "description": "Total alphanumeric tokens extracted via regex."},
    {"name": "suspicious_file_extension", "category": "Lexical & Token Semantics", "description": "Binary flag for risky path suffixes (.exe, .apk, .zip, etc.)."},
]

FEATURE_META_MAP: Dict[str, Dict[str, str]] = {f["name"]: f for f in FEATURE_CATALOG}


def classify_risk(phishing_prob: float) -> str:
    if phishing_prob >= 0.85:
        return "Critical"
    if phishing_prob >= 0.50:
        return "High"
    if phishing_prob >= 0.25:
        return "Moderate"
    return "Low"


class XPhishModelService:
    def __init__(self, deployment_dir: Path = DEPLOYMENT_DIR):
        self.deployment_dir = deployment_dir
        self.model_path = deployment_dir / "XPhish_Final_Model.joblib"
        self.config_path = deployment_dir / "XPhish_Final_Configuration.json"
        self.metadata_path = deployment_dir / "XPhish_Final_Model_Metadata.json"
        self.background_path = deployment_dir / "SHAP_Background_Features.csv"

        self.model = joblib.load(self.model_path)
        with open(self.config_path, "r", encoding="utf-8") as f:
            self.config: Dict[str, Any] = json.load(f)
        with open(self.metadata_path, "r", encoding="utf-8") as f:
            self.metadata: Dict[str, Any] = json.load(f)

        self.features: List[str] = self.config["features"]
        self.threshold: float = float(self.config.get("decision_threshold", 0.5))
        self.background_df: pd.DataFrame = pd.read_csv(self.background_path)[self.features]
        self._kernel_explainer = None
        self._lime_explainer = None

        self.xgb_path = deployment_dir / "XPhish_XGBoost_Model.joblib"
        self.xgb_model = joblib.load(self.xgb_path) if self.xgb_path.exists() else None

        # Precompute exact GaussianNB per-feature log-likelihood ratio expectations over background
        bg_vals = self.background_df.to_numpy(dtype=np.float64)
        self._bg_feature_means = bg_vals.mean(axis=0)
        self._bg_feature_stds = bg_vals.std(axis=0)
        self._bg_llr_mean = self._per_feature_llr(bg_vals).mean(axis=0)
        self._global_importance = np.abs(self._per_feature_llr(bg_vals)).mean(axis=0)

    def _per_feature_llr(self, x: np.ndarray) -> np.ndarray:
        """
        Compute log P(x_i | y=1) - log P(x_i | y=0) for each feature i in GaussianNB.
        Shape of x: (n_samples, n_features).
        """
        theta_0 = self.model.theta_[0]
        theta_1 = self.model.theta_[1]
        var_0 = self.model.var_[0]
        var_1 = self.model.var_[1]

        ll_0 = -0.5 * (np.log(2.0 * np.pi * var_0) + ((x - theta_0) ** 2) / var_0)
        ll_1 = -0.5 * (np.log(2.0 * np.pi * var_1) + ((x - theta_1) ** 2) / var_1)
        return ll_1 - ll_0

    def _get_kernel_explainer(self):
        if self._kernel_explainer is None:
            import shap

            features = self.features
            model = self.model

            def phishing_log_odds(data):
                frame = pd.DataFrame(data, columns=features)
                probs = model.predict_proba(frame)
                probs = np.clip(probs, 1e-15, 1.0 - 1e-15)
                return np.log(probs[:, 1] / probs[:, 0])

            # Use a compact representative summary for snappy interactive responses
            summary = shap.kmeans(self.background_df, 50)
            self._kernel_explainer = shap.KernelExplainer(phishing_log_odds, summary)
        return self._kernel_explainer

    def _get_lime_explainer(self):
        if self._lime_explainer is None:
            from lime.lime_tabular import LimeTabularExplainer

            self._lime_explainer = LimeTabularExplainer(
                training_data=self.background_df.to_numpy(dtype=np.float64),
                feature_names=self.features,
                class_names=["Legitimate", "Phishing"],
                mode="classification",
                discretize_continuous=False,
                random_state=42,
            )
        return self._lime_explainer

    def _compute_cybersecurity_signals(self, feature_values: Dict[str, Any]) -> List[Dict[str, str]]:
        signals: List[Dict[str, str]] = []
        if feature_values.get("has_ip_address", 0) == 1:
            signals.append({"code": "RAW_IP_HOST", "severity": "critical", "detail": "Hostname is a literal IP address instead of a registered domain."})
        if feature_values.get("suspicious_file_extension", 0) == 1:
            signals.append({"code": "RISKY_EXTENSION", "severity": "critical", "detail": "URL path ends with an executable or archive suffix (.exe/.zip/.apk)."})
        if feature_values.get("at_count", 0) > 0:
            signals.append({"code": "AT_AUTHORITY_MASK", "severity": "critical", "detail": "Contains '@' symbol often used to obscure the true destination host."})
        if feature_values.get("https_flag", 0) == 0:
            signals.append({"code": "NO_TLS", "severity": "warning", "detail": "Uses plaintext HTTP instead of encrypted HTTPS transport."})
        if feature_values.get("suspicious_keyword_count", 0) > 0:
            signals.append({
                "code": "PHISHING_KEYWORDS",
                "severity": "warning",
                "detail": f"Detected {int(feature_values['suspicious_keyword_count'])} credential-harvesting keyword(s) in the URL string.",
            })
        if feature_values.get("url_entropy", 0.0) >= 4.5:
            signals.append({
                "code": "HIGH_ENTROPY",
                "severity": "warning",
                "detail": f"Elevated character randomness ({feature_values['url_entropy']:.2f} bits) may indicate obfuscated tokens.",
            })
        if feature_values.get("has_hyphen_in_domain", 0) == 1:
            signals.append({"code": "HYPHEN_DOMAIN", "severity": "info", "detail": "Hostname contains hyphens frequently seen in look-alike brand domains."})
        if not signals:
            signals.append({"code": "CLEAN_LEXICAL", "severity": "ok", "detail": "No high-risk lexical cybersecurity heuristics were triggered."})
        return signals

    def _format_contributions(
        self, contributions: np.ndarray, feature_values: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        items: List[Dict[str, Any]] = []
        for idx, name in enumerate(self.features):
            val = float(contributions[idx])
            meta = FEATURE_META_MAP.get(name, {})
            items.append(
                {
                    "feature": name,
                    "category": meta.get("category", "General"),
                    "feature_value": round(float(feature_values[name]), 5),
                    "shap_value": round(val, 5),
                    "abs_impact": round(abs(val), 5),
                    "impact": "Increases phishing risk" if val > 0 else "Decreases phishing risk",
                }
            )
        items.sort(key=lambda d: d["abs_impact"], reverse=True)
        return items

    def analyze_url(
        self, raw_url: str, method: str = "exact_gnb"
    ) -> Tuple[Dict[str, Any], float]:
        t0 = time.perf_counter()
        cleaned = raw_url.strip()
        parsed_url = recover_url(cleaned)
        if parsed_url is None:
            raise ValueError("Invalid URL. Enter a valid http(s) or domain URL.")

        feature_values = extract_url_features(cleaned, parsed_url)
        input_df = pd.DataFrame(
            [[feature_values[name] for name in self.features]], columns=self.features
        )
        probs = self.model.predict_proba(input_df)[0]
        phishing_prob = float(probs[1])
        legitimate_prob = float(probs[0])
        prediction = 1 if phishing_prob >= self.threshold else 0
        label = "Phishing" if prediction == 1 else "Legitimate"
        hostname = urlsplit(parsed_url).hostname or ""

        used_method = "exact_gnb"
        surrogate_metrics = None
        if method == "xgboost_treeshap" and self.xgb_model is not None:
            import xgboost as xgb

            x_f32 = input_df.astype(np.float32)
            probs = self.xgb_model.predict_proba(x_f32)[0]
            phishing_prob = float(probs[1])
            legitimate_prob = float(probs[0])
            prediction = 1 if phishing_prob >= self.threshold else 0
            label = "Phishing" if prediction == 1 else "Legitimate"
            dmat = xgb.DMatrix(x_f32, feature_names=self.features)
            contributions = np.asarray(
                self.xgb_model.get_booster().predict(dmat, pred_contribs=True)[0, :-1],
                dtype=np.float64,
            )
            used_method = "xgboost_treeshap"
        elif method == "kernel_shap":
            try:
                explainer = self._get_kernel_explainer()
                sv = explainer.shap_values(input_df, nsamples=256, silent=True)
                if isinstance(sv, list):
                    sv = sv[0]
                contributions = np.asarray(sv).reshape(-1)
                used_method = "kernel_shap"
            except Exception:
                x_arr = input_df.to_numpy(dtype=np.float64)
                contributions = (self._per_feature_llr(x_arr)[0] - self._bg_llr_mean)
                used_method = "exact_gnb"
        elif method == "lime":
            try:
                explainer = self._get_lime_explainer()
                x_row = input_df.to_numpy(dtype=np.float64)[0]
                exp = explainer.explain_instance(
                    x_row,
                    lambda arr: self.model.predict_proba(pd.DataFrame(arr, columns=self.features)),
                    num_features=len(self.features),
                    labels=(1,),
                )
                weight_map = dict(exp.local_exp.get(1, []))
                contributions = np.array([weight_map.get(i, 0.0) for i in range(len(self.features))], dtype=np.float64)
                local_pred = float(exp.local_pred[0]) if len(exp.local_pred) else phishing_prob
                surrogate_metrics = {
                    "r2_score": round(float(exp.score), 4),
                    "approximation_error": round(abs(phishing_prob - local_pred), 4),
                    "local_prediction": round(local_pred, 4),
                }
                used_method = "lime"
            except Exception:
                x_arr = input_df.to_numpy(dtype=np.float64)
                contributions = (self._per_feature_llr(x_arr)[0] - self._bg_llr_mean)
                used_method = "exact_gnb"
        else:
            x_arr = input_df.to_numpy(dtype=np.float64)
            contributions = self._per_feature_llr(x_arr)[0] - self._bg_llr_mean

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        shap_list = self._format_contributions(contributions, feature_values)
        cyber_signals = self._compute_cybersecurity_signals(feature_values)

        return (
            {
                "url": cleaned,
                "normalized_url": parsed_url,
                "hostname": hostname,
                "prediction": prediction,
                "label": label,
                "phishing_probability": round(phishing_prob, 6),
                "legitimate_probability": round(legitimate_prob, 6),
                "risk_level": classify_risk(phishing_prob),
                "threshold": self.threshold,
                "explanation_method": used_method,
                "surrogate_metrics": surrogate_metrics,
                "cybersecurity_signals": cyber_signals,
                "inference_ms": elapsed_ms,
                "features": {k: round(float(v), 5) for k, v in feature_values.items()},
                "shap_values": shap_list,
            },
            elapsed_ms,
        )

    def get_global_feature_importance(self) -> List[Dict[str, Any]]:
        rows = []
        for idx, name in enumerate(self.features):
            meta = FEATURE_META_MAP.get(name, {})
            rows.append(
                {
                    "feature": name,
                    "category": meta.get("category", "General"),
                    "description": meta.get("description", ""),
                    "mean_abs_llr": round(float(self._global_importance[idx]), 4),
                    "bg_mean": round(float(self._bg_feature_means[idx]), 4),
                    "bg_std": round(float(self._bg_feature_stds[idx]), 4),
                }
            )
        rows.sort(key=lambda r: r["mean_abs_llr"], reverse=True)
        return rows

    def get_model_info(self) -> Dict[str, Any]:
        return {
            "framework": self.config.get("framework", "XPhish"),
            "model_name": self.config.get("model_name", "Gaussian Naive Bayes"),
            "model_parameters": self.config.get("model_parameters", {}),
            "decision_threshold": self.threshold,
            "feature_count": len(self.features),
            "training_records": self.metadata.get("training_records", 426127),
            "legitimate_records": self.metadata.get("legitimate_records", 182552),
            "phishing_records": self.metadata.get("phishing_records", 243575),
            "unique_domain_groups": self.metadata.get("unique_domain_groups", 245757),
            "training_datasets": self.config.get("training_datasets", []),
            "external_dataset": self.config.get("external_dataset", "PhishBench"),
            "model_size_bytes": self.metadata.get("model_size_bytes", 1840),
            "training_time_seconds": round(float(self.metadata.get("training_time_seconds", 0.57)), 4),
            "sklearn_version": self.config.get("sklearn_version", "1.6.1"),
            "development_performance": self.config.get("development_performance", {}),
            "background_sample_size": int(len(self.background_df)),
            "features": FEATURE_CATALOG,
        }
