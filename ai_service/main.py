import os
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import sklearn
from fastapi import FastAPI

SENTENCE_MODEL_NAME = os.getenv(
    "SENTENCE_MODEL_NAME", "sentence-transformers/all-MiniLM-L6-v2"
)

app = FastAPI(
    title="Interview Simulator AI Service",
    description="Semantic evaluation and skill estimation for the adaptive interview loop.",
    version="0.1.0",
)


@app.get("/")
def root():
    return {"service": "ai_service", "message": "AI service is running"}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "ai_service",
        "sentence_model": SENTENCE_MODEL_NAME,
        "sentence_model_loaded": False,  # loaded in Phase 3
        "libraries": {
            "numpy": np.__version__,
            "pandas": pd.__version__,
            "scikit_learn": sklearn.__version__,
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }