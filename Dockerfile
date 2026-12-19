# Compass: packs the assistant and LaneSure's data into one container for Google Cloud Run.
FROM python:3.12-slim
# Tesseract reads scanned pages of any file that is not already in the extraction cache.
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY app/requirements.txt app/requirements.txt
RUN pip install --no-cache-dir -r app/requirements.txt
COPY . .
# Free models only (the code refuses any model ID that does not end in ":free"). Keys are set on the host, never here.
ENV LLM_CHAIN="https://openrouter.ai/api/v1|nvidia/nemotron-3-ultra-550b-a55b:free|OPENROUTER_API_KEY,https://api.groq.com/openai/v1|openai/gpt-oss-120b|GROQ_API_KEY,https://generativelanguage.googleapis.com/v1beta/openai/|gemini-2.5-flash|GEMINI_API_KEY,https://openrouter.ai/api/v1|nvidia/nemotron-3.5-super-vl:free|OPENROUTER_API_KEY,https://api.groq.com/openai/v1|openai/gpt-oss-20b|GROQ_API_KEY,https://generativelanguage.googleapis.com/v1beta/openai/|gemini-flash-lite-latest|GEMINI_API_KEY,https://openrouter.ai/api/v1|google/gemma-4-26b-a4b-it:free|OPENROUTER_API_KEY,https://openrouter.ai/api/v1|google/gemma-4-31b-it:free|OPENROUTER_API_KEY" \
    EMBED_MODEL="nvidia/nemotron-3.5-embed-1b:free" \
    VISION_MODELS="nvidia/nemotron-3.5-super-vl:free,google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free" \
    PYTHONUNBUFFERED=1
CMD ["python", "app/app.py"]
