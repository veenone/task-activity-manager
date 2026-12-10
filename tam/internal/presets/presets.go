// Package presets keeps a profile's named bulk-add texts. They live in the
// profile's own settings, which the purge sweeps and Copy profile carries
// over, so they need no table of their own.
package presets

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sort"
	"strings"
	"unicode/utf8"
)

const (
	// Setting is the profile_setting key the list is stored under.
	Setting = "task_presets"
	// MaxName and MaxText bound what a caller may store; MaxPresets bounds
	// how many, so one setting row stays small.
	MaxName    = 80
	MaxText    = 20000
	MaxPresets = 100
)

// Preset is a name and the text Bulk add reads, with {sprint} left in it.
type Preset struct {
	Name string `json:"name"`
	Text string `json:"text"`
}

// Store is the profile_setting read and write the repository offers.
type Store interface {
	ProfileSetting(ctx context.Context, profileID, key string) (string, error)
	SetProfileSetting(ctx context.Context, profileID, key, value string) error
}

// List is the profile's presets by name. A stored value nothing can parse
// reads as none.
func List(ctx context.Context, s Store, profileID string) ([]Preset, error) {
	raw, err := s.ProfileSetting(ctx, profileID, Setting)
	if err != nil {
		return nil, err
	}
	out := []Preset{}
	if raw == "" || json.Unmarshal([]byte(raw), &out) != nil || out == nil {
		return []Preset{}, nil
	}
	sort.Slice(out, func(i, j int) bool { return strings.ToLower(out[i].Name) < strings.ToLower(out[j].Name) })
	return out, nil
}

func store(ctx context.Context, s Store, profileID string, ps []Preset) ([]Preset, error) {
	encoded, err := json.Marshal(ps)
	if err != nil {
		return nil, err
	}
	if err := s.SetProfileSetting(ctx, profileID, Setting, string(encoded)); err != nil {
		return nil, err
	}
	return List(ctx, s, profileID)
}

// Save stores a preset under its name, replacing the one that has the same
// name (compared without case), and answers with the new list.
func Save(ctx context.Context, s Store, profileID, name, text string) ([]Preset, error) {
	name = strings.TrimSpace(name)
	switch {
	case name == "":
		return nil, errors.New("a preset needs a name")
	case utf8.RuneCountInString(name) > MaxName:
		return nil, fmt.Errorf("a preset name holds at most %d characters", MaxName)
	case strings.TrimSpace(text) == "":
		return nil, errors.New("a preset needs some text")
	case utf8.RuneCountInString(text) > MaxText:
		return nil, fmt.Errorf("a preset holds at most %d characters", MaxText)
	}
	have, err := List(ctx, s, profileID)
	if err != nil {
		return nil, err
	}
	kept := []Preset{{Name: name, Text: text}}
	for _, p := range have {
		if !strings.EqualFold(p.Name, name) {
			kept = append(kept, p)
		}
	}
	if len(kept) > MaxPresets {
		return nil, fmt.Errorf("a profile holds at most %d presets", MaxPresets)
	}
	return store(ctx, s, profileID, kept)
}

// Delete removes the preset with the name and answers with the new list.
func Delete(ctx context.Context, s Store, profileID, name string) ([]Preset, error) {
	have, err := List(ctx, s, profileID)
	if err != nil {
		return nil, err
	}
	kept := []Preset{}
	for _, p := range have {
		if !strings.EqualFold(p.Name, strings.TrimSpace(name)) {
			kept = append(kept, p)
		}
	}
	if len(kept) == len(have) {
		return nil, fmt.Errorf("there is no preset named %q", name)
	}
	return store(ctx, s, profileID, kept)
}
