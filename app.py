
import json
from pathlib import Path

import joblib
import pandas as pd
import streamlit as st

from feature_extractor import extract_url_features, recover_url

BASE_DIR = Path(__file__).resolve().parent

st.set_page_config(
    page_title="XPhish | Phishing Detection",
    page_icon="🛡️",
    layout="wide"
)

st.markdown("""
<style>
.main {
    background-color: #f5f7fb;
}
.block-container {
    padding-top: 2rem;
    max-width: 1100px;
}
.hero {
    padding: 25px;
    border-radius: 14px;
    background: linear-gradient(120deg, #102a43, #176b87);
    color: white;
    margin-bottom: 25px;
}
.hero h1 {
    color: white;
    margin-bottom: 5px;
}
.result {
    padding: 20px;
    border-radius: 12px;
    background: white;
    border: 1px solid #dce3ed;
}
</style>
""", unsafe_allow_html=True)


@st.cache_resource
def load_model():
    model = joblib.load(BASE_DIR / "XPhish_Final_Model.joblib")
    with open(BASE_DIR / "XPhish_Final_Configuration.json") as f:
        config = json.load(f)
    return model, config


model, config = load_model()

st.markdown("""
<div class="hero">
    <h1>🛡️ XPhish</h1>
    <p>Explainable AI-Based Cross-Domain Phishing URL Detection</p>
    <p>Machine learning powered URL security analysis</p>
</div>
""", unsafe_allow_html=True)

st.subheader("URL Analysis")
st.write("Enter a website URL to analyze its phishing characteristics.")

url = st.text_input(
    "Website URL",
    placeholder="https://example.com"
)

if st.button("🔍 Analyze URL", type="primary", use_container_width=True):

    if not url.strip():
        st.warning("Please enter a URL.")

    else:
        parsed_url = recover_url(url)

        if parsed_url is None:
            st.error("Invalid URL. Please enter a valid URL.")

        else:
            try:
                feature_values = extract_url_features(url, parsed_url)

                input_data = pd.DataFrame(
                    [[feature_values[name] for name in config["features"]]],
                    columns=config["features"]
                )

                prediction = int(model.predict(input_data)[0])
                probabilities = model.predict_proba(input_data)[0]

                phishing_probability = float(probabilities[1])
                legitimate_probability = float(probabilities[0])

                st.divider()
                st.subheader("Analysis Result")

                if prediction == 1:
                    st.error("⚠️ PHISHING URL DETECTED")
                else:
                    st.success("✅ LEGITIMATE URL PREDICTED")

                col1, col2 = st.columns(2)

                with col1:
                    st.metric(
                        "Phishing probability",
                        f"{phishing_probability * 100:.2f}%"
                    )

                with col2:
                    st.metric(
                        "Legitimate probability",
                        f"{legitimate_probability * 100:.2f}%"
                    )

                st.write("Phishing probability")
                st.progress(phishing_probability)

                with st.expander("View all 30 extracted URL features"):
                    feature_df = pd.DataFrame(
                        list(feature_values.items()),
                        columns=["Feature", "Value"]
                    )
                    st.dataframe(
                        feature_df,
                        use_container_width=True,
                        hide_index=True
                    )

            except Exception as e:
                st.error(f"Analysis failed: {type(e).__name__}")

st.divider()

left, right = st.columns(2)

with left:
    st.subheader("About XPhish")
    st.write(
        "XPhish is a research-oriented machine learning framework "
        "for phishing URL detection using 30 URL-based numerical features."
    )

with right:
    st.subheader("Technology")
    st.write(
        "Python · Scikit-learn · Gaussian Naive Bayes · "
        "Streamlit · Explainable AI research"
    )

st.warning(
    "Model predictions are estimates, not guarantees of website safety. "
    "Do not enter sensitive information on suspicious websites."
)

st.caption("XPhish | Academic Research Demonstration")
