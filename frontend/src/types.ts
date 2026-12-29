export type PageId =
  | 'home'
  | 'scanner'
  | 'dashboard'
  | 'features'
  | 'about'
  | 'contact';

export type ExplanationMethod = 'exact_gnb' | 'kernel_shap' | 'lime' | 'xgboost_treeshap';

export interface CybersecuritySignal {
  code: string;
  severity: 'critical' | 'warning' | 'info' | 'ok';
  detail: string;
}

export interface SurrogateMetrics {
  r2_score: number;
  approximation_error: number;
  local_prediction: number;
}

export interface ShapContribution {
  feature: string;
  category: string;
  feature_value: number;
  shap_value: number;
  abs_impact: number;
  impact: string;
}

export interface ScanResult {
  id?: number | null;
  url: string;
  normalized_url: string;
  hostname: string;
  prediction: number;
  label: 'Legitimate' | 'Phishing';
  phishing_probability: number;
  legitimate_probability: number;
  risk_level: 'Low' | 'Moderate' | 'High' | 'Critical';
  threshold?: number;
  explanation_method: string;
  surrogate_metrics?: SurrogateMetrics | null;
  cybersecurity_signals?: CybersecuritySignal[];
  inference_ms: number;
  features: Record<string, number>;
  shap_values: ShapContribution[];
  batch_id?: string | null;
  created_at?: string;
}

export interface BatchResponse {
  batch_id: string;
  processed: number;
  failed: number;
  phishing_count: number;
  legitimate_count: number;
  results: ScanResult[];
  errors: { url: string; error: string }[];
}

export interface FeatureMeta {
  name: string;
  category: string;
  description: string;
}

export interface GlobalImportanceItem {
  feature: string;
  category: string;
  description: string;
  mean_abs_llr: number;
  bg_mean: number;
  bg_std: number;
}

export interface ModelInfo {
  framework: string;
  model_name: string;
  model_parameters: Record<string, unknown>;
  decision_threshold: number;
  feature_count: number;
  training_records: number;
  legitimate_records: number;
  phishing_records: number;
  unique_domain_groups: number;
  training_datasets: string[];
  external_dataset: string;
  model_size_bytes: number;
  training_time_seconds: number;
  sklearn_version: string;
  background_sample_size: number;
  features: FeatureMeta[];
}

export interface TelemetrySummary {
  total_scans: number;
  phishing_count: number;
  legitimate_count: number;
  avg_phishing_probability: number;
  avg_inference_ms: number;
  unread_alerts: number;
  contact_messages: number;
  risk_breakdown: { level: string; count: number }[];
  top_domains: { hostname: string; count: number; avg_probability: number }[];
}

export interface BenchmarkData {
  benchmark_name: string;
  total_samples: number;
  legitimate_samples: number;
  phishing_samples: number;
  threshold: number;
  metrics: {
    accuracy: number;
    precision: number;
    recall: number;
    f1_score: number;
    specificity: number;
    balanced_accuracy: number;
    roc_auc: number;
    average_precision: number;
    false_positive_rate: number;
    false_negative_rate: number;
    mcc: number;
  };
  confusion_matrix: { tn: number; fp: number; fn: number; tp: number };
  lime_audit: {
    average_r2: number;
    approximation_error: number;
    prediction_agreement_pct: number;
  };
  xgboost_comparison?: {
    model_name: string;
    training_records_total: number;
    validation_records: number;
    internal_validation_metrics: {
      accuracy: number;
      f1_score: number;
      roc_auc: number;
    };
    external_metrics: {
      n: number;
      accuracy: number;
      precision: number;
      recall: number;
      specificity: number;
      roc_auc: number;
    };
    treeshap_top8: { feature: string; mean_abs_shap: number }[];
  } | null;
  training_corpus: {
    unified_records: number;
    unified_columns: number;
    final_training_records: number;
    legitimate_records: number;
    phishing_records: number;
    unique_domain_groups: number;
    sources: string[];
  };
  development_performance: Record<string, number>;
  team: { name: string; role: string; email: string }[];
  institution: string;
}

export interface LocalDataset {
  filename: string;
  display_name: string;
  role: string;
  description: string;
  size_mb: number;
  rows: number;
  columns_count: number;
  sample_columns: string[];
}

export interface AlertItem {
  id: number;
  severity: string;
  title: string;
  message: string;
  scan_id: number | null;
  is_read: number;
  created_at: string;
}

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  role: string;
  created_at: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}
