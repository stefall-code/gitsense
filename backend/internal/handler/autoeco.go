package handler

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"

	"github.com/gitsense/gitsense/backend/internal/autoeco"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
)

// AutoEcosystemHandler 自动生态发现 Handler (G68 Shadow Mode)
type AutoEcosystemHandler struct {
	builder *autoeco.Builder
}

// NewAutoEcosystemHandler 创建 Handler
func NewAutoEcosystemHandler(builder *autoeco.Builder) *AutoEcosystemHandler {
	return &AutoEcosystemHandler{builder: builder}
}

// BuildAutoEcosystems POST /admin/build-auto-ecosystems
// Query params: ?hub_penalty=true (optional, Task B)
func (h *AutoEcosystemHandler) BuildAutoEcosystems(c *gin.Context) {
	hubPenalty := c.Query("hub_penalty") == "true"

	// Run in background context so build continues even if HTTP connection drops
	bgCtx := context.Background()
	go func() {
		var result *autoeco.BuildResult
		var err error
		if hubPenalty {
			result, err = h.builder.BuildWithPenalty(bgCtx)
		} else {
			result, err = h.builder.Build(bgCtx)
		}
		if err != nil {
			log.Printf("[admin] background build-auto-ecosystems error (hub_penalty=%v): %v", hubPenalty, err)
		} else {
			log.Printf("[admin] background build-auto-ecosystems completed (hub_penalty=%v): coverage=%.2f%% clusters=%d emerging=%d",
				hubPenalty, result.CoveragePct, result.ClustersFound, result.EmergingCount)
		}
	}()

	c.JSON(http.StatusAccepted, gin.H{
		"message":      "Auto ecosystem build started in background",
		"hub_penalty":  hubPenalty,
	})
}

// GetAutoEcosystemReport GET /admin/auto-ecosystems/report
func (h *AutoEcosystemHandler) GetAutoEcosystemReport(c *gin.Context) {
	report, err := h.builder.GetReport(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": gin.H{
				"code":    "NO_REPORT",
				"message": err.Error(),
			},
		})
		return
	}
	c.JSON(http.StatusOK, report)
}

// ListAutoEcosystems GET /api/v1/ecosystems/auto — 公开自动生态列表 (G66)
func (h *AutoEcosystemHandler) ListAutoEcosystems(c *gin.Context) {
	version, list, err := h.builder.ListAutoEcosystems(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"error": gin.H{
				"code":    "NO_BUILD",
				"message": err.Error(),
			},
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"build_version": version,
		"ecosystems":    list,
	})
}

// GetAutoEcosystem GET /api/v1/ecosystem/auto/:id — 公开自动生态详情 (G66)
func (h *AutoEcosystemHandler) GetAutoEcosystem(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": gin.H{
				"code":    "INVALID_ID",
				"message": "id must be an integer",
			},
		})
		return
	}

	detail, err := h.builder.GetAutoEcosystem(c.Request.Context(), id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{
				"error": gin.H{
					"code":    "NOT_FOUND",
					"message": "auto ecosystem not found",
				},
			})
			return
		}
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"error": gin.H{
				"code":    "NO_BUILD",
				"message": err.Error(),
			},
		})
		return
	}
	c.JSON(http.StatusOK, detail)
}

// BenchmarkHubPenalty GET /admin/auto-ecosystems/benchmark
// Task B: Hub Topic Penalty 基准测试
func (h *AutoEcosystemHandler) BenchmarkHubPenalty(c *gin.Context) {
	benchmark, err := h.builder.BenchmarkHubPenalty(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": gin.H{
				"code":    "BENCHMARK_FAILED",
				"message": err.Error(),
			},
		})
		return
	}
	c.JSON(http.StatusOK, benchmark)
}
