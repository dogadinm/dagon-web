# Dagon Web

A lightweight chat client for [Dagon AI](https://github.com/dogadinm/dagon-ai). Select a model, toggle streaming and send messages with Enter. Shift+Enter inserts a newline. Reloading clears the conversation.

For development, start the API on port 8000, run `python -m http.server 5173 --bind 127.0.0.1` here and open http://localhost:5173.

Build with `docker build -t dagon-web .`. In Docker, Nginx serves the client and forwards /api/ to the api service on port 8000 without buffering SSE. Publish port 80 on localhost:8080.
