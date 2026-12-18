# XPhish

Explainable AI-Based Cross-Domain Phishing URL Detection.

## Model
- Algorithm: Gaussian Naive Bayes
- Features: 30 URL-based numerical features
- Class 0: Legitimate
- Class 1: Phishing
- Decision threshold: 0.5

## Application
A Streamlit application that extracts URL features and predicts whether a URL is potentially phishing or legitimate.

## Run locally
Install dependencies:
pip install -r requirements.txt

Start the application:
streamlit run app.py

## Files
- app.py
- feature_extractor.py
- requirements.txt
- XPhish_Final_Model.joblib
- XPhish_Final_Configuration.json
- XPhish_Final_Model_Metadata.json

## Disclaimer
Predictions are estimates, not guarantees of website safety.
