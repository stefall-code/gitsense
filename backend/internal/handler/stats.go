package handler

import (
	"context"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gitsense/gitsense/backend/internal/service"
	"github.com/jackc/pgx/v5/pgxpool"
)

// StatsHandler 提供首页公开统计数据
// 聚合查询较重，使用进程内缓存（10 分钟 TTL）避免每次访问首页都扫全表
type StatsHandler struct {
	pool     *pgxpool.Pool
	cacheTTL time.Duration

	mu       sync.Mutex
	cached   *statsResponse
	cachedAt time.Time
}

type statsResponse struct {
	Repos       int64 `json:"repos"`
	Topics      int64 `json:"topics"`
	Ecosystems  int   `json:"ecosystems"`
	Connections int64 `json:"connections"`
}

// NewStatsHandler 创建 StatsHandler
func NewStatsHandler(pool *pgxpool.Pool) *StatsHandler {
	return &StatsHandler{pool: pool, cacheTTL: 10 * time.Minute}
}

// GetStats 处理 GET /api/v1/stats
func (h *StatsHandler) GetStats(c *gin.Context) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.cached != nil && time.Since(h.cachedAt) < h.cacheTTL {
		c.JSON(http.StatusOK, h.cached)
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 15*time.Second)
	defer cancel()

	var s statsResponse
	s.Ecosystems = len(service.DefaultEcosystemRules)

	if err := h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM repositories`).Scan(&s.Repos); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"message": "stats query failed"}})
		return
	}

	// topics 为 repositories.topics JSONB 数组，展开去重统计（大小写归一）
	if err := h.pool.QueryRow(ctx, `
		SELECT COUNT(DISTINCT lower(t))
		FROM repositories, jsonb_array_elements_text(topics) AS t
	`).Scan(&s.Topics); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"message": "stats query failed"}})
		return
	}

	if err := h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM repo_edges`).Scan(&s.Connections); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"message": "stats query failed"}})
		return
	}

	h.cached = &s
	h.cachedAt = time.Now()
	c.JSON(http.StatusOK, s)
}
