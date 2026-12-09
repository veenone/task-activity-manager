package confluence

import (
	"context"
	"strconv"
	"sync"
)

// MemorySpace is a Confluence space held in memory, for an app's demo mode and
// for tests: pages by id, titles found across every space. It satisfies Pages.
type MemorySpace struct {
	mu    sync.Mutex
	pages map[string]*StoredPage
	// Fail, when set, is returned by every write.
	Fail error
}

var _ Pages = (*MemorySpace)(nil)

// NewMemorySpace returns an empty space.
func NewMemorySpace() *MemorySpace { return &MemorySpace{pages: map[string]*StoredPage{}} }

func (s *MemorySpace) GetPageStorage(_ context.Context, id string) (StoredPage, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, ok := s.pages[id]
	if !ok {
		return StoredPage{}, &HTTPError{Code: 404, Status: "404 Not Found"}
	}
	return *p, nil
}

func (s *MemorySpace) FindPageByTitle(_ context.Context, _, title string) (StoredPage, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, p := range s.pages {
		if p.Title == title {
			return *p, true, nil
		}
	}
	return StoredPage{}, false, nil
}

func (s *MemorySpace) CreatePage(_ context.Context, _, parentID, title, body string) (StoredPage, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.Fail != nil {
		return StoredPage{}, s.Fail
	}
	p := &StoredPage{ID: strconv.Itoa(len(s.pages) + 100), Title: title, Version: 1, Body: body}
	if parentID != "" {
		p.AncestorIDs = []string{parentID}
	}
	s.pages[p.ID] = p
	return *p, nil
}

func (s *MemorySpace) UpdatePage(_ context.Context, id, title, body string, version int) (StoredPage, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.Fail != nil {
		return StoredPage{}, s.Fail
	}
	p, ok := s.pages[id]
	if !ok {
		return StoredPage{}, &HTTPError{Code: 404, Status: "404 Not Found"}
	}
	if version != p.Version+1 {
		return StoredPage{}, &HTTPError{Code: 409, Status: "409 Conflict"}
	}
	p.Title, p.Body, p.Version = title, body, version
	return *p, nil
}

func (s *MemorySpace) AttachFile(_ context.Context, pageID, filename, _ string, _ []byte) (Attachment, error) {
	return Attachment{ID: pageID + ":" + filename, Filename: filename}, nil
}
