package main

import (
	"bytes"
	"log/slog"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/cymerz/darkcopy/internal/handler"
	"github.com/go-chi/chi/v5"
)

type testSnapshot struct {
	handler.BackupService
	path string
}

func (s testSnapshot) ValidateFilename(string) (string, error) { return s.path, nil }

func TestAdminCredentialHandling(t *testing.T) {
	const secret = "CANARY_SECRET"
	var logs bytes.Buffer
	r := chi.NewRouter()
	r.Use(requestLogger(slog.New(slog.NewJSONHandler(&logs, nil))))
	path := filepath.Join(t.TempDir(), "snapshot.json")
	if err := os.WriteFile(path, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	handler.RegisterAdminRoutes(r, handler.NewAdminHandler(nil, nil, nil, secret).WithBackupService(testSnapshot{path: path}))
	for _, tc := range []struct {
		header, value, query string
		want                 int
	}{
		{"", "", "", 401},
		{"", "", "?token=" + secret, 401},
		{"X-Admin-Token", "old-token", "?token=" + secret, 401},
		{"Authorization", "Bearer " + secret, "", 200},
		{"X-Admin-Token", secret, "", 200},
	} {
		req := httptest.NewRequest("GET", "/admin/backups/download/private-file.json"+tc.query, nil)
		if tc.header != "" {
			req.Header.Set(tc.header, tc.value)
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if tc.want == 200 && w.Body.String() != "{}" {
			t.Error("missing backup contents")
		}
		if w.Code != tc.want || !strings.Contains(w.Header().Get("Cache-Control"), "no-store") {
			t.Errorf("unexpected admin response %d for header %q", w.Code, tc.header)
		}
	}
	if !strings.Contains(logs.String(), "http_request") || strings.Contains(logs.String(), secret) || strings.Contains(logs.String(), "private-file") {
		t.Fatal("missing or unsafe request logs")
	}
}
