package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRealIPMiddlewareSecurity(t *testing.T) {
	t.Run("untrusted direct peer strips forwarding headers", func(t *testing.T) {
		var gotRemote, gotCF, gotXFF, gotXRI string
		mw := NewRealIPMiddleware("127.0.0.1/32", true)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotRemote = r.RemoteAddr
			gotCF = r.Header.Get("CF-Connecting-IP")
			gotXFF = r.Header.Get("X-Forwarded-For")
			gotXRI = r.Header.Get("X-Real-IP")
			w.WriteHeader(http.StatusOK)
		}))

		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.RemoteAddr = "198.51.100.44:54321"
		req.Header.Set("CF-Connecting-IP", "203.0.113.10")
		req.Header.Set("X-Forwarded-For", "203.0.113.10")
		req.Header.Set("X-Real-IP", "203.0.113.10")

		mw.ServeHTTP(httptest.NewRecorder(), req)
		if gotRemote != "198.51.100.44:54321" {
			t.Fatalf("expected peer IP unchanged, got %q", gotRemote)
		}
		if gotCF != "" || gotXFF != "" || gotXRI != "" {
			t.Fatalf("expected untrusted headers stripped, got cf=%q xff=%q xri=%q", gotCF, gotXFF, gotXRI)
		}
	})

	t.Run("right-to-left XFF walks multiple headers and skips trusted hops", func(t *testing.T) {
		var gotRemote string
		mw := NewRealIPMiddleware("127.0.0.0/8,10.0.0.0/8", false)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotRemote = r.RemoteAddr
			w.WriteHeader(http.StatusOK)
		}))

		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.RemoteAddr = "127.0.0.1:8080"
		req.Header.Add("X-Forwarded-For", "198.51.100.99, 203.0.113.25")
		req.Header.Add("X-Forwarded-For", "10.0.1.5")

		mw.ServeHTTP(httptest.NewRecorder(), req)
		if gotRemote != "203.0.113.25:8080" {
			t.Fatalf("expected rightmost non-trusted XFF IP 203.0.113.25:8080, got %q", gotRemote)
		}
	})

	t.Run("trustCF false ignores CF-Connecting-IP", func(t *testing.T) {
		var gotRemote string
		mw := NewRealIPMiddleware("127.0.0.1/32", false)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotRemote = r.RemoteAddr
			w.WriteHeader(http.StatusOK)
		}))

		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.RemoteAddr = "127.0.0.1:9000"
		req.Header.Set("CF-Connecting-IP", "198.51.100.55")
		req.Header.Set("X-Forwarded-For", "203.0.113.77")

		mw.ServeHTTP(httptest.NewRecorder(), req)
		if gotRemote != "203.0.113.77:9000" {
			t.Fatalf("expected XFF IP 203.0.113.77:9000 when trustCF=false, got %q", gotRemote)
		}
	})

	t.Run("trustCF true honors valid CF-Connecting-IP", func(t *testing.T) {
		var gotRemote string
		mw := NewRealIPMiddleware("127.0.0.1/32", true)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotRemote = r.RemoteAddr
			w.WriteHeader(http.StatusOK)
		}))

		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.RemoteAddr = "127.0.0.1:9000"
		req.Header.Set("CF-Connecting-IP", "198.51.100.55")
		req.Header.Set("X-Forwarded-For", "203.0.113.77")

		mw.ServeHTTP(httptest.NewRecorder(), req)
		if gotRemote != "198.51.100.55:9000" {
			t.Fatalf("expected CF IP 198.51.100.55:9000 when trustCF=true, got %q", gotRemote)
		}
	})

	t.Run("canonicalizes IPv4-mapped IPv6 addresses", func(t *testing.T) {
		var gotRemote string
		mw := NewRealIPMiddleware("127.0.0.1/32", false)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotRemote = r.RemoteAddr
			w.WriteHeader(http.StatusOK)
		}))

		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.RemoteAddr = "127.0.0.1:9000"
		req.Header.Set("X-Forwarded-For", "::ffff:203.0.113.10")

		mw.ServeHTTP(httptest.NewRecorder(), req)
		if gotRemote != "203.0.113.10:9000" {
			t.Fatalf("expected unmapped IPv4 203.0.113.10:9000, got %q", gotRemote)
		}
	})
}
