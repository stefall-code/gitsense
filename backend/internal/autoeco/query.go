package autoeco

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// AutoEcosystemSummary 自动生态摘要（G66 用户 API）
type AutoEcosystemSummary struct {
	ID          int      `json:"id"`
	Name        string   `json:"name"`
	RuleMapping *string  `json:"rule_mapping"`
	IsEmerging  bool     `json:"is_emerging"`
	RepoCount   int      `json:"repo_count"`
	TopicCount  int      `json:"topic_count"`
	TopTopics   []string `json:"top_topics"`
	TrendScore  float64  `json:"trend_score"`
	ParentID    *int     `json:"parent_id"`
	Level       int      `json:"level"`
}

// AutoEcoRepo 生态内仓库条目
type AutoEcoRepo struct {
	FullName         string  `json:"full_name"`
	Description      string  `json:"description"`
	Language         string  `json:"language"`
	Stars            int     `json:"stars"`
	AssignmentScore  float64 `json:"assignment_score"`
	AssignmentMethod string  `json:"assignment_method"`
}

// AutoEcosystemDetail 自动生态详情（含子生态与仓库列表）
type AutoEcosystemDetail struct {
	AutoEcosystemSummary
	Children []AutoEcosystemSummary `json:"children"`
	Repos    []AutoEcoRepo          `json:"repos"`
}

// latestCompletedVersion 最新完成的构建版本
func (b *Builder) latestCompletedVersion(ctx context.Context) (int, error) {
	var version int
	err := b.pool.QueryRow(ctx,
		`SELECT build_version FROM auto_ecosystem_builds WHERE status='completed' ORDER BY build_version DESC LIMIT 1`).Scan(&version)
	if err != nil {
		return 0, fmt.Errorf("no completed build found")
	}
	return version, nil
}

// scanSummary 扫描一行生态摘要
func scanSummary(rows pgx.Rows) (AutoEcosystemSummary, error) {
	var s AutoEcosystemSummary
	var topTopicsJSON []byte
	err := rows.Scan(&s.ID, &s.Name, &s.RuleMapping, &s.IsEmerging, &s.RepoCount, &s.TopicCount,
		&topTopicsJSON, &s.TrendScore, &s.ParentID, &s.Level)
	if err != nil {
		return s, err
	}
	json.Unmarshal(topTopicsJSON, &s.TopTopics)
	if s.TopTopics == nil {
		s.TopTopics = []string{}
	}
	return s, nil
}

const summaryColumns = `id, name, rule_mapping, is_emerging, repo_count, topic_count, top_topics, trend_score, parent_id, level`

// ListAutoEcosystems 列出最新构建的全部自动生态（按 repo 数降序）
func (b *Builder) ListAutoEcosystems(ctx context.Context) (int, []AutoEcosystemSummary, error) {
	version, err := b.latestCompletedVersion(ctx)
	if err != nil {
		return 0, nil, err
	}

	// 过滤 0-repo 长尾社区（仅 topics 无 repo 命中）；父社区 repo_count 为子社区之和，不会被误伤
	rows, err := b.pool.Query(ctx,
		`SELECT `+summaryColumns+` FROM auto_ecosystems WHERE build_version = $1 AND repo_count > 0 ORDER BY repo_count DESC`, version)
	if err != nil {
		return 0, nil, err
	}
	defer rows.Close()

	list := make([]AutoEcosystemSummary, 0)
	for rows.Next() {
		s, err := scanSummary(rows)
		if err != nil {
			return 0, nil, err
		}
		list = append(list, s)
	}
	return version, list, rows.Err()
}

// GetAutoEcosystem 获取单个自动生态详情；不存在时返回 pgx.ErrNoRows
func (b *Builder) GetAutoEcosystem(ctx context.Context, id int) (*AutoEcosystemDetail, error) {
	version, err := b.latestCompletedVersion(ctx)
	if err != nil {
		return nil, err
	}

	rows, err := b.pool.Query(ctx,
		`SELECT `+summaryColumns+` FROM auto_ecosystems WHERE id = $1 AND build_version = $2`, id, version)
	if err != nil {
		return nil, err
	}
	var detail AutoEcosystemDetail
	found := false
	if rows.Next() {
		s, err := scanSummary(rows)
		if err != nil {
			rows.Close()
			return nil, err
		}
		detail.AutoEcosystemSummary = s
		found = true
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if !found {
		return nil, pgx.ErrNoRows
	}

	// 子生态
	childRows, err := b.pool.Query(ctx,
		`SELECT `+summaryColumns+` FROM auto_ecosystems WHERE parent_id = $1 AND build_version = $2 ORDER BY repo_count DESC`, id, version)
	if err != nil {
		return nil, err
	}
	detail.Children = make([]AutoEcosystemSummary, 0)
	for childRows.Next() {
		s, err := scanSummary(childRows)
		if err != nil {
			childRows.Close()
			return nil, err
		}
		detail.Children = append(detail.Children, s)
	}
	childRows.Close()
	if err := childRows.Err(); err != nil {
		return nil, err
	}

	// repo 列表：父社区无直接分配，聚合所有子社区的 repo (G73)
	ecoIDs := []int{id}
	for _, c := range detail.Children {
		ecoIDs = append(ecoIDs, c.ID)
	}
	repoRows, err := b.pool.Query(ctx, `
		SELECT r.full_name, COALESCE(r.description, ''), COALESCE(r.language, ''), r.stars,
		       aer.assignment_score, COALESCE(aer.assignment_method, '')
		FROM auto_ecosystem_repos aer
		JOIN repositories r ON aer.repo_id = r.id
		WHERE aer.ecosystem_id = ANY($1) AND aer.build_version = $2
		ORDER BY r.stars DESC LIMIT 50`, ecoIDs, version)
	if err != nil {
		return nil, err
	}
	defer repoRows.Close()

	detail.Repos = make([]AutoEcoRepo, 0)
	for repoRows.Next() {
		var r AutoEcoRepo
		if err := repoRows.Scan(&r.FullName, &r.Description, &r.Language, &r.Stars, &r.AssignmentScore, &r.AssignmentMethod); err != nil {
			return nil, err
		}
		detail.Repos = append(detail.Repos, r)
	}
	if err := repoRows.Err(); err != nil {
		return nil, err
	}

	return &detail, nil
}