// Command server runs the expression evaluation REST API. When STATIC_DIR is
// set, it also serves the built frontend from that directory, so one process
// runs the whole app (this is how the Docker image runs it).
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"sezzle-calculator/backend/internal/api"
	"sezzle-calculator/backend/internal/expression"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           newHandler(os.Getenv("STATIC_DIR")),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	go func() {
		slog.Info("listening", "addr", srv.Addr, "static_dir", os.Getenv("STATIC_DIR"))
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("server failed", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	slog.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("shutdown failed", "err", err)
	}
}

// newHandler returns the API alone, or, when staticDir is set, the API at
// /evaluate and the files in staticDir everywhere else.
func newHandler(staticDir string) http.Handler {
	apiHandler := api.NewHandler(api.EvaluatorFunc(expression.Evaluate))
	if staticDir == "" {
		return apiHandler
	}
	mux := http.NewServeMux()
	mux.Handle("/evaluate", apiHandler)
	mux.Handle("/", http.FileServer(http.Dir(staticDir)))
	return mux
}
