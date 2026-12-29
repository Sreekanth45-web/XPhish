"""
XPhish Backend - FastAPI Application
RESTful API for real-time phishing URL detection, explainable AI (Exact GNB LLR & Kernel SHAP),
batch CSV/URL scanning, scan history, alerts, dataset analytics, contact support, and auth.
"""

import csv
import io
import uuid
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

import auth_service
import database as db
import dataset_service
from model_service import XPhishModelService

model_service: Optional[XPhishModelService] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global model_service
    db.init_db()
    model_service = XPhishModelService()
    yield


app = FastAPI(
    title="XPhish API",
    description="Explainable AI Framework for Cross-Domain Phishing URL Detection",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_model_service() -> XPhishModelService:
    if model_service is None:
        raise HTTPException(status_code=503, detail="Model service not initialized yet.")
    return model_service


def get_optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[Dict[str, Any]]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    payload = auth_service.decode_access_token(token)
    if not payload:
        return None
    return db.get_user_by_id(int(payload["sub"]))


def require_user(user: Optional[Dict[str, Any]] = Depends(get_optional_user)) -> Dict[str, Any]:
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    return user


# --- Request Schemas ---

class AnalyzeRequest(BaseModel):
    url: str = Field(..., min_length=1, max_length=4096)
    method: Literal["exact_gnb", "kernel_shap", "lime", "xgboost_treeshap"] = "exact_gnb"
    save: bool = True


class BatchAnalyzeRequest(BaseModel):
    urls: List[str] = Field(..., min_length=1, max_length=100)
    method: Literal["exact_gnb", "kernel_shap", "lime", "xgboost_treeshap"] = "exact_gnb"


class ContactRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    subject: str = Field(..., min_length=3, max_length=200)
    category: str = Field(default="General Inquiry", max_length=80)
    message: str = Field(..., min_length=10, max_length=4000)


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)


# --- Health & Model Metadata ---

@app.get("/api/health")
def health_check(svc: XPhishModelService = Depends(get_model_service)):
    return {
        "status": "ok",
        "model": svc.config.get("model_name"),
        "features": len(svc.features),
        "threshold": svc.threshold,
    }


@app.get("/api/model/info")
def get_model_info(svc: XPhishModelService = Depends(get_model_service)):
    return svc.get_model_info()


@app.get("/api/model/global-importance")
def get_global_importance(svc: XPhishModelService = Depends(get_model_service)):
    return {"features": svc.get_global_feature_importance()}


# --- Core Prediction & Explainability Endpoints ---

@app.post("/api/analyze")
def analyze_url(
    req: AnalyzeRequest,
    svc: XPhishModelService = Depends(get_model_service),
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    try:
        result, elapsed_ms = svc.analyze_url(req.url, method=req.method)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {exc}") from exc

    scan_id = None
    if req.save:
        scan_id = db.save_scan(
            url=result["url"],
            normalized_url=result["normalized_url"],
            hostname=result["hostname"],
            prediction=result["prediction"],
            label=result["label"],
            phishing_probability=result["phishing_probability"],
            legitimate_probability=result["legitimate_probability"],
            risk_level=result["risk_level"],
            explanation_method=result["explanation_method"],
            inference_ms=elapsed_ms,
            features=result["features"],
            shap_values=result["shap_values"],
            user_id=user["id"] if user else None,
        )
    result["id"] = scan_id
    return result


@app.post("/api/analyze/batch")
def analyze_batch(
    req: BatchAnalyzeRequest,
    svc: XPhishModelService = Depends(get_model_service),
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    batch_id = f"batch-{uuid.uuid4().hex[:10]}"
    results: List[Dict[str, Any]] = []
    errors: List[Dict[str, str]] = []

    for raw in req.urls:
        url = raw.strip()
        if not url:
            continue
        try:
            # Use fast exact_gnb inside batch scans unless single-URL
            item, elapsed_ms = svc.analyze_url(url, method="exact_gnb")
            scan_id = db.save_scan(
                url=item["url"],
                normalized_url=item["normalized_url"],
                hostname=item["hostname"],
                prediction=item["prediction"],
                label=item["label"],
                phishing_probability=item["phishing_probability"],
                legitimate_probability=item["legitimate_probability"],
                risk_level=item["risk_level"],
                explanation_method=item["explanation_method"],
                inference_ms=elapsed_ms,
                features=item["features"],
                shap_values=item["shap_values"],
                user_id=user["id"] if user else None,
                batch_id=batch_id,
            )
            item["id"] = scan_id
            results.append(item)
        except Exception as exc:
            errors.append({"url": url, "error": str(exc)})

    phishing_count = sum(1 for r in results if r["prediction"] == 1)
    return {
        "batch_id": batch_id,
        "processed": len(results),
        "failed": len(errors),
        "phishing_count": phishing_count,
        "legitimate_count": len(results) - phishing_count,
        "results": results,
        "errors": errors,
    }


# --- Scan History & Export ---

@app.get("/api/scans")
def list_scans(
    limit: int = Query(default=50, ge=1, le=500),
    search: Optional[str] = Query(default=None),
    label: Optional[str] = Query(default=None),
):
    return {"scans": db.list_scans(limit=limit, search=search, label=label)}


@app.get("/api/scans/export")
def export_scans_csv(
    search: Optional[str] = Query(default=None),
    label: Optional[str] = Query(default=None),
):
    scans = db.list_scans(limit=500, search=search, label=label)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "id",
        "timestamp_utc",
        "url",
        "hostname",
        "label",
        "risk_level",
        "phishing_probability",
        "legitimate_probability",
        "explanation_method",
        "inference_ms",
    ])
    for s in scans:
        writer.writerow([
            s["id"],
            s["created_at"],
            s["url"],
            s["hostname"],
            s["label"],
            s["risk_level"],
            s["phishing_probability"],
            s["legitimate_probability"],
            s["explanation_method"],
            s["inference_ms"],
        ])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=xphish_scan_report.csv"},
    )


@app.get("/api/scans/{scan_id}")
def get_scan_detail(scan_id: int):
    scan = db.get_scan(scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan record not found.")
    return scan


@app.delete("/api/scans/{scan_id}")
def delete_scan_record(scan_id: int):
    if not db.delete_scan(scan_id):
        raise HTTPException(status_code=404, detail="Scan record not found.")
    return {"deleted": True, "id": scan_id}


# --- Dashboard, Benchmarks & Datasets ---

@app.get("/api/dashboard/telemetry")
def get_telemetry():
    return db.get_telemetry_summary()


@app.get("/api/dashboard/benchmarks")
def get_benchmarks():
    return dataset_service.get_paper_benchmarks()


@app.get("/api/datasets")
def get_datasets():
    return {"datasets": dataset_service.get_local_datasets_summary()}


# --- Alerts / Notifications ---

@app.get("/api/alerts")
def get_alerts(limit: int = Query(default=20, ge=1, le=100)):
    alerts = db.list_alerts(limit=limit)
    unread = sum(1 for a in alerts if not a["is_read"])
    return {"alerts": alerts, "unread_count": unread}


@app.post("/api/alerts/read")
def mark_alerts_as_read():
    db.mark_alerts_read()
    return {"ok": True}


# --- Contact / Support ---

@app.post("/api/contact")
def submit_contact(req: ContactRequest):
    if "@" not in req.email or "." not in req.email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    saved = db.save_contact_message(
        name=req.name.strip(),
        email=req.email.strip(),
        subject=req.subject.strip(),
        category=req.category.strip(),
        message=req.message.strip(),
    )
    return {"submitted": True, "ticket": saved}


# --- Auth (Register / Login / Me) ---

@app.post("/api/auth/register")
def register(req: RegisterRequest):
    if "@" not in req.email or "." not in req.email:
        raise HTTPException(status_code=400, detail="Please provide a valid email address.")
    existing = db.get_user_by_email(req.email)
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    pw_hash = auth_service.hash_password(req.password)
    user = db.create_user(
        full_name=req.full_name.strip(),
        email=req.email.strip(),
        password_hash=pw_hash,
    )
    token = auth_service.create_access_token({"sub": str(user["id"]), "email": user["email"]})
    return {"token": token, "user": user}


@app.post("/api/auth/login")
def login(req: LoginRequest):
    user = db.get_user_by_email(req.email)
    if not user or not auth_service.verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    public_user = {
        "id": user["id"],
        "full_name": user["full_name"],
        "email": user["email"],
        "role": user["role"],
        "created_at": user["created_at"],
    }
    token = auth_service.create_access_token({"sub": str(user["id"]), "email": user["email"]})
    return {"token": token, "user": public_user}


@app.get("/api/auth/me")
def get_me(user: Dict[str, Any] = Depends(require_user)):
    return {"user": user}
