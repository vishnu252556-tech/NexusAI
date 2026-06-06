Running the app with Docker (uses Python 3.11)
---------------------------------------------

Build the image:

```bash
docker build -t nexusai_chatbot .
```

Run the container (replace YOUR_KEY):

```bash
docker run --rm -p 5000:5000 -e GEMINI_API_KEY=YOUR_KEY nexusai_chatbot
```

Then open http://localhost:5000

If you prefer a local install, install Python 3.11, create a venv, install `requirements.txt`, and run `python app.py`.
