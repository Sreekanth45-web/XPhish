"""
XPhish Backend - Dataset & Research Benchmark Service
Provides exact IEEE paper evaluation metrics (PhishBench N=549, LIME audit)
and safely summarizes the raw datasets placed in the workspace `data/` folder.
"""

from pathlib import Path
from typing import Any, Dict, List

_base = Path(__file__).resolve()
DATA_DIR = _base.parent / "data"
if not DATA_DIR.exists() and len(_base.parents) > 2:
    DATA_DIR = _base.parents[2] / "data"

_DATASET_STATS_CACHE: List[Dict[str, Any]] | None = None

DATASET_CATALOG_META = {
    "StealthPhisher.csv": {
        "display_name": "StealthPhisher2025",
        "role": "Multi-Source Training Pool",
        "description": "Adversarial & modern phishing URLs with lexical, host, and entropy descriptors.",
    },
    "phishing_site_urls.csv": {
        "display_name": "Phishing Site URLs",
        "role": "Auxiliary URL Corpus",
        "description": "Large-scale labelled benign and malicious raw URL strings (good / bad).",
    },
    "malicious_phish.csv": {
        "display_name": "Malicious Phish Multi-Class",
        "role": "Auxiliary Threat Corpus",
        "description": "Multi-category malicious URL feed (benign, phishing, defacement, malware).",
    },
    "phishing_features.csv": {
        "display_name": "Extracted URL Features",
        "role": "Feature Engineering Reference",
        "description": "Pre-extracted lexical URL metrics including entropy, dots, HTTPS, and IP flags.",
    },
}


def _count_csv_lines_fast(path: Path) -> int:
    count = 0
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            count += chunk.count(b"\n")
    return max(0, count - 1)


def get_local_datasets_summary() -> List[Dict[str, Any]]:
    global _DATASET_STATS_CACHE
    if _DATASET_STATS_CACHE is not None:
        return _DATASET_STATS_CACHE

    results: List[Dict[str, Any]] = []
    if DATA_DIR.exists():
        for csv_path in sorted(DATA_DIR.rglob("*.csv")):
            try:
                size_mb = round(csv_path.stat().st_size / (1024 * 1024), 2)
                row_count = _count_csv_lines_fast(csv_path)
                with open(csv_path, "r", encoding="utf-8", errors="ignore") as f:
                    header_line = f.readline().strip()
                columns = [c.strip() for c in header_line.split(",") if c.strip()]
                meta = DATASET_CATALOG_META.get(
                    csv_path.name,
                    {
                        "display_name": csv_path.stem,
                        "role": "Dataset",
                        "description": "Uploaded CSV dataset in workspace data folder.",
                    },
                )
                results.append(
                    {
                        "filename": csv_path.name,
                        "display_name": meta["display_name"],
                        "role": meta["role"],
                        "description": meta["description"],
                        "size_mb": size_mb,
                        "rows": row_count,
                        "columns_count": len(columns),
                        "sample_columns": columns[:10],
                    }
                )
            except Exception:
                continue

    _DATASET_STATS_CACHE = results
    return results


import json

REPORT_PATH = Path(__file__).resolve().parent / "artifacts" / "XPhish_Evaluation_Report.json"
XGB_REPORT_PATH = Path(__file__).resolve().parent / "artifacts" / "XPhish_XGBoost_Report.json"


def get_paper_benchmarks() -> Dict[str, Any]:
    team = [
        {"name": "Ms. K. Harika", "role": "Project Guide · Asst. Professor, AIML", "email": "guide.email@mbu.asia"},
        {"name": "Mr. D. L. Sreekanth", "role": "Lead ML & Deployment Engineer", "email": "dornipadusrikanth@gmail.com"},
        {"name": "Mr. J. Dimple Kumar", "role": "Data Engineering & Validation", "email": "dimplejagili.199@gmail.com"},
        {"name": "Mr. C. Nithin Bharadwaj Sharma", "role": "XAI & Evaluation Analyst", "email": "nithinbharadwajsharma@gmail.com"},
        {"name": "Ms. S. Sukeerthi Bhavana", "role": "Research & Documentation", "email": "sukeerthi.bhavana@gmail.com"},
    ]
    institution = "Department of AIML, Mohan Babu University, Tirupati, Andhra Pradesh, India"

    if REPORT_PATH.exists():
        report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
        em = report["external_metrics"]
        cv = report["cv_5fold"]
        tm = report["training_metadata"]
        la = report["lime_audit"]
        return {
            "benchmark_name": "PhishingFeatures-External (Overlap-Removed, Freshly Trained)",
            "total_samples": em["n"],
            "legitimate_samples": em["tn"] + em["fp"],
            "phishing_samples": em["tp"] + em["fn"],
            "threshold": 0.5,
            "metrics": {
                "accuracy": em["accuracy"],
                "precision": em["precision"],
                "recall": em["recall"],
                "f1_score": em["f1_score"],
                "specificity": em["specificity"],
                "balanced_accuracy": em["balanced_accuracy"],
                "roc_auc": round(em["roc_auc"] * 100, 4),
                "average_precision": round(em["average_precision"] * 100, 4),
                "false_positive_rate": em["fpr"],
                "false_negative_rate": em["fnr"],
                "mcc": round(em["mcc"] * 100, 4),
            },
            "confusion_matrix": {
                "tn": em["tn"],
                "fp": em["fp"],
                "fn": em["fn"],
                "tp": em["tp"],
            },
            "lime_audit": {
                "average_r2": la["average_r2"],
                "approximation_error": la["approximation_error"],
                "prediction_agreement_pct": la["prediction_agreement_pct"],
            },
            "kernel_shap_top5": report.get("kernel_shap_top5", []),
            "xgboost_comparison": json.loads(XGB_REPORT_PATH.read_text(encoding="utf-8")) if XGB_REPORT_PATH.exists() else None,
            "training_corpus": {
                "unified_records": tm["training_records"],
                "unified_columns": tm["feature_count"],
                "final_training_records": tm["training_records"],
                "legitimate_records": tm["legitimate_records"],
                "phishing_records": tm["phishing_records"],
                "unique_domain_groups": tm["unique_domain_groups"],
                "sources": tm["training_datasets"],
            },
            "development_performance": {
                "mean_accuracy": round(cv["mean_accuracy"] * 100, 4),
                "mean_f1_score": round(cv["mean_f1_score"] * 100, 4),
                "mean_balanced_accuracy": round(cv["mean_balanced_accuracy"] * 100, 4),
                "mean_roc_auc": round(cv["mean_roc_auc"] * 100, 4),
                "mean_false_positive_rate": round(cv["mean_false_positive_rate"] * 100, 4),
            },
            "team": team,
            "institution": institution,
        }

    return {
        "benchmark_name": "PhishBench-External (Overlap-Removed)",
        "total_samples": 549,
        "legitimate_samples": 274,
        "phishing_samples": 275,
        "threshold": 0.5,
        "metrics": {
            "accuracy": 89.0710,
            "precision": 97.7778,
            "recall": 80.0000,
            "f1_score": 88.0000,
            "specificity": 98.1752,
            "balanced_accuracy": 89.0876,
            "roc_auc": 91.7684,
            "average_precision": 94.1439,
            "false_positive_rate": 1.8248,
            "false_negative_rate": 20.0000,
            "mcc": 79.4780,
        },
        "confusion_matrix": {"tn": 269, "fp": 5, "fn": 55, "tp": 220},
        "lime_audit": {
            "average_r2": 0.2344,
            "approximation_error": 0.3811,
            "prediction_agreement_pct": 75.0,
        },
        "training_corpus": {
            "unified_records": 452282,
            "unified_columns": 35,
            "final_training_records": 426127,
            "legitimate_records": 182552,
            "phishing_records": 243575,
            "unique_domain_groups": 245757,
            "sources": ["LegitPhish", "StealthPhisher2025", "CompPhish"],
        },
        "development_performance": {
            "mean_accuracy": 89.4242,
            "mean_f1_score": 84.7416,
            "mean_balanced_accuracy": 89.2786,
            "mean_roc_auc": 93.4631,
            "mean_false_positive_rate": 9.2729,
            "mean_selection_score": 87.0101,
            "worst_dataset_score": 72.6210,
        },
        "team": team,
        "institution": institution,
    }
