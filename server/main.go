package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"math/big"
	"net"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

var address = regexp.MustCompile(`^[1-9A-HJ-NP-Za-km-z]{32,44}$`)
var httpClient = &http.Client{Timeout: 18 * time.Second}
var cache = struct {
	sync.Mutex
	m map[string]cached
}{m: map[string]cached{}}

type cached struct {
	body []byte
	at   time.Time
}
type pool struct {
	Address   string `json:"address"`
	Name      string `json:"name"`
	Base      string `json:"base"`
	Quote     string `json:"quote"`
	Liquidity string `json:"liquidity"`
	Price     string `json:"price"`
}
type cgPool struct {
	Attributes struct {
		Address string `json:"address"`
		Name    string `json:"name"`
		Reserve string `json:"reserve_in_usd"`
		Price   string `json:"base_token_price_usd"`
	} `json:"attributes"`
	Relationships struct {
		Base struct {
			Data struct {
				ID string `json:"id"`
			} `json:"data"`
		} `json:"base_token"`
		Quote struct {
			Data struct {
				ID string `json:"id"`
			} `json:"data"`
		} `json:"quote_token"`
	} `json:"relationships"`
}

func validAddress(s string) bool {
	if !address.MatchString(s) {
		return false
	}
	const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
	var value big.Int
	for _, ch := range s {
		value.Mul(&value, big.NewInt(58))
		value.Add(&value, big.NewInt(int64(strings.IndexRune(alphabet, ch))))
	}
	return len(s)-len(strings.TrimLeft(s, "1"))+len(value.Bytes()) == 32
}

func normalize(p cgPool) pool {
	return pool{p.Attributes.Address, p.Attributes.Name, strings.TrimPrefix(p.Relationships.Base.Data.ID, "solana_"), strings.TrimPrefix(p.Relationships.Quote.Data.ID, "solana_"), p.Attributes.Reserve, p.Attributes.Price}
}
func cg(ctx context.Context, path string, q url.Values, out any) error {
	key := os.Getenv("CG_API_KEY")
	base := "https://api.coingecko.com/api/v3"
	header := "x-cg-demo-api-key"
	if os.Getenv("CG_PLAN") == "pro" {
		base = "https://pro-api.coingecko.com/api/v3"
		header = "x-cg-pro-api-key"
	}
	if key == "" {
		return errors.New("Configure CG_API_KEY in server/.env")
	}
	endpoint := base + path + "?" + q.Encode()
	cache.Lock()
	hit, ok := cache.m[endpoint]
	cache.Unlock()
	if ok && time.Since(hit.at) < 45*time.Second {
		return json.Unmarshal(hit.body, out)
	}
	req, e := http.NewRequestWithContext(ctx, "GET", endpoint, nil)
	if e != nil {
		return e
	}
	req.Header.Set(header, key)
	req.Header.Set("Accept", "application/json")
	resp, e := httpClient.Do(req)
	if e != nil {
		return e
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("CoinGecko HTTP %d (check API plan, key or rate limit)", resp.StatusCode)
	}
	body, e := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if e != nil {
		return e
	}
	if e = json.Unmarshal(body, out); e != nil {
		return e
	}
	cache.Lock()
	if len(cache.m) > 512 {
		cache.m = map[string]cached{}
	}
	cache.m[endpoint] = cached{body, time.Now()}
	cache.Unlock()
	return nil
}
func send(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}
func fail(w http.ResponseWriter, status int, e any) {
	send(w, status, map[string]any{"error": fmt.Sprint(e)})
}
func search(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if len(q) < 2 || len(q) > 100 {
		fail(w, 400, "query must be 2–100 characters")
		return
	}
	var data struct {
		Data []cgPool `json:"data"`
	}
	e := cg(r.Context(), "/onchain/search/pools", url.Values{"query": {q}, "network": {"solana"}}, &data)
	if e != nil {
		fail(w, 502, e)
		return
	}
	result := []pool{}
	for _, p := range data.Data {
		n := normalize(p)
		if validAddress(n.Address) && validAddress(n.Base) && validAddress(n.Quote) {
			result = append(result, n)
		}
	}
	send(w, 200, result)
}

type claim struct {
	Pool     string  `json:"pool"`
	Mint     string  `json:"mint"`
	Kind     string  `json:"kind"`
	Claimed  float64 `json:"claimed"`
	End      int64   `json:"end"`
	Hours    int     `json:"hours"`
	Operator string  `json:"operator"`
}
type result struct {
	Claim       claim       `json:"claim"`
	Observed    *float64    `json:"observed"`
	Verdict     string      `json:"verdict"`
	Note        string      `json:"note"`
	Source      string      `json:"source"`
	AsOf        int64       `json:"asOf"`
	StartCandle int64       `json:"startCandle,omitempty"`
	EndCandle   int64       `json:"endCandle,omitempty"`
	Candles     [][]float64 `json:"candles,omitempty"`
}

type candleResponse struct {
	Data struct {
		Attributes struct {
			List [][]float64 `json:"ohlcv_list"`
		} `json:"attributes"`
	} `json:"data"`
	Meta struct {
		Base struct {
			Address string `json:"address"`
		} `json:"base"`
	} `json:"meta"`
}

func closeAt(c [][]float64, t int64) (float64, int64, bool) {
	var ts int64
	var price float64
	for _, v := range c {
		if len(v) < 6 || v[0] <= 0 || v[4] <= 0 || math.IsNaN(v[4]) || math.IsInf(v[4], 0) {
			continue
		}
		end := int64(v[0]) + 3600
		if end <= t && end > ts {
			ts = end
			price = v[4]
		}
	}
	return price, ts, ts > 0 && t-ts <= 3600
}
func decide(got, want, tol float64, op string) string {
	if op == "at_least" {
		if got >= want {
			return "Supported"
		}
		return "Contradicted"
	}
	if op == "at_most" {
		if got <= want {
			return "Supported"
		}
		return "Contradicted"
	}
	if math.Abs(got-want) <= tol {
		return "Supported"
	}
	return "Contradicted"
}
func verify(w http.ResponseWriter, r *http.Request) {
	var input struct {
		claim
		Amount *float64 `json:"claimed"`
	}
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	d.DisallowUnknownFields()
	if d.Decode(&input) != nil || d.Decode(new(any)) != io.EOF || input.Amount == nil {
		fail(w, 400, "a numeric claim is required")
		return
	}
	c := input.claim
	c.Claimed = *input.Amount
	if !validAddress(c.Pool) || !validAddress(c.Mint) || (c.Kind != "price_change_pct" && c.Kind != "liquidity_usd") || (c.Kind == "liquidity_usd" && c.Claimed < 0) || (c.Operator != "approx" && c.Operator != "at_least" && c.Operator != "at_most") {
		fail(w, 400, "invalid claim or pool/mint")
		return
	}
	now := time.Now().Unix()
	if c.End == 0 {
		c.End = now
	}
	if c.End > now || c.End < now-180*86400 || c.Hours < 1 || c.Hours > 168 {
		fail(w, 400, "use an end time within 180 days and a window of 1–168 hours")
		return
	}
	path := "/onchain/networks/solana/pools/" + c.Pool
	var p struct {
		Data cgPool `json:"data"`
	}
	if e := cg(r.Context(), path, url.Values{}, &p); e != nil {
		fail(w, 502, e)
		return
	}
	n := normalize(p.Data)
	if n.Address != c.Pool {
		fail(w, 502, "Provider returned unexpected pool identity")
		return
	}
	if c.Mint != n.Base && c.Mint != n.Quote {
		fail(w, 400, "mint is not a member of selected pool")
		return
	}
	out := result{Claim: c, Verdict: "Insufficient evidence", AsOf: now, Source: "https://www.geckoterminal.com/solana/pools/" + c.Pool}
	switch c.Kind {
	case "liquidity_usd":
		if now-c.End > 300 {
			out.Note = "Current pool liquidity cannot verify a historical liquidity claim."
			break
		}
		v, e := strconv.ParseFloat(n.Liquidity, 64)
		if e != nil || v < 0 || math.IsNaN(v) || math.IsInf(v, 0) {
			out.Note = "Liquidity unavailable."
			break
		}
		out.Observed = &v
		out.Verdict = decide(v, c.Claimed, math.Abs(c.Claimed)*.05, c.Operator)
		out.Note = "USD reserves of this pool only; not total token liquidity. Approximate claims use 5% relative tolerance."
	case "price_change_pct":
		side := "base"
		if c.Mint == n.Quote {
			side = "quote"
		}
		var v candleResponse
		q := url.Values{"aggregate": {"1"}, "limit": {"200"}, "before_timestamp": {fmt.Sprint(c.End)}, "currency": {"usd"}, "token": {side}}
		if e := cg(r.Context(), path+"/ohlcv/hour", q, &v); e != nil {
			fail(w, 502, e)
			return
		}
		// CoinGecko puts the requested token first even for token=quote.
		if v.Meta.Base.Address != c.Mint {
			fail(w, 502, "Candle token identity could not be confirmed")
			return
		}
		rows := v.Data.Attributes.List
		valid := rows[:0]
		for _, row := range rows {
			if len(row) >= 6 && row[0] > 0 && row[4] > 0 && int64(row[0])+3600 <= c.End {
				valid = append(valid, row)
			}
		}
		rows = valid
		sort.Slice(rows, func(i, j int) bool { return rows[i][0] < rows[j][0] })
		a, at, ok := closeAt(rows, c.End-int64(c.Hours)*3600)
		b, bt, ok2 := closeAt(rows, c.End)
		out.Candles = rows
		if !ok || !ok2 || bt <= at {
			out.Note = "No sufficiently recent closed hourly candles at both boundaries."
			break
		}
		got := (b/a - 1) * 100
		if math.IsInf(got, 0) || math.IsNaN(got) {
			out.Note = "Non-finite return; unavailable."
			break
		}
		out.Observed = &got
		out.StartCandle = at
		out.EndCandle = bt
		out.Verdict = decide(got, c.Claimed, 5, c.Operator)
		out.Note = "Selected pool USD hourly close-to-close return; approximate claims allow ±5 percentage points. Not a market-wide price."
	default:
		fail(w, 400, "unsupported claim type")
		return
	}
	raw, _ := json.Marshal(out)
	sum := sha256.Sum256(raw)
	send(w, 200, struct {
		Report    result `json:"report"`
		Hash      string `json:"sha256"`
		Canonical string `json:"canonical"`
	}{out, hex.EncodeToString(sum[:]), string(raw)})
}

// Load simple KEY=value files for direct Go execution; deployment env wins.
func loadEnv() {
	f, e := os.Open(".env")
	if e != nil {
		return
	}
	defer f.Close()
	scan := bufio.NewScanner(f)
	for scan.Scan() {
		line := strings.TrimSpace(scan.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		k = strings.TrimSpace(k)
		if !ok || k == "" {
			continue
		}
		if _, exists := os.LookupEnv(k); exists {
			continue
		}
		v = strings.TrimSpace(v)
		if unquoted, e := strconv.Unquote(v); e == nil {
			v = unquoted
		}
		_ = os.Setenv(k, v)
	}
}

// Check the precise signed payload returned by a wallet against the report hash.
func checkSignature(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Hash      string `json:"hash"`
		PublicKey string `json:"publicKey"`
		Signed    string `json:"signed"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&input) != nil {
		fail(w, 400, "invalid signature request")
		return
	}
	h, e := hex.DecodeString(input.Hash)
	pk, e2 := base64.StdEncoding.DecodeString(input.PublicKey)
	signed, e3 := base64.StdEncoding.DecodeString(input.Signed)
	if e != nil || e2 != nil || e3 != nil || len(h) != 32 || len(pk) != ed25519.PublicKeySize {
		fail(w, 400, "invalid hash or public key")
		return
	}
	msg := []byte("GeckoLens report SHA-256: " + input.Hash)
	sig := signed
	if len(signed) == len(msg)+ed25519.SignatureSize && bytes.Equal(signed[:len(msg)], msg) {
		sig = signed[len(msg):]
	}
	send(w, 200, map[string]bool{"valid": len(sig) == ed25519.SignatureSize && ed25519.Verify(ed25519.PublicKey(pk), msg, sig)})
}
func handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		send(w, 200, map[string]any{"ok": true, "configured": os.Getenv("CG_API_KEY") != ""})
	})
	mux.HandleFunc("GET /v1/search", search)
	mux.HandleFunc("POST /v1/verify", verify)
	mux.HandleFunc("POST /v1/signature/verify", checkSignature)
	// Limit by transport peer. Do not trust client-supplied forwarding headers.
	var mu sync.Mutex
	counts := map[string]int{}
	reset := time.Now().Add(time.Minute)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/health" {
			host, _, _ := net.SplitHostPort(r.RemoteAddr)
			mu.Lock()
			if time.Now().After(reset) {
				counts = map[string]int{}
				reset = time.Now().Add(time.Minute)
			}
			counts[host]++
			limited := counts[host] > 60
			mu.Unlock()
			if limited {
				fail(w, 429, "Rate limit exceeded. Retry in one minute.")
				return
			}
		}
		mux.ServeHTTP(w, r)
	})
}
func main() {
	loadEnv()
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	srv := &http.Server{Addr: ":" + port, Handler: handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 45 * time.Second, IdleTimeout: 60 * time.Second}
	log.Fatal(srv.ListenAndServe())
}
