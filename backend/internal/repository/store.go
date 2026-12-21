package repository

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/gitsense/gitsense/backend/internal/config"
	"github.com/gitsense/gitsense/backend/internal/model"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pgvector/pgvector-go"
)

// RepoStore 处理 PostgreSQL 数据访问
type RepoStore struct {
	pool *pgxpool.Pool
}

// NewRepoStore 创建新的 RepoStore
func NewRepoStore(ctx context.Context, cfg config.DBConfig) (*RepoStore, error) {
	pool, err := pgxpool.New(ctx, cfg.DSN())
	if err != nil {
		return nil, fmt.Errorf("connect to database: %w", err)
	}
	return &RepoStore{pool: pool}, nil
}

// Close 关闭数据库连接池
func (s *RepoStore) Close() {
	s.pool.Close()
}

// Pool 返回底层连接池（供其他模块共享使用）
func (s *RepoStore) Pool() *pgxpool.Pool {
	return s.pool
}

// Ping 检查数据库连接
func (s *RepoStore) Ping(ctx context.Context) error {
	return s.pool.Ping(ctx)
}

// GetByFullName 根据 full_name 查询仓库
func (s *RepoStore) GetByFullName(ctx context.Context, fullName string) (*model.Repository, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, full_name, owner, name, description, language, stars, topics, readme,
		       embedding, embedding_status, retry_count, last_attempt_at, last_activity_at, pushed_at, created_at, updated_at
		FROM repositories WHERE full_name = $1
	`, fullName)
	return scanRepository(row)
}

// GetByID 根据 ID 查询仓库
func (s *RepoStore) GetByID(ctx context.Context, id int64) (*model.Repository, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, full_name, owner, name, description, language, stars, topics, readme,
		       embedding, embedding_status, retry_count, last_attempt_at, last_activity_at, pushed_at, created_at, updated_at
		FROM repositories WHERE id = $1
	`, id)
	return scanRepository(row)
}

// Upsert 插入或更新仓库（不含 embedding）
func (s *RepoStore) Upsert(ctx context.Context, repo *model.Repository) error {
	topicsJSON, err := json.Marshal(repo.Topics)
	if err != nil {
		return fmt.Errorf("marshal topics: %w", err)
	}

	_, err = s.pool.Exec(ctx, `
		INSERT INTO repositories (full_name, owner, name, description, language, stars, topics, readme, embedding_status, last_activity_at, pushed_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
		ON CONFLICT (full_name) DO UPDATE SET
			description = EXCLUDED.description,
			language = EXCLUDED.language,
			stars = EXCLUDED.stars,
			topics = EXCLUDED.topics,
			readme = EXCLUDED.readme,
			embedding_status = EXCLUDED.embedding_status,
			last_activity_at = EXCLUDED.last_activity_at,
			pushed_at = EXCLUDED.pushed_at,
			updated_at = NOW()
	`, repo.FullName, repo.Owner, repo.Name, repo.Description, repo.Language, repo.Stars, topicsJSON, repo.Readme, repo.EmbeddingStatus, repo.LastActivityAt, repo.PushedAt)

	return err
}

// UpdateMetadata 仅刷新仓库元数据（stars/topics/description/language/活跃时间）
// 不触碰 readme/embedding/embedding_status，避免触发重新向量化
func (s *RepoStore) UpdateMetadata(ctx context.Context, repo *model.Repository) error {
	topicsJSON, err := json.Marshal(repo.Topics)
	if err != nil {
		return fmt.Errorf("marshal topics: %w", err)
	}

	_, err = s.pool.Exec(ctx, `
		UPDATE repositories SET
			description = $1,
			language = $2,
			stars = $3,
			topics = $4,
			last_activity_at = $5,
			pushed_at = $6,
			updated_at = NOW()
		WHERE full_name = $7
	`, repo.Description, repo.Language, repo.Stars, topicsJSON, repo.LastActivityAt, repo.PushedAt, repo.FullName)
	return err
}

// ListTopFullNames 按 stars 降序获取 full_name 列表（轻量查询，不读 readme/embedding）
func (s *RepoStore) ListTopFullNames(ctx context.Context, limit int) ([]string, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT full_name FROM repositories ORDER BY stars DESC LIMIT $1
	`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var names []string
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			return nil, err
		}
		names = append(names, name)
	}
	return names, rows.Err()
}

// UpdateEmbedding 更新仓库的 embedding 向量和状态（成功时重置 retry_count）
func (s *RepoStore) UpdateEmbedding(ctx context.Context, fullName string, embedding *pgvector.Vector, status model.EmbeddingStatus) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE repositories SET embedding = $1, embedding_status = $2, retry_count = 0, last_attempt_at = NOW(), updated_at = NOW()
		WHERE full_name = $3
	`, embedding, status, fullName)
	return err
}

// UpdateEmbeddingStatus 仅更新 embedding 状态
func (s *RepoStore) UpdateEmbeddingStatus(ctx context.Context, fullName string, status model.EmbeddingStatus) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE repositories SET embedding_status = $1, updated_at = NOW()
		WHERE full_name = $2
	`, status, fullName)
	return err
}

// MarkEmbeddingFailed 标记 embedding 失败并增加 retry_count
func (s *RepoStore) MarkEmbeddingFailed(ctx context.Context, fullName string) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE repositories
		SET embedding_status = 'failed',
		    retry_count = retry_count + 1,
		    last_attempt_at = NOW(),
		    updated_at = NOW()
		WHERE full_name = $1
	`, fullName)
	return err
}

// SearchSimilar 使用 pgvector 检索相似仓库
func (s *RepoStore) SearchSimilar(ctx context.Context, fullName string, embedding pgvector.Vector, limit int) ([]model.Repository, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, full_name, owner, name, description, language, stars, topics, readme,
		       embedding, embedding_status, retry_count, last_attempt_at, last_activity_at, pushed_at, created_at, updated_at
		FROM repositories
		WHERE full_name != $1 AND embedding_status = 'done'
		ORDER BY embedding <=> $2
		LIMIT $3
	`, fullName, embedding, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanRepositories(rows)
}

// GetPendingEmbeddings 获取待生成 embedding 的仓库列表
// 包含 pending + 可重试的 failed（retry_count < 3 且冷却时间已过）
func (s *RepoStore) GetPendingEmbeddings(ctx context.Context, limit int) ([]model.Repository, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, full_name, owner, name, description, language, stars, topics, readme,
		       embedding, embedding_status, retry_count, last_attempt_at, last_activity_at, pushed_at, created_at, updated_at
		FROM repositories
		WHERE embedding_status = 'pending'
		   OR (embedding_status = 'failed' AND retry_count < 3 AND (last_attempt_at IS NULL OR last_attempt_at < NOW() - INTERVAL '1 hour'))
		ORDER BY updated_at ASC
		LIMIT $1
	`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanRepositories(rows)
}

// GetByTopics 根据 topics 查询仓库（用于生态发现）
func (s *RepoStore) GetByTopics(ctx context.Context, topics []string, limit int) ([]model.Repository, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, full_name, owner, name, description, language, stars, topics, readme,
		       embedding, embedding_status, retry_count, last_attempt_at, last_activity_at, pushed_at, created_at, updated_at
		FROM repositories
		WHERE topics ?| $1
		ORDER BY stars DESC
		LIMIT $2
	`, topics, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanRepositories(rows)
}

// GetPopular 按 stars 降序获取热门仓库（G85 空态兜底推荐）
func (s *RepoStore) GetPopular(ctx context.Context, limit int) ([]model.Repository, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, full_name, owner, name, description, language, stars, topics, readme,
		       embedding, embedding_status, retry_count, last_attempt_at, last_activity_at, pushed_at, created_at, updated_at
		FROM repositories
		ORDER BY stars DESC
		LIMIT $1
	`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanRepositories(rows)
}

// GetTopByEcosystem 获取生态内 top 仓库（排除指定 repo，G85 空态同生态推荐）
func (s *RepoStore) GetTopByEcosystem(ctx context.Context, ecosystem, exclude string, limit int) ([]model.Repository, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT r.id, r.full_name, r.owner, r.name, r.description, r.language, r.stars, r.topics, r.readme,
		       r.embedding, r.embedding_status, r.retry_count, r.last_attempt_at, r.last_activity_at, r.pushed_at, r.created_at, r.updated_at
		FROM ecosystem_map em
		JOIN repositories r ON r.id = em.repo_id
		WHERE em.ecosystem = $1 AND r.full_name != $2 AND r.embedding_status = 'done'
		ORDER BY r.stars DESC
		LIMIT $3
	`, ecosystem, exclude, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanRepositories(rows)
}

// --- scan helpers ---

const repoColumns = `id, full_name, owner, name, description, language, stars, topics, readme, embedding, embedding_status, retry_count, last_attempt_at, last_activity_at, pushed_at, created_at, updated_at`

func scanRepository(row pgx.Row) (*model.Repository, error) {
	var r model.Repository
	var topicsJSON []byte

	err := row.Scan(
		&r.ID, &r.FullName, &r.Owner, &r.Name, &r.Description,
		&r.Language, &r.Stars, &topicsJSON, &r.Readme,
		&r.Embedding, &r.EmbeddingStatus, &r.RetryCount, &r.LastAttemptAt,
		&r.LastActivityAt, &r.PushedAt,
		&r.CreatedAt, &r.UpdatedAt,
	)
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}

	if err := json.Unmarshal(topicsJSON, &r.Topics); err != nil {
		return nil, fmt.Errorf("unmarshal topics: %w", err)
	}

	return &r, nil
}

func scanRepositories(rows pgx.Rows) ([]model.Repository, error) {
	var repos []model.Repository
	for rows.Next() {
		var r model.Repository
		var topicsJSON []byte

		err := rows.Scan(
			&r.ID, &r.FullName, &r.Owner, &r.Name, &r.Description,
			&r.Language, &r.Stars, &topicsJSON, &r.Readme,
			&r.Embedding, &r.EmbeddingStatus, &r.RetryCount, &r.LastAttemptAt,
			&r.LastActivityAt, &r.PushedAt,
			&r.CreatedAt, &r.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}

		if err := json.Unmarshal(topicsJSON, &r.Topics); err != nil {
			return nil, fmt.Errorf("unmarshal topics: %w", err)
		}

		repos = append(repos, r)
	}
	return repos, rows.Err()
}

// --- CacheStore ---

// CacheStore 处理 Redis 缓存
type CacheStore struct {
	client redisClient
	cfg    config.CacheConfig
}

type redisClient interface {
	Get(ctx context.Context, key string) (string, error)
	Set(ctx context.Context, key string, value string, ttl time.Duration) error
	Del(ctx context.Context, keys ...string) error
}

func NewCacheStore(ctx context.Context, cfg config.RedisConfig, cacheCfg config.CacheConfig) (*CacheStore, error) {
	_ = ctx
	return &CacheStore{cfg: cacheCfg}, nil
}

func (c *CacheStore) GetRepo(ctx context.Context, fullName string) (*model.Repository, error) {
	_ = ctx; _ = fullName
	return nil, nil
}

func (c *CacheStore) SetRepo(ctx context.Context, repo *model.Repository) error {
	_ = ctx; _ = repo
	return nil
}

func (c *CacheStore) GetRecommendation(ctx context.Context, fullName string, limit int) ([]model.SimilarRepository, error) {
	_ = ctx; _ = fullName; _ = limit
	return nil, nil
}

func (c *CacheStore) SetRecommendation(ctx context.Context, fullName string, limit int, recs []model.SimilarRepository) error {
	_ = ctx; _ = fullName; _ = limit; _ = recs
	return nil
}

func (c *CacheStore) GetEcosystem(ctx context.Context, fullName string) (*model.Ecosystem, error) {
	_ = ctx; _ = fullName
	return nil, nil
}

func (c *CacheStore) SetEcosystem(ctx context.Context, fullName string, eco *model.Ecosystem) error {
	_ = ctx; _ = fullName; _ = eco
	return nil
}
