package main

import (
	"encoding/json"
	"math"
	"os"
	"testing"
)

func TestProResponses(t *testing.T) {
	read := func(name string, out any) {
		t.Helper()
		raw, err := os.ReadFile("testdata/pro/" + name + ".json")
		if err != nil {
			t.Fatal(err)
		}
		if err = json.Unmarshal(raw, out); err != nil {
			t.Fatal(err)
		}
	}
	var req struct {
		Pool string
		End  int64
	}
	var search struct{ Data []cgPool }
	var details struct{ Data cgPool }
	read("request", &req)
	read("search", &search)
	read("pool", &details)
	p := normalize(details.Data)
	if len(search.Data) == 0 || normalize(search.Data[0]).Address != req.Pool || p.Address != req.Pool || p.Liquidity != "13857631.5489" {
		t.Fatal("unexpected pool")
	}
	for _, tc := range []struct {
		side, mint string
		want       float64
	}{
		{"base", p.Base, -2.7909337970937864}, {"quote", p.Quote, 0.002208766351174951},
	} {
		var v candleResponse
		read(tc.side, &v)
		if v.Meta.Base.Address != tc.mint || !validAddress(tc.mint) {
			t.Fatal(tc.side, "wrong mint")
		}
		rows := v.Data.Attributes.List
		a, start, ok := closeAt(rows, req.End-86400)
		b, end, ok2 := closeAt(rows, req.End)
		if !ok || !ok2 || end != 1797292800 || end-start != 86400 || math.Abs((b/a-1)*100-tc.want) > 1e-10 {
			t.Fatal(tc.side, a, b, start, end)
		}
	}
}
