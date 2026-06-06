"""
NexusAI - Flask Backend
======================
Main application entry point. Handles routing and API communication.
Uses direct HTTP requests to the Gemini REST API (no SDK dependency).
"""
import time

from flask import Flask, request, jsonify, render_template
from dotenv import load_dotenv
import os
import logging
import requests as http_requests

# ── Load environment variables from .env ──────────────────────────────────────
load_dotenv()

# ── Flask app setup ───────────────────────────────────────────────────────────
app = Flask(__name__)
logging.basicConfig(level=logging.INFO)

# ── Configure Gemini AI ───────────────────────────────────────────────────────
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = "gemini-2.5-flash"
GEMINI_API_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"

SYSTEM_INSTRUCTION = (
    "You are Nexus, a brilliant, witty, and helpful AI assistant. "
    "You give concise, insightful responses with a touch of personality. "
    "Format responses using markdown where helpful (bold, code blocks, lists). "
    "Keep responses clear and well-structured."
)

if not GEMINI_API_KEY:
    logging.warning("GEMINI_API_KEY not set — AI responses will use demo mode.")
else:
    logging.info("Gemini API key configured — using direct REST API calls.")


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    """Serve the main chat interface."""
    return render_template("index.html")


@app.route("/api/chat", methods=["POST"])
def chat():
    """
    Handle chat requests.
    Expects JSON: { "message": "...", "history": [...] }
    Returns JSON: { "reply": "..." }
    """
    try:
        data = request.get_json(force=True)
        user_message = (data.get("message") or "").strip()
        history = data.get("history", [])   # list of {role, content} dicts

        if not user_message:
            return jsonify({"error": "Message cannot be empty."}), 400

        # ── Demo mode (no API key) ─────────────────────────────────────────────
        if not GEMINI_API_KEY:
            return jsonify({
                "reply": (
                    "⚡ **Demo Mode** — I'm running without a live API key.\n\n"
                    "Add your `GEMINI_API_KEY` to the `.env` file and restart "
                    "the server to enable real AI responses."
                )
            })

        # ── Build Gemini conversation contents ─────────────────────────────────
        contents = []

        # Add system instruction as the first user turn
        contents.append({
            "role": "user",
            "parts": [{"text": f"[System Instruction]: {SYSTEM_INSTRUCTION}"}]
        })
        contents.append({
            "role": "model",
            "parts": [{"text": "Understood. I am Nexus, your AI assistant. How can I help you?"}]
        })

        # Add conversation history
        for turn in history:
            role = "user" if turn.get("role") == "user" else "model"
            contents.append({
                "role": role,
                "parts": [{"text": turn.get("content", "")}]
            })

        # Add current user message
        contents.append({
            "role": "user",
            "parts": [{"text": user_message}]
        })

        # ── Call Gemini REST API directly ──────────────────────────────────────
        payload = {
            "contents": contents,
            "generationConfig": {
                "temperature": 0.9,
                "topP": 0.95,
                "topK": 40,
                "maxOutputTokens": 2048,
            }
        }

        # Retry up to 3 times for rate-limit errors
        response = None
        result = None
        for attempt in range(3):
            response = http_requests.post(
                GEMINI_API_URL,
                params={"key": GEMINI_API_KEY},
                json=payload,
                timeout=30
            )

            if response.status_code == 429:
                retry_delay = min(5 * (attempt + 1), 15)
                logging.warning("Rate limited (attempt %d/3), retrying in %ds...", attempt + 1, retry_delay)
                time.sleep(retry_delay)
                continue

            if response.status_code != 200:
                error_detail = response.json().get("error", {}).get("message", response.text)
                logging.error("Gemini API error (%s): %s", response.status_code, error_detail)
                return jsonify({"error": f"AI service error: {error_detail}"}), 502

            result = response.json()
            break

        if result is None:
            return jsonify({"error": "AI is busy right now. Please try again in a moment."}), 429
        reply = (
            result.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "I couldn't generate a response. Please try again.")
        )

        return jsonify({"reply": reply})

    except http_requests.exceptions.Timeout:
        logging.error("Gemini API request timed out")
        return jsonify({"error": "The AI took too long to respond. Please try again."}), 504

    except Exception as e:
        logging.error("Chat error: %s", e)
        return jsonify({"error": f"Something went wrong: {str(e)}"}), 500


# ── Run ───────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
