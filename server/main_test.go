package main

import (
	"math"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestClosedCandles(t *testing.T) {
	rows := [][]float64{{7200, 0, 0, 0, 30, 1}, {0, 0, 0, 0, 10, 1}, {3600, 0, 0, 0, 20, 1}}
	a, _, ok := closeAt(rows, 7200)
	if !ok || a != 20 {
		t.Fatal(a, ok)
	}
	if _, _, ok := closeAt(rows, 20000); ok {
		t.Fatal("stale candle accepted")
	}
}
func TestVerdicts(t *testing.T) {
	if decide(82, 500, 5, "approx") != "Contradicted" || decide(104, 100, 5, "approx") != "Supported" || decide(99, 100, 5, "at_least") != "Contradicted" || math.Abs(1.0-1) > 0 {
		t.Fatal("bad verdict")
	}
}
func TestValidation(t *testing.T) {
	w := httptest.NewRecorder()
	verify(w, httptest.NewRequest("POST", "/v1/verify", strings.NewReader(`{"pool":"bad"}`)))
	if w.Code != 400 {
		t.Fatal(w.Code)
	}
}

func TestNegativeReturns(t *testing.T) {
	if decide(-25, -20, 5, "approx") != "Supported" || decide(-25.01, -20, 5, "approx") != "Contradicted" || decide(-25, -20, 0, "at_most") != "Supported" {
		t.Fatal("negative comparison")
	}
}
func TestAddressLength(t *testing.T) {
	for _, s := range []string{strings.Repeat("A", 32), strings.Repeat("z", 44), strings.Repeat("0", 43)} {
		if validAddress(s) {
			t.Fatal(s)
		}
	}
}
func TestRateLimit(t *testing.T) {
	h := handler()
	for i := 0; i <= 60; i++ {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "/v1/search", nil))
		if (w.Code == 429) != (i == 60) {
			t.Fatal(i, w.Code)
		}
	}
}
