FROM golang:1.23-bookworm AS build
WORKDIR /app
COPY go.mod main.go ./
RUN CGO_ENABLED=0 go build -o /geckolens .
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build /geckolens /usr/local/bin/geckolens
USER 65532:65532
EXPOSE 8080
CMD ["geckolens"]
