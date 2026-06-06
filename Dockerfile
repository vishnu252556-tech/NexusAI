FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt ./
RUN python -m pip install --upgrade pip \
    && python -m pip install -r requirements.txt

# Copy app sources
COPY . .

ENV FLASK_ENV=production
EXPOSE 5000

CMD ["python", "app.py"]
