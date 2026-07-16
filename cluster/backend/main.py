import os

from fastapi import FastAPI

app = FastAPI(title="Store Backend")

# Title comes from an env var; namespace is injected via the Kubernetes
# Downward API (see the Helm chart's backend Deployment).
APP_TITLE = os.environ.get("APP_TITLE", "Store Frontend")
NAMESPACE = os.environ.get("POD_NAMESPACE", "unknown")


@app.get("/")
def read_root():
    return {"title": APP_TITLE, "namespace": NAMESPACE}


@app.get("/health")
def health():
    return {"status": "ok"}
