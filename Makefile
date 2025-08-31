# Makefile for BaatCheat (Omegle Clone) Backend

.PHONY: help build run test clean fmt lint docker-build docker-run dev install-tools

# Default target
.DEFAULT_GOAL := help

# Variables
BINARY_NAME := baatcheet
BUILD_DIR := tmp
DOCKER_IMAGE := baatcheet
GO_FILES := $(shell find . -name '*.go' -not -path './tmp/*' -not -path './vendor/*')

# Build information
VERSION := $(shell git describe --tags --always --dirty 2>/dev/null || echo "unknown")
COMMIT := $(shell git rev-parse --short HEAD 2>/dev/null || echo "unknown")
BUILD_TIME := $(shell date +%FT%T%z)

# Go build flags
LDFLAGS := -ldflags "-X main.version=$(VERSION) -X main.commit=$(COMMIT) -X main.buildTime=$(BUILD_TIME)"

## help: Show this help message
help:
	@echo 'Usage:'
	@sed -n 's/^##//p' $(MAKEFILE_LIST) | column -t -s ':' | sed -e 's/^/ /'

## build: Build the application binary
build:
	@echo "Building $(BINARY_NAME)..."
	@mkdir -p $(BUILD_DIR)
	@go build -buildvcs=false -o $(BUILD_DIR)/$(BINARY_NAME) cmd/main.go
	@echo "Binary built: $(BUILD_DIR)/$(BINARY_NAME)"

## run: Run the application directly
run:
	@echo "Running application..."
	@go run cmd/main.go

## dev: Run with hot reload using air
dev:
	@echo "Starting development server with hot reload..."
	@air

## test: Run all tests
test:
	@echo "Running tests..."
	@go test -v -race ./...

## test-cover: Run tests with coverage report
test-cover:
	@echo "Running tests with coverage..."
	@go test -v -race -coverprofile=coverage.out ./...
	@go tool cover -html=coverage.out -o coverage.html
	@echo "Coverage report generated: coverage.html"

## fmt: Format Go code
fmt:
	@echo "Formatting code..."
	@gofmt -s -w $(GO_FILES)
	@goimports -w $(GO_FILES)

## lint: Run linter
lint:
	@echo "Running linter..."
	@golangci-lint run

## mod: Download and tidy dependencies
mod:
	@echo "Downloading dependencies..."
	@go mod download
	@go mod tidy
	@go mod verify

## clean: Remove build artifacts
clean:
	@echo "Cleaning up..."
	@rm -rf $(BUILD_DIR)
	@rm -f coverage.out coverage.html
	@go clean

## docker-build: Build Docker image
docker-build:
	@echo "Building Docker image..."
	@docker build -t $(DOCKER_IMAGE):latest .

## docker-run: Run Docker container
docker-run:
	@echo "Running Docker container..."
	@docker run -d --name $(BINARY_NAME) -p 8080:8080 $(DOCKER_IMAGE):latest

## install-tools: Install development tools
install-tools:
	@echo "Installing development tools..."
	@go install golang.org/x/tools/cmd/goimports@latest
	@go install github.com/golangci/golangci-lint/cmd/golangci-lint@latest
	@go install github.com/cosmtrek/air@latest

## check: Run all checks (fmt, lint, test)
check: fmt lint test
	@echo "All checks completed"

## health: Check application health
health:
	@echo "Checking application health..."
	@curl -f http://localhost:8080/health || echo "Health check failed"

## stats: Show application statistics
stats:
	@echo "Fetching application statistics..."
	@curl -s http://localhost:8080/api/stats

# Keep original targets for compatibility
deps: mod
all: build
