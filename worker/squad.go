//go:build wasip1

package main

import (
	"encoding/json"
	"strings"
	"time"
)

func main() {}

// Slot zero is the room host. Only that authenticated member may publish
// simulation frames. Everyone else can supply only their own controls.
type player struct {
	ID    string `json:"id"`
	Load  [6]int `json:"load"`
	Ready bool   `json:"ready"`
	Keys  int    `json:"keys"`
	X     int    `json:"x"`
	Y     int    `json:"y"`
	Ult   int    `json:"ult"`
	Host  bool   `json:"host,omitempty"`
	Bye   bool   `json:"bye,omitempty"`
	Frame string `json:"frame,omitempty"`
	owner string
	seen  int64
}
type roomState struct {
	Slots [4]*player `json:"slots"`
	Frame string    `json:"frame,omitempty"`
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
		st.Slots[seat] = nil
		if seat == 0 {
			st.Frame = ""
		}
		return true
	}
	if seat < 0 {
		if p.Host && st.Slots[0] == nil {
			seat = 0
		} else if !p.Host {
			for i := 1; i < 4; i++ {
				if st.Slots[i] == nil {
					seat = i
					break
				}
			}
		}
	}
	if seat < 0 {
		return false
	}
	if seat == 0 && len(p.Frame) > 0 {
		st.Frame = p.Frame
	}
	p.Frame = ""
	p.seen = now
	// The first entry indexes Wolha's four heroes, including in the lobby.
	for i, m := range []int{3, 15, 7, 1, 1, 3} {
		p.Load[i] = max(0, min(p.Load[i], m))
	}
	p.X = max(-1, min(480, p.X))
	p.Y = max(-1, min(720, p.Y))
	st.Slots[seat] = &p
	return true
}

//go:wasmexport squad
func squad() int32 {
	if readTold().Room == "" {
		return output(false)
	}
	st := roomState{}
	last := int64(0)
	dirty := false
	for {
		wait := 350
		if dirty {
			wait = 25
		}
		n, err := roomNext(wait)
		if err != nil || n.Stop {
			return output(true)
		}
		now := time.Now().UnixMilli()
		for i, p := range st.Slots {
			if p != nil && now-p.seen > 9500 {
				st.Slots[i] = nil
				dirty = true
				if i == 0 {
					st.Frame = ""
				}
			}
		}
		for i, s := range n.Messages {
			if i < len(n.Senders) && st.accept(n.Senders[i], s, now) {
				dirty = true
			}
		}
		if (dirty && now-last >= 24) || now-last >= 1200 {
			data, _ := json.Marshal(st)
			if roomSend(string(data)) != nil {
				return output(false)
			}
			last = now
			dirty = false
			st.Frame = ""
		}
	}
}
