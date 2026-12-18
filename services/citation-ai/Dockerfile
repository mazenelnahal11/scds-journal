FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/app/model-cache \
    HF_HUB_CACHE=/app/model-cache \
    CITATION_MODEL_CACHE=/app/model-cache \
    CITATION_AI_STATE_DIR=/tmp/citation-state \
    CITATION_AI_BACKEND=open \
    CITATION_AI_DEVICE=cpu \
    CITATION_AI_HOST=0.0.0.0 \
    CITATION_AI_PORT=7860 \
    CITATION_AI_MANIFEST_PATH=/app/open_manifest.json

WORKDIR /app

# Install CPU-only PyTorch and inference dependencies
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu && \
    pip install --no-cache-dir transformers sentencepiece protobuf pypdf

# Pre-download the MIT-licensed DeBERTa-v3 NLI/FEVER backbone into the image for fast startup
RUN python -c "from transformers import AutoTokenizer, AutoModelForSequenceClassification; \
    m='MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli'; \
    AutoTokenizer.from_pretrained(m, cache_dir='/app/model-cache'); \
    AutoModelForSequenceClassification.from_pretrained(m, cache_dir='/app/model-cache')"

COPY open_backend.py open_manifest.json job_server.py pdf_tools.py service.py ./

RUN mkdir -p /tmp/citation-state && chmod -R 777 /tmp/citation-state /app/model-cache

EXPOSE 7860

CMD ["python", "-X", "utf8", "-u", "service.py"]
