package handler

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"
	"sync/atomic"

	"github.com/gin-gonic/gin"
	"github.com/gitsense/gitsense/backend/internal/graph"
	"github.com/gitsense/gitsense/backend/internal/model"
	"github.com/gitsense/gitsense/backend/internal/repository"
	"github.com/gitsense/gitsense/backend/internal/service"
	"github.com/gitsense/gitsense/backend/internal/trend"
)

// AdminHandler 处理管理接口
type AdminHandler struct {
	collector      *service.CollectorService
	embedding      *service.EmbeddingService
	worker         *service.EmbeddingWorker
	graphBuilder   *graph.BuilderWorker
	store          *repository.RepoStore
	trendSvc       *trend.Service
	hasGitHubToken bool
	refreshing     atomic.Bool
}

// NewAdminHandler 创建新的 AdminHandler
func NewAdminHandler(collector *service.CollectorService, embedding *service.EmbeddingService, worker *service.EmbeddingWorker, graphBuilder *graph.BuilderWorker, store *repository.RepoStore, trendSvc *trend.Service, hasGitHubToken bool) *AdminHandler {
	return &AdminHandler{
		collector:      collector,
		embedding:      embedding,
		worker:         worker,
		graphBuilder:   graphBuilder,
		store:          store,
		trendSvc:       trendSvc,
		hasGitHubToken: hasGitHubToken,
	}
}

// SeedRequest 批量导入请求
type SeedRequest struct {
	Repos []string `json:"repos" binding:"required"`
}

// SeedResponse 批量导入响应
type SeedResponse struct {
	Imported int      `json:"imported"`
	Failed   []string `json:"failed,omitempty"`
	Warning  string   `json:"warning,omitempty"`
}

// Seed 处理 POST /admin/seed
// 批量导入 GitHub 仓库
func (h *AdminHandler) Seed(c *gin.Context) {
	var req SeedRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, model.ErrorResponse{
			Error: model.ErrorDetail{
				Code:    "INVALID_REQUEST",
				Message: "repos array is required",
			},
		})
		return
	}

	if len(req.Repos) == 0 {
		c.JSON(http.StatusBadRequest, model.ErrorResponse{
			Error: model.ErrorDetail{
				Code:    "INVALID_REQUEST",
				Message: "repos array must not be empty",
			},
		})
		return
	}

	// GitHub Token 限流策略
	maxRepos := 100
	var warning string
	if !h.hasGitHubToken {
		maxRepos = 10
		warning = "GITHUB_TOKEN not configured. Limited to 10 repos per seed. Configure GITHUB_TOKEN for higher limits."
	}

	if len(req.Repos) > maxRepos {
		c.JSON(http.StatusBadRequest, model.ErrorResponse{
			Error: model.ErrorDetail{
				Code:    "INVALID_REQUEST",
				Message: fmt.Sprintf("repos array must not exceed %d items without GITHUB_TOKEN", maxRepos),
			},
		})
		return
	}

	ctx := c.Request.Context()
	succeeded, failed := h.collector.BatchFetchAndStore(ctx, req.Repos)

	// 通过 Worker channel 立即触发 embedding（混合模型）
	for _, repo := range succeeded {
		if repo.EmbeddingStatus == model.EmbeddingPending {
			h.worker.Submit(repo.FullName)
		}
	}

	resp := SeedResponse{
		Imported: len(succeeded),
		Failed:   failed,
	}
	if warning != "" {
		resp.Warning = warning
	}

	c.JSON(http.StatusOK, resp)
}

// BuildGraph 处理 POST /admin/build-graph
// 手动触发 Graph 构建（全量或增量）
func (h *AdminHandler) BuildGraph(c *gin.Context) {
	var req graph.BuildGraphRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		// 默认增量构建
		req = graph.BuildGraphRequest{FullRebuild: false}
	}

	// Use background context so build continues even if HTTP connection drops
	bgCtx := context.Background()
	go func() {
		result, err := h.graphBuilder.BuildGraph(bgCtx, req.FullRebuild)
		if err != nil {
			log.Printf("[admin] background build-graph error: %v", err)
		} else {
			log.Printf("[admin] background build-graph completed: %+v", result)
		}
	}()

	c.JSON(http.StatusAccepted, gin.H{
		"message":      "Graph build started in background",
		"full_rebuild": req.FullRebuild,
	})
}

// RefreshMetadata 处理 POST /admin/refresh-metadata?limit=N
// 后台刷新 top N 仓库的元数据（stars/topics/活跃时间），完成后刷新趋势缓存
func (h *AdminHandler) RefreshMetadata(c *gin.Context) {
	limit := 1000
	if v := c.Query("limit"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n <= 0 {
			c.JSON(http.StatusBadRequest, model.ErrorResponse{
				Error: model.ErrorDetail{Code: "INVALID_REQUEST", Message: "limit must be a positive integer"},
			})
			return
		}
		limit = n
	}
	if limit > 5000 {
		limit = 5000
	}

	// 防止并发触发多个刷新任务
	if !h.refreshing.CompareAndSwap(false, true) {
		c.JSON(http.StatusConflict, model.ErrorResponse{
			Error: model.ErrorDetail{Code: "REFRESH_IN_PROGRESS", Message: "metadata refresh already running"},
		})
		return
	}

	names, err := h.store.ListTopFullNames(c.Request.Context(), limit)
	if err != nil {
		h.refreshing.Store(false)
		c.JSON(http.StatusInternalServerError, model.ErrorResponse{
			Error: model.ErrorDetail{Code: "INTERNAL_ERROR", Message: err.Error()},
		})
		return
	}

	go func() {
		defer h.refreshing.Store(false)
		bgCtx := context.Background()
		var ok, failed int
		for i, fullName := range names {
			parts := strings.SplitN(fullName, "/", 2)
			if len(parts) != 2 {
				failed++
				continue
			}
			if err := h.collector.RefreshMetadata(bgCtx, parts[0], parts[1]); err != nil {
				failed++
				log.Printf("[admin] refresh-metadata failed for %s: %v", fullName, err)
			} else {
				ok++
			}
			if (i+1)%100 == 0 {
				log.Printf("[admin] refresh-metadata progress: %d/%d (ok=%d, failed=%d)", i+1, len(names), ok, failed)
			}
		}
		log.Printf("[admin] refresh-metadata completed: total=%d, ok=%d, failed=%d", len(names), ok, failed)

		// 元数据刷新后重算趋势缓存
		for _, window := range []trend.TimeWindow{trend.Window7d, trend.Window30d} {
			if err := h.trendSvc.RefreshCache(bgCtx, window); err != nil {
				log.Printf("[admin] refresh trend cache (%s) error: %v", window, err)
			}
		}
	}()

	c.JSON(http.StatusAccepted, gin.H{
		"status": "refreshing",
		"total":  len(names),
	})
}
