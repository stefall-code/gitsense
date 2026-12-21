package handler

import (
	"context"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gitsense/gitsense/backend/internal/discovery"
	"github.com/gitsense/gitsense/backend/internal/repository"
)

// PopularHandler 提供热门仓库列表（G85 空态兜底推荐）
// 进程内缓存 10 分钟，避免每次空态访问都扫全表
type PopularHandler struct {
	store    *repository.RepoStore
	cacheTTL time.Duration

	mu     sync.Mutex
	cached map[int]popularCacheEntry
}

type popularCacheEntry struct {
	repos    []discovery.RepoSummary
	cachedAt time.Time
}

// NewPopularHandler 创建 PopularHandler
func NewPopularHandler(store *repository.RepoStore) *PopularHandler {
	return &PopularHandler{
		store:    store,
		cacheTTL: 10 * time.Minute,
		cached:   make(map[int]popularCacheEntry),
	}
}

// GetPopular 处理 GET /api/v1/repos/popular?limit=8
func (h *PopularHandler) GetPopular(c *gin.Context) {
	limit := 8
	if l := c.Query("limit"); l != "" {
		if v, err := strconv.Atoi(l); err == nil && v > 0 && v <= 20 {
			limit = v
		}
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	if entry, ok := h.cached[limit]; ok && time.Since(entry.cachedAt) < h.cacheTTL {
		c.JSON(http.StatusOK, gin.H{"repos": entry.repos})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	repos, err := h.store.GetPopular(ctx, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"message": "popular repos query failed"}})
		return
	}

	summaries := make([]discovery.RepoSummary, 0, len(repos))
	for _, r := range repos {
		topics := r.Topics
		if topics == nil {
			topics = []string{}
		}
		summaries = append(summaries, discovery.RepoSummary{
			FullName:    r.FullName,
			Description: r.Description,
			Stars:       r.Stars,
			Language:    r.Language,
			Topics:      topics,
		})
	}

	h.cached[limit] = popularCacheEntry{repos: summaries, cachedAt: time.Now()}
	c.JSON(http.StatusOK, gin.H{"repos": summaries})
}
