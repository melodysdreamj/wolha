//go:build wasip1

package main

import (
	"encoding/json"
	"strings"
)

// What a member keeps between fights. One row a person, found by the account
// the server names, never by anything the screen says. The fields are those of
// ui/progress.js; only what is known here is kept, each within its range. The
// unlocks of 2.0.0 (M, T, N) are kept as they came and mean nothing any more.
type progress struct {
	V int    `json:"v"`
	S []int  `json:"s"`
	B []int  `json:"b"`
	E int    `json:"e"`
	R string `json:"r"`
	M int    `json:"m"`
	T []int  `json:"t"`
	N string `json:"n"`
	P int    `json:"p"`
	H int    `json:"h"`
	A int    `json:"a"`
	K int    `json:"k"`
	Q []int  `json:"q"`
	C int    `json:"c"`
	D int    `json:"d"`
}

func within(v, low, high int) bool { return v >= low && v <= high }

func all(list []int, longest, high int) bool {
	if len(list) == 0 || len(list) > longest {
		return false
	}
	for _, v := range list {
		if !within(v, 0, high) {
			return false
		}
	}
	return true
}

func hexText(s string, longest int) bool {
	return len(s) > 0 && len(s) <= longest && strings.Trim(s, "0123456789abcdef") == ""
}

func (p *progress) sound() bool {
	return p.V == 1 && all(p.S, 40, 7) && all(p.B, 60, 86400) && all(p.T, 40, 7) && all(p.Q, 2, 99) &&
		hexText(p.R, 400) && hexText(p.N, 32) &&
		within(p.E, 0, 100) && within(p.M, 0, 10000000) && within(p.P, -1, 2000) &&
		within(p.H, 0, 20) && within(p.A, 0, 100) && within(p.K, 0, 50) &&
		within(p.C, 0, 1000000) && within(p.D, 0, 1000000000)
}

type kept struct {
	Kept bool            `json:"kept"`
	Rev  int             `json:"rev"`
	Doc  json.RawMessage `json:"doc"`
}

// stored reads a person's row. Text that is no longer a document comes back as
// damaged, with nothing in Doc, so the screen starts a fresh one.
func stored(person string) (kept, bool, error) {
	now := kept{Doc: json.RawMessage("null")}
	found, err := rows("SELECT rev,doc FROM progress WHERE person=?", person)
	if err != nil || len(found) == 0 {
		return now, false, err
	}
	text := ""
	if len(found[0]) != 2 || json.Unmarshal(found[0][0], &now.Rev) != nil {
		return now, true, nil
	}
	if json.Unmarshal(found[0][1], &text) != nil || len(text) == 0 || text[0] != '{' || !json.Valid([]byte(text)) {
		return now, true, nil
	}
	now.Doc = json.RawMessage(text)
	return now, false, nil
}

// recall answers what this person has kept: { rev, doc, damaged }.
//
//go:wasmexport progress
func recall() int32 {
	t := readTold()
	if t.Person == nil || t.Person.ID == "" {
		return fail("Members only")
	}
	now, damaged, err := stored(t.Person.ID)
	if err != nil {
		return fail("Progress unavailable")
	}
	return output(map[string]any{"rev": now.Rev, "doc": now.Doc, "damaged": damaged})
}

// keep writes a person's progress when the screen has seen the newest one.
// Otherwise it changes nothing and answers the newest, for the screen to
// merge: { kept, rev, doc }. A damaged row is put aside, not lost.
//
//go:wasmexport keep
func keep() int32 {
	t := readTold()
	if t.Person == nil || t.Person.ID == "" {
		return fail("Members only")
	}
	var q struct {
		Rev   int       `json:"rev"`
		Doc   *progress `json:"doc"`
		Aside bool      `json:"aside"`
	}
	if len(t.Input) > 16384 || json.Unmarshal(t.Input, &q) != nil || q.Doc == nil || q.Rev < 0 || !q.Doc.sound() {
		return fail("Invalid progress")
	}
	text, _ := json.Marshal(q.Doc)
	changed := 0
	var err error
	if q.Rev == 0 {
		changed, err = change("INSERT INTO progress(person,rev,doc) VALUES(?,1,?) ON CONFLICT(person) DO NOTHING", t.Person.ID, string(text))
	} else {
		aside := 0
		if q.Aside {
			aside = 1
		}
		changed, err = change("UPDATE progress SET aside=CASE WHEN ? THEN doc ELSE aside END,doc=?,rev=rev+1 WHERE person=? AND rev=?", aside, string(text), t.Person.ID, q.Rev)
	}
	if err != nil {
		return fail("Progress unavailable")
	}
	if changed == 1 {
		return output(kept{Kept: true, Rev: q.Rev + 1, Doc: json.RawMessage("null")})
	}
	now, _, err := stored(t.Person.ID)
	if err != nil {
		return fail("Progress unavailable")
	}
	return output(now)
}
