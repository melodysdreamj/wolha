//go:build wasip1

package main

import (
	"encoding/json"
	"errors"
	"strings"
	"time"
)

func main() {}

// One run of the room's loop may ask the server 36,000 times (roomNext and
// roomSend each count) and may last an hour. Then the server ends it and starts
// a new one, seconds later and with empty seats. So the loop keeps a beat of
// its own instead of waking for every message, counts what it asks, and starts
// afresh by itself between two fights while there is still time for one.
const (
	mostCalls  = 36000
	fightCalls = 23000 // the longest night with four players, and a third more
	fightTime  = 20 * 60 * 1000
	mostTime   = 60 * 60 * 1000
	calmBeat   = 250 // milliseconds between two rounds outside a fight
)

// Slot zero is the room host. Only that authenticated member may publish
// simulation frames. Everyone else can supply only their own controls.
type player struct {
	ID    string `json:"id"`
	Load  [7]int `json:"load"`
	Ready bool   `json:"ready"`
	Keys  int    `json:"keys"`
	X     int    `json:"x"`
	Y     int    `json:"y"`
	Ult   int    `json:"ult"`
	Host  bool   `json:"host,omitempty"`
	Bye   bool   `json:"bye,omitempty"`
	Frame string `json:"frame,omitempty"`
	Seat  int    `json:"seat,omitempty"` // the seat this screen had before, if any
	// From the host alone: the beat it needs, whether a fight is on, and who fights in which seat.
	Beat  int       `json:"beat,omitempty"`
	Fight bool      `json:"fight,omitempty"`
	Team  [4]string `json:"team,omitzero"`
	owner string
	seen  int64
}
type roomState struct {
	Slots [4]*player `json:"slots"`
	Frame string     `json:"frame,omitempty"`
	Boot  int64      `json:"boot"` // tells the screens that a new run has begun
	beat  int
	fight bool
	team  [4]string
}

func (st *roomState) leave(seat int) {
	st.Slots[seat] = nil
	if seat == 0 {
		st.Frame, st.beat, st.fight = "", calmBeat, false
	}
}

// free says whether a guest may sit there: nobody does, and it is not kept for somebody who is still in the fight.
func (st *roomState) free(seat int, id string) bool {
	return st.Slots[seat] == nil && (st.team[seat] == "" || st.team[seat] == id)
}

func (st *roomState) seatFor(p *player, now int64) int {
	if p.Host {
		if st.Slots[0] == nil {
			return 0
		}
		return -1
	}
	if p.Seat > 0 && p.Seat < 4 && st.free(p.Seat, p.ID) {
		return p.Seat
	}
	if st.Slots[0] == nil && now-st.Boot < 3000 {
		return -1 // those who were here before come first
	}
	for i := 1; i < 4; i++ {
		if st.free(i, p.ID) {
			return i
		}
	}
	return -1
}

func (st *roomState) accept(from roomSender, raw string, now int64) bool {
	var p player
	if len(raw) > 50000 || json.Unmarshal([]byte(raw), &p) != nil || len(p.ID) != 16 || strings.Trim(p.ID, "0123456789abcdef") != "" {
		return false
	}
	if from.Guest != "" {
		p.owner = "g" + from.Guest
		p.Host = false
	} else if from.Person != "" {
		p.owner = "m" + from.Person
	} else {
		return false
	}
	seat := -1
	for i, v := range st.Slots {
		if v == nil {
			continue
		}
		if v.owner == p.owner {
			if v.ID != p.ID {
				return false
			}
			seat = i
		} else if v.ID == p.ID {
			return false
		}
	}
	if p.Bye {
		if seat < 0 {
			return false
		}
		st.leave(seat)
		return true
	}
	if seat < 0 {
		if seat = st.seatFor(&p, now); seat < 0 {
			return false
		}
	}
	if seat == 0 {
		st.beat, st.fight, st.team = max(50, min(p.Beat, 500)), p.Fight, p.Team
		if len(p.Frame) > 0 {
			st.Frame = p.Frame
		}
	}
	p.Frame, p.Seat, p.Beat, p.Fight, p.Team = "", 0, 0, false, [4]string{}
	p.seen = now
	// Hero, first weapon, open weapons and charms, moon tree, wished recipe, look
	// and leave to awaken: the numbers of loadOf in ui/progress.js.
	for i, m := range []int{3, 16, 65535, 4095, 1073741823, 352, 63} {
		p.Load[i] = max(0, min(p.Load[i], m))
	}
	p.X = max(-1, min(480, p.X))
	p.Y = max(-1, min(720, p.Y))
	old := st.Slots[seat]
	st.Slots[seat] = &p
	if old == nil || (seat == 0 && st.Frame != "") {
		return true
	}
	was := *old
	was.seen = p.seen
	return was != p
}

//go:wasmimport extism:host/env free
func free(offset uint64)

// askRoom asks as ask in host.go does and gives the memory of both the question
// and the answer back. This loop asks thousands of times and would grow otherwise.
func askRoom(host func(uint64) uint64, request, answer any) error {
	payload, err := json.Marshal(request)
	if err != nil {
		return err
	}
	question := store(payload)
	answered := host(question)
	data := load(answered)
	free(answered)
	free(question)
	refused := struct {
		Error string `json:"error"`
	}{}
	if json.Unmarshal(data, &refused) == nil && refused.Error != "" {
		return errors.New(refused.Error)
	}
	return json.Unmarshal(data, answer)
}

// pause lets some milliseconds pass and answers how often it had to ask the server for that.
func pause(ms int) int {
	if ms <= 0 {
		return 0
	}
	from := time.Now()
	time.Sleep(time.Duration(ms) * time.Millisecond)
	if time.Since(from).Milliseconds() >= int64(ms/2) {
		return 0
	}
	rest(ms) // a server on which a worker cannot sleep by itself
	return 1
}

//go:wasmexport squad
func squad() int32 {
	if readTold().Room == "" {
		return output(false)
	}
	start := time.Now().UnixMilli()
	st := roomState{Boot: start, beat: calmBeat}
	last, fought := int64(0), start
	calls := 0
	dirty := false
	for {
		round := time.Now().UnixMilli()
		n := roomHeard{}
		err := askRoom(leafenRoomNext, map[string]any{"waitMs": 0}, &n)
		calls++
		if err != nil || n.Stop {
			return output(true)
		}
		now := time.Now().UnixMilli()
		for i, p := range st.Slots {
			if p != nil && now-p.seen > 9500 {
				st.leave(i)
				dirty = true
			}
		}
		for i, s := range n.Messages {
			if i < len(n.Senders) && st.accept(n.Senders[i], s, now) {
				dirty = true
			}
		}
		if dirty || now-last >= 1200 {
			data, _ := json.Marshal(st)
			calls++
			if askRoom(leafenRoomSend, map[string]any{"message": string(data)}, &struct{}{}) != nil {
				return output(false)
			}
			last = now
			dirty = false
			st.Frame = ""
		}
		if st.fight {
			fought = now
		} else if now-fought > 1500 && (calls > mostCalls-fightCalls || now-start > mostTime-fightTime) {
			return output(true)
		}
		beat := st.beat
		if calls > mostCalls-5000 {
			beat = max(beat, 110) // a fight without end: make the rest last
		}
		calls += pause(beat - int(time.Now().UnixMilli()-round))
	}
}
