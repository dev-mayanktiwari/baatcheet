APP_NAME = baatcheet
OUT = tmp

.PHONY: all build run clean dev

all: build

deps:
	go mod tidy

dev: 
	air

build: 
	mkdir -p ${OUT}
	go build -buildvcs=false -o ${OUT}/${APP_NAME} ./cmd

run: build
	./${OUT}/${APP_NAME}

clean:
	rm -rf ./${OUT}
