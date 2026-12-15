package main

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type transportFunc func(*http.Request) (*http.Response, error)

func (f transportFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestHTTPWorkflow(t *testing.T) {
	t.Setenv("CG_API_KEY", "fixture-only")
	t.Setenv("CG_PLAN", "demo")
	mint := "So11111111111111111111111111111111111111112"
	pool := strings.Repeat("A", 43)
	quote := strings.Repeat("B", 43)
	end := time.Now().Unix()/3600*3600 - 3600
	metadata := fmt.Sprintf(`{"attributes":{"address":%q,"name":"TEST / USDC","reserve_in_usd":"124000","base_token_price_usd":"2"},"relationships":{"base_token":{"data":{"id":%q}},"quote_token":{"data":{"id":%q}}}}`, pool, "solana_"+mint, "solana_"+quote)
	var sides []string
	old := httpClient
	defer func() { httpClient = old }()
	cache.Lock()
	cache.m = map[string]cached{}
	cache.Unlock()
	httpClient = &http.Client{Transport: transportFunc(func(r *http.Request) (*http.Response, error) {
		if r.Header.Get("x-cg-demo-api-key") != "fixture-only" {
			t.Error("missing upstream key")
		}
		var data string
		status := 200
		switch {
		case strings.HasSuffix(r.URL.Path, "/search/pools"):
			data = `{"data":[` + metadata + "," + strings.Replace(metadata, pool, strings.Repeat("C", 43), 1) + `]}`
		case strings.HasSuffix(r.URL.Path, "/ohlcv/hour"):
			sides = append(sides, r.URL.Query().Get("token"))
			selected := mint
			if r.URL.Query().Get("token") == "quote" {
				selected = quote
			}
			data = fmt.Sprintf(`{"meta":{"base":{"address":%q}},"data":{"attributes":{"ohlcv_list":[[%d,2,2,2,2,1],[%d,1,1,1,1,1],[%d,99,99,99,99,1]]}}}`, selected, end-3600, end-25*3600, end)
		case strings.HasSuffix(r.URL.Path, "/pools/"+pool):
			data = `{"data":` + metadata + `}`
		default:
			status = 404
			data = `{}`
		}
		return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(data)), Header: make(http.Header)}, nil
	})}
	h := handler()
	call := func(method, path, body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(method, path, strings.NewReader(body)))
		return w
	}
	w := call("GET", "/health", "")
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"configured":true`) {
		t.Fatal(w.Body.String())
	}
	w = call("GET", "/v1/search?q=SOL", "")
	if w.Code != 200 || strings.Count(w.Body.String(), mint) != 2 {
		t.Fatal(w.Body.String())
	}
	w = call("POST", "/v1/verify", fmt.Sprintf(`{"pool":%q,"mint":%q,"kind":"price_change_pct","claimed":100,"end":%d,"hours":24,"operator":"approx"}`, pool, mint, end))
	if w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	var out struct {
		Report    result `json:"report"`
		Hash      string `json:"sha256"`
		Canonical string `json:"canonical"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out.Report.Observed == nil || *out.Report.Observed != 100 || out.Report.Verdict != "Supported" || len(out.Report.Candles) != 2 {
		t.Fatalf("unexpected report %+v", out.Report)
	}
	sum := sha256.Sum256([]byte(out.Canonical))
	if out.Hash != hex.EncodeToString(sum[:]) {
		t.Fatal("hash mismatch")
	}
	pub, priv, err := ed25519.GenerateKey(nil)
	if err != nil {
		t.Fatal(err)
	}
	msg := []byte("GeckoLens report SHA-256: " + out.Hash)
	sig := ed25519.Sign(priv, msg)
	signed := append(append([]byte{}, msg...), sig...)
	w = call("POST", "/v1/signature/verify", fmt.Sprintf(`{"hash":%q,"publicKey":%q,"signed":%q}`, out.Hash, base64.StdEncoding.EncodeToString(pub), base64.StdEncoding.EncodeToString(signed)))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"valid":true`) {
		t.Fatal(w.Body.String())
	}
	signed[len(signed)-1] ^= 1
	w = call("POST", "/v1/signature/verify", fmt.Sprintf(`{"hash":%q,"publicKey":%q,"signed":%q}`, out.Hash, base64.StdEncoding.EncodeToString(pub), base64.StdEncoding.EncodeToString(signed)))
	if !strings.Contains(w.Body.String(), `"valid":false`) {
		t.Fatal("tampered signature accepted")
	}
	w = call("POST", "/v1/verify", fmt.Sprintf(`{"pool":%q,"mint":%q,"kind":"liquidity_usd","claimed":100000,"end":%d,"hours":24,"operator":"at_least"}`, pool, mint, end))
	if !strings.Contains(w.Body.String(), `Insufficient evidence`) {
		t.Fatal(w.Body.String())
	}
	w = call("POST", "/v1/verify", fmt.Sprintf(`{"pool":%q,"mint":%q,"kind":"liquidity_usd","claimed":100000,"end":0,"hours":24,"operator":"at_least"}`, pool, mint))
	if !strings.Contains(w.Body.String(), `Supported`) {
		t.Fatal(w.Body.String())
	}

	for _, amount := range []string{"null", "0"} {
		w = call("POST", "/v1/verify", fmt.Sprintf(`{"pool":%q,"mint":%q,"kind":"price_change_pct","claimed":%s,"end":%d,"hours":48,"operator":"approx"}`, pool, quote, amount, end))
		if amount == "null" && w.Code != 400 {
			t.Fatal("null interpreted as zero")
		}
		if amount == "0" && !strings.Contains(w.Body.String(), "Insufficient evidence") {
			t.Fatal(w.Body.String())
		}
	}
	if strings.Join(sides, ",") != "base,quote" {
		t.Fatal(sides)
	}
}
