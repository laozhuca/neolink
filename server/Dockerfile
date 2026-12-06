FROM python:3.12-slim
WORKDIR /app
COPY oracle.py .
ENV PYTHONUNBUFFERED=1
USER nobody
CMD ["python", "oracle.py"]
