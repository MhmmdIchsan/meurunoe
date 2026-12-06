package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/routes"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

func main() {
	// Load config & validasi secret sebelum startup
	config.LoadEnv()
	if err := utils.ValidateJWTConfig(); err != nil {
		log.Fatal("❌ Konfigurasi JWT tidak valid: ", err)
	}

	config.ConnectDB()
	config.MigrateDB()

	if os.Getenv("APP_ENV") == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.Default()
	// Jangan percaya semua proxy secara default (mencegah X-Forwarded-For spoofing)
	if err := r.SetTrustedProxies(nil); err != nil {
		log.Printf("⚠️  Gagal mengatur trusted proxies: %v", err)
	}

	routes.RegisterRoutes(r)

	port := os.Getenv("APP_PORT")
	if port == "" {
		port = "8080"
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           r,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	// Graceful shutdown saat SIGINT / SIGTERM
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		log.Printf("🚀 Meurunoe SIM Sekolah berjalan di port %s", port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatal("❌ Gagal menjalankan server:", err)
		}
	}()

	<-ctx.Done()
	log.Println("🛑 Menerima sinyal berhenti, menutup server secara aman...")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("⚠️  Server dipaksa berhenti: %v", err)
	}

	if config.DB != nil {
		if sqlDB, err := config.DB.DB(); err == nil {
			_ = sqlDB.Close()
		}
	}
	log.Println("✅ Server berhenti dengan bersih")
}
