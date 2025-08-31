package main

import (
	"log"
	"net/http"

	"github.com/dev-mayanktiwari/baatcheet/internal/websocket"
)

func main() {
	// Create the central hub
	hub := websocket.NewHub()

	// Start the hub in a separate goroutine
	go hub.Run()

	// CORS middleware for Next.js frontend
	corsHandler := func(handler http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			
			if r.Method == "OPTIONS" {
				w.WriteHeader(http.StatusOK)
				return
			}
			
			handler(w, r)
		}
	}

	// Set up HTTP routes
	http.HandleFunc("/ws", corsHandler(func(w http.ResponseWriter, r *http.Request) {
		websocket.HandleWebSocket(hub, w, r)
	}))

	// Serve static files (for your React frontend later)
	http.Handle("/static/", http.StripPrefix("/static/",
		http.FileServer(http.Dir("./web/static/"))))

	// Basic health check endpoint
	http.HandleFunc("/health", corsHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status": "running", "message": "Server is running!"}`))
	}))

	// Stats endpoint for frontend
	http.HandleFunc("/api/stats", corsHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		stats := hub.GetStats()
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(stats))
	}))

	// Serve the video chat client
	http.HandleFunc("/video", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./video_chat_client.html")
	})

	// Root endpoint (for testing)
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`
<!DOCTYPE html>
<html>
<head><title>BaatCheat WebSocket Test</title></head>
<body>
    <h1>WebSocket Server is Running!</h1>
    <p>Connect to: ws://localhost:8080/ws</p>
    <script>
        // Simple test connection
        const ws = new WebSocket('ws://localhost:8080/ws');
        ws.onopen = () => console.log('Connected!');
        ws.onmessage = (e) => console.log('Message:', JSON.parse(e.data));
    </script>
</body>
</html>
        `))
	})

	log.Println("🚀 Server starting on http://localhost:8080")
	log.Println("📡 WebSocket endpoint: ws://localhost:8080/ws")
	log.Println("❤️  Health check: http://localhost:8080/health")

	// Start the server
	log.Fatal(http.ListenAndServe(":8080", nil))
}
