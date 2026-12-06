FROM golang:1.23-alpine AS builder
WORKDIR /app

RUN apk add --no-cache git tzdata
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /app/bin/sim-sekolah ./server/main.go

FROM alpine:3.20
WORKDIR /app

RUN apk add --no-cache ca-certificates tzdata && adduser -D -H -u 10001 appuser
COPY --from=builder /app/bin/sim-sekolah /app/sim-sekolah

RUN mkdir -p /app/uploads/foto-profil /app/storage/rapor /app/storage/materi /app/storage/tugas && \
    chown -R appuser:appuser /app

USER appuser
EXPOSE 8080

CMD ["/app/sim-sekolah"]
