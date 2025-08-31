# Deployment Guide

Complete deployment guide for BaatCheat backend across different environments.

## 🚀 Deployment Options

### 1. Local Development
### 2. Docker Deployment  
### 3. Cloud Deployment (VPS)
### 4. Kubernetes Deployment
### 5. Production Considerations

---

## 🔧 Local Development

### Prerequisites

- **Go 1.19+**
- **Git**
- **Make** (optional)

### Quick Start

```bash
# Clone repository
git clone <your-repository>
cd omegle-clone

# Install dependencies
go mod download

# Run server
go run cmd/main.go

# Server starts on http://localhost:8080
```

### Development Tools

```bash
# Install air for hot reloading
go install github.com/cosmtrek/air@latest

# Run with hot reload
air

# Build binary
go build -o server cmd/main.go

# Run binary
./server
```

### Environment Variables (Development)

```bash
export PORT=8080
export LOG_LEVEL=debug
export CORS_ORIGINS=*
```

---

## 🐳 Docker Deployment

### Single Container

**Dockerfile:**
```dockerfile
FROM golang:1.19-alpine AS builder

WORKDIR /app
COPY . .
RUN go mod download
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o server cmd/main.go

FROM alpine:latest
RUN apk --no-cache add ca-certificates
WORKDIR /root/

COPY --from=builder /app/server .
COPY --from=builder /app/video_chat_client.html .
COPY --from=builder /app/test_client.html .

EXPOSE 8080

CMD ["./server"]
```

**Build and Run:**
```bash
# Build image
docker build -t omegle-clone:latest .

# Run container
docker run -d \
  --name omegle-server \
  -p 8080:8080 \
  --restart unless-stopped \
  omegle-clone:latest

# Check logs
docker logs omegle-server

# Stop container
docker stop omegle-server
```

### Docker Compose

**docker-compose.yml:**
```yaml
version: '3.8'

services:
  omegle-server:
    build: .
    ports:
      - "8080:8080"
    environment:
      - PORT=8080
      - LOG_LEVEL=info
      - CORS_ORIGINS=*
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:8080/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  # Optional: Redis for future scaling
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    restart: unless-stopped
    
  # Optional: Nginx proxy
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - omegle-server
    restart: unless-stopped
```

**Run with Docker Compose:**
```bash
# Start services
docker-compose up -d

# View logs
docker-compose logs -f omegle-server

# Scale services
docker-compose up -d --scale omegle-server=3

# Stop services
docker-compose down
```

---

## ☁️ Cloud Deployment (VPS)

### Digital Ocean / AWS EC2 / Linode

#### 1. Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Logout and login again
exit
```

#### 2. Deploy Application

```bash
# Clone repository
git clone <your-repository>
cd omegle-clone

# Create environment file
cat > .env << EOF
PORT=8080
LOG_LEVEL=info
CORS_ORIGINS=https://yourdomain.com
EOF

# Deploy with Docker Compose
docker-compose up -d

# Check status
docker-compose ps
```

#### 3. SSL Setup with Let's Encrypt

**nginx.conf:**
```nginx
events {
    worker_connections 1024;
}

http {
    upstream backend {
        server omegle-server:8080;
    }

    server {
        listen 80;
        server_name yourdomain.com www.yourdomain.com;
        
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
        }
        
        location / {
            return 301 https://$server_name$request_uri;
        }
    }

    server {
        listen 443 ssl http2;
        server_name yourdomain.com www.yourdomain.com;

        ssl_certificate /etc/nginx/ssl/live/yourdomain.com/fullchain.pem;
        ssl_certificate_key /etc/nginx/ssl/live/yourdomain.com/privkey.pem;
        
        # WebSocket support
        location /ws {
            proxy_pass http://backend;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location / {
            proxy_pass http://backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
    }
}
```

**SSL Certificate Setup:**
```bash
# Install certbot
sudo apt install certbot

# Get SSL certificate
sudo certbot certonly --webroot -w /var/www/certbot -d yourdomain.com -d www.yourdomain.com

# Copy certificates to nginx volume
sudo mkdir -p ./ssl
sudo cp -r /etc/letsencrypt/live ./ssl/
sudo cp -r /etc/letsencrypt/archive ./ssl/

# Restart services
docker-compose restart nginx
```

#### 4. Firewall Configuration

```bash
# UFW setup
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable

# Check status
sudo ufw status
```

---

## ☸️ Kubernetes Deployment

### Basic Kubernetes Manifests

**namespace.yaml:**
```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: omegle-clone
```

**deployment.yaml:**
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: omegle-server
  namespace: omegle-clone
spec:
  replicas: 3
  selector:
    matchLabels:
      app: omegle-server
  template:
    metadata:
      labels:
        app: omegle-server
    spec:
      containers:
      - name: omegle-server
        image: omegle-clone:latest
        ports:
        - containerPort: 8080
        env:
        - name: PORT
          value: "8080"
        - name: LOG_LEVEL
          value: "info"
        livenessProbe:
          httpGet:
            path: /health
            port: 8080
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 8080
          initialDelaySeconds: 5
          periodSeconds: 5
        resources:
          requests:
            memory: "64Mi"
            cpu: "50m"
          limits:
            memory: "256Mi"
            cpu: "200m"
```

**service.yaml:**
```yaml
apiVersion: v1
kind: Service
metadata:
  name: omegle-service
  namespace: omegle-clone
spec:
  selector:
    app: omegle-server
  ports:
  - protocol: TCP
    port: 80
    targetPort: 8080
  type: ClusterIP
```

**ingress.yaml:**
```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: omegle-ingress
  namespace: omegle-clone
  annotations:
    nginx.ingress.kubernetes.io/websocket-services: "omegle-service"
    nginx.ingress.kubernetes.io/proxy-read-timeout: "3600"
    nginx.ingress.kubernetes.io/proxy-send-timeout: "3600"
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
spec:
  tls:
  - hosts:
    - yourdomain.com
    secretName: omegle-tls
  rules:
  - host: yourdomain.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: omegle-service
            port:
              number: 80
```

**Deploy to Kubernetes:**
```bash
# Apply manifests
kubectl apply -f namespace.yaml
kubectl apply -f deployment.yaml
kubectl apply -f service.yaml
kubectl apply -f ingress.yaml

# Check status
kubectl get pods -n omegle-clone
kubectl get services -n omegle-clone
kubectl get ingress -n omegle-clone

# Scale deployment
kubectl scale deployment omegle-server --replicas=5 -n omegle-clone

# Check logs
kubectl logs -f deployment/omegle-server -n omegle-clone
```

---

## 🔧 Production Considerations

### Performance Optimization

#### 1. Go Build Optimization

```bash
# Optimized build
CGO_ENABLED=0 GOOS=linux go build \
  -a -installsuffix cgo \
  -ldflags '-w -s -extldflags "-static"' \
  -o server cmd/main.go

# With build info
go build -ldflags "-X main.version=$(git describe --tags)" cmd/main.go
```

#### 2. Resource Limits

**Docker:**
```bash
docker run -d \
  --name omegle-server \
  --memory="512m" \
  --cpus="1.0" \
  --restart unless-stopped \
  -p 8080:8080 \
  omegle-clone:latest
```

**SystemD Service:**
```ini
[Unit]
Description=Omegle Clone Server
After=network.target

[Service]
Type=simple
User=omegle
WorkingDirectory=/opt/omegle-clone
ExecStart=/opt/omegle-clone/server
Restart=always
RestartSec=5
Environment=PORT=8080
Environment=LOG_LEVEL=info

# Resource limits
LimitNOFILE=65536
LimitNPROC=4096
MemoryLimit=512M
CPUQuota=100%

[Install]
WantedBy=multi-user.target
```

### Security Hardening

#### 1. Application Security

```go
// Add to main.go for production
func main() {
    // Security headers middleware
    securityHandler := func(handler http.HandlerFunc) http.HandlerFunc {
        return func(w http.ResponseWriter, r *http.Request) {
            w.Header().Set("X-Content-Type-Options", "nosniff")
            w.Header().Set("X-Frame-Options", "DENY")
            w.Header().Set("X-XSS-Protection", "1; mode=block")
            w.Header().Set("Strict-Transport-Security", "max-age=31536000")
            handler(w, r)
        }
    }
    
    // Rate limiting
    limiter := rate.NewLimiter(10, 100)
    rateLimitHandler := func(handler http.HandlerFunc) http.HandlerFunc {
        return func(w http.ResponseWriter, r *http.Request) {
            if !limiter.Allow() {
                http.Error(w, "Rate limit exceeded", http.StatusTooManyRequests)
                return
            }
            handler(w, r)
        }
    }
}
```

#### 2. Infrastructure Security

```bash
# Fail2ban for SSH protection
sudo apt install fail2ban

# Configure firewall
sudo ufw deny ssh
sudo ufw limit ssh
sudo ufw allow from <your-ip> to any port 22

# Disable root login
sudo sed -i 's/#PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config
sudo systemctl restart ssh

# Setup automatic security updates
sudo apt install unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

### Monitoring & Logging

#### 1. Application Monitoring

**Prometheus Integration:**
```go
import (
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promhttp"
)

var (
    activeConnections = prometheus.NewGaugeVec(
        prometheus.GaugeOpts{
            Name: "websocket_connections_active",
            Help: "Number of active WebSocket connections",
        },
        []string{"status"},
    )
    messagesTotal = prometheus.NewCounterVec(
        prometheus.CounterOpts{
            Name: "messages_total",
            Help: "Total number of messages processed",
        },
        []string{"type"},
    )
)

// Add to main.go
http.Handle("/metrics", promhttp.Handler())
```

#### 2. Log Management

**Structured Logging:**
```go
import "github.com/sirupsen/logrus"

func init() {
    logrus.SetFormatter(&logrus.JSONFormatter{})
    logrus.SetLevel(logrus.InfoLevel)
}

func (h *Hub) HandleRegister(client *Client) {
    logrus.WithFields(logrus.Fields{
        "client_id": client.ID,
        "username":  client.User.Username,
        "event":     "client_connected",
    }).Info("Client registered")
}
```

**Log Rotation:**
```bash
# /etc/logrotate.d/omegle-clone
/var/log/omegle-clone/*.log {
    daily
    missingok
    rotate 30
    compress
    notifempty
    create 0644 omegle omegle
    postrotate
        systemctl reload omegle-clone
    endscript
}
```

### Backup Strategy

#### 1. Application Backup

```bash
#!/bin/bash
# backup-script.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/omegle-clone"

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup application
tar -czf $BACKUP_DIR/app_$DATE.tar.gz /opt/omegle-clone/

# Backup configuration
cp /etc/systemd/system/omegle-clone.service $BACKUP_DIR/
cp /etc/nginx/sites-available/omegle-clone $BACKUP_DIR/

# Cleanup old backups (keep last 7 days)
find $BACKUP_DIR -name "app_*.tar.gz" -mtime +7 -delete

echo "Backup completed: $BACKUP_DIR/app_$DATE.tar.gz"
```

#### 2. Automated Backup

```bash
# Add to crontab
# 0 2 * * * /opt/scripts/backup-script.sh

# Setup cron job
crontab -e
0 2 * * * /opt/scripts/backup-script.sh >> /var/log/backup.log 2>&1
```

### High Availability

#### 1. Load Balancer Configuration

**HAProxy:**
```
global
    daemon
    log 127.0.0.1:514 local0

defaults
    mode http
    timeout connect 5000ms
    timeout client 50000ms
    timeout server 50000ms

frontend omegle_frontend
    bind *:80
    bind *:443 ssl crt /etc/ssl/certs/yourdomain.com.pem
    redirect scheme https if !{ ssl_fc }
    default_backend omegle_backend

backend omegle_backend
    balance roundrobin
    option httpchk GET /health
    server omegle1 10.0.1.10:8080 check
    server omegle2 10.0.1.11:8080 check
    server omegle3 10.0.1.12:8080 check
```

#### 2. Health Checks

```bash
#!/bin/bash
# health-check.sh

URL="http://localhost:8080/health"
TIMEOUT=5

if curl -f -s --max-time $TIMEOUT $URL > /dev/null; then
    echo "Service is healthy"
    exit 0
else
    echo "Service is unhealthy"
    # Restart service
    systemctl restart omegle-clone
    exit 1
fi
```

### Database Integration (Future)

#### 1. PostgreSQL Setup

```sql
-- Create database and user
CREATE DATABASE omegle_clone;
CREATE USER omegle_user WITH PASSWORD 'secure_password';
GRANT ALL PRIVILEGES ON DATABASE omegle_clone TO omegle_user;

-- Create tables
\c omegle_clone;

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    last_seen TIMESTAMP DEFAULT NOW()
);

CREATE TABLE chat_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user1_id UUID REFERENCES users(id),
    user2_id UUID REFERENCES users(id),
    started_at TIMESTAMP DEFAULT NOW(),
    ended_at TIMESTAMP
);

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES chat_sessions(id),
    sender_id UUID REFERENCES users(id),
    message TEXT NOT NULL,
    sent_at TIMESTAMP DEFAULT NOW()
);
```

#### 2. Redis Integration

```go
import "github.com/go-redis/redis/v8"

type RedisMatchMaker struct {
    client *redis.Client
}

func NewRedisMatchMaker() *RedisMatchMaker {
    rdb := redis.NewClient(&redis.Options{
        Addr:     "localhost:6379",
        Password: "",
        DB:       0,
    })
    
    return &RedisMatchMaker{client: rdb}
}

func (rm *RedisMatchMaker) AddToQueue(user User) {
    rm.client.LPush(ctx, "waiting_queue", user.ID)
}
```

This deployment guide provides comprehensive coverage for deploying BaatCheat in various environments, from development to production-scale deployments.