// Package testutil is the shared harness Phase 7's integration/E2E/load tests use to run against a
// real Postgres, a static dev DEK (same as APP_ENV=dev), localstack-emulated S3, and a real Redis —
// the same Phase 2 infra stack internal/boot.InitInfra wires up for the actual server, just pointed
// at disposable testcontainers instead of docker-compose's long-lived dev containers.
package testutil

import (
	"context"
	"database/sql"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"

	"github.com/golang-migrate/migrate/v4"
	migpg "github.com/golang-migrate/migrate/v4/database/postgres"
	_ "github.com/golang-migrate/migrate/v4/source/file"
	_ "github.com/lib/pq"
	"github.com/minio/minio-go/v7"
	miniocreds "github.com/minio/minio-go/v7/pkg/credentials"

	"github.com/gogf/gf/v2/os/gctx"

	_ "github.com/gogf/gf/contrib/drivers/pgsql/v2" // registers the "pgsql" gdb driver g.DB() needs

	tc "github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/modules/localstack"
	tcpostgres "github.com/testcontainers/testcontainers-go/modules/postgres"
	tcredis "github.com/testcontainers/testcontainers-go/modules/redis"
	"github.com/testcontainers/testcontainers-go/wait"

	"github.com/factoryhrms/hrms-backend/internal/boot"
	"github.com/factoryhrms/hrms-backend/utility/crypto"
)

const (
	dbUser        = "hrms_test" // testcontainers' POSTGRES_USER — a Postgres superuser in a fresh container, used only to run migrations
	dbPassword    = "hrms_test_password"
	dbName        = "hrms_workforce_test"
	appDBUser     = "hrms_app_test" // non-superuser role the app itself connects as — see createAppRole's doc comment for why this matters
	appDBPassword = "hrms_app_test_password"
	s3Bucket      = "hrms-test-documents"
	kmsAlias      = "alias/hrms-test"
	jwtSecret     = "test_only_secret_never_use_in_prod"
)

var (
	once     sync.Once
	setupErr error
)

// Setup boots the shared test infra exactly once per test binary and returns a base context ready
// for gctx-based calls. Call it at the top of any test that exercises code reaching real
// Postgres/KMS/S3/Redis — i.e. anything below the HTTP/service layer that isn't a pure unit test.
func Setup(tb testing.TB) context.Context {
	tb.Helper()
	once.Do(func() {
		setupErr = setupOnce(context.Background())
	})
	if setupErr != nil {
		tb.Fatalf("testutil: infra setup failed: %v", setupErr)
	}
	return gctx.New()
}

// repoRoot resolves backend/ from this file's own location so tests work regardless of which
// package directory `go test` sets as cwd — boot.InitConfig reads manifest/config/config.yaml as a
// path relative to cwd, so every test process needs cwd == backend/ before calling it, same as the
// real server (always launched with backend/ as its working directory).
func repoRoot() (string, error) {
	_, thisFile, _, ok := runtime.Caller(0)
	if !ok {
		return "", fmt.Errorf("resolve testutil.go's own path")
	}
	return filepath.Abs(filepath.Join(filepath.Dir(thisFile), "..", ".."))
}

func setupOnce(ctx context.Context) error {
	root, err := repoRoot()
	if err != nil {
		return err
	}
	if err := os.Chdir(root); err != nil {
		return fmt.Errorf("chdir to repo root %s: %w", root, err)
	}

	pgHost, pgPort, err := startPostgres(ctx)
	if err != nil {
		return fmt.Errorf("start postgres container: %w", err)
	}
	if err := runMigrations(pgHost, pgPort); err != nil {
		return fmt.Errorf("run migrations: %w", err)
	}
	if err := createAppRole(pgHost, pgPort); err != nil {
		return fmt.Errorf("create non-superuser app role: %w", err)
	}

	lsEndpoint, err := startLocalstack(ctx)
	if err != nil {
		return fmt.Errorf("start localstack container: %w", err)
	}
	if err := createBucket(lsEndpoint); err != nil {
		return fmt.Errorf("create S3 bucket: %w", err)
	}

	redisAddr, err := startRedis(ctx)
	if err != nil {
		return fmt.Errorf("start redis container: %w", err)
	}

	setEnv(map[string]string{
		"APP_ENV":               "dev",
		"APP_PORT":              "0",
		"DB_HOST":               pgHost,
		"DB_PORT":               pgPort,
		"DB_USER":               appDBUser,
		"DB_PASSWORD":           appDBPassword,
		"DB_NAME":               dbName,
		"DB_SSLMODE":            "disable",
		"DB_DEBUG":              "false",
		"LOG_LEVEL":             "error",
		"JWT_SECRET":            jwtSecret,
		"KMS_ENDPOINT":          lsEndpoint,
		"KMS_REGION":            "us-east-1",
		"KMS_KEY_ALIAS":         kmsAlias,
		"KMS_WRAPPED_DEK":       crypto.DevStaticDEKBase64,
		"S3_ENDPOINT":           lsEndpoint,
		"S3_REGION":             "us-east-1",
		"S3_BUCKET":             s3Bucket,
		"S3_ACCESS_KEY_ID":      "test",
		"S3_SECRET_ACCESS_KEY":  "test",
		"S3_USE_SSL":            "false",
		"NATS_URL":              "nats://127.0.0.1:1", // unreachable on purpose — nothing Setup's callers exercise needs it (outbox.Publish only inserts a row; the relay itself is out of scope here)
		"REDIS_ADDR":            redisAddr,
	})

	boot.InitConfig()
	boot.InitInfra(ctx)
	return nil
}

func setEnv(vars map[string]string) {
	for k, v := range vars {
		os.Setenv(k, v)
	}
}

func startPostgres(ctx context.Context) (host, port string, err error) {
	c, err := tcpostgres.Run(ctx, "postgres:16-alpine",
		tcpostgres.WithDatabase(dbName),
		tcpostgres.WithUsername(dbUser),
		tcpostgres.WithPassword(dbPassword),
		tcpostgres.BasicWaitStrategies(),
	)
	if err != nil {
		return "", "", err
	}
	h, err := c.Host(ctx)
	if err != nil {
		return "", "", err
	}
	p, err := c.MappedPort(ctx, "5432/tcp")
	if err != nil {
		return "", "", err
	}
	return h, p.Port(), nil
}

func runMigrations(host, port string) error {
	dsn := fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=disable", dbUser, dbPassword, host, port, dbName)
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return err
	}
	defer db.Close()

	driver, err := migpg.WithInstance(db, &migpg.Config{})
	if err != nil {
		return fmt.Errorf("postgres migrate driver: %w", err)
	}
	m, err := migrate.NewWithDatabaseInstance("file://manifest/sql/migrations", "postgres", driver)
	if err != nil {
		return fmt.Errorf("migrate init: %w", err)
	}
	if err := m.Up(); err != nil && err != migrate.ErrNoChange {
		return fmt.Errorf("migrate up: %w", err)
	}
	return nil
}

// createAppRole creates the non-superuser role the app itself connects as. Migration 000020's own
// doc comment is explicit about why this matters: FORCE ROW LEVEL SECURITY only forces RLS onto a
// non-superuser table owner — a Postgres superuser bypasses RLS unconditionally, FORCE or not. The
// testcontainers postgres module's POSTGRES_USER (dbUser/dbUser, used to run migrations above) is
// created as a superuser in a fresh container, exactly like docker-compose's local-dev `hrms` role —
// so connecting the app as that same role, the way docker-compose.yml's `app` and `migrate`
// services currently both do, would make every RLS policy a no-op and any cross-tenant-isolation
// test meaningless (it would "pass" only because nothing was ever actually gated). Granting a
// separate, ordinary role table privileges and connecting the app as *that* role instead is what
// migration 000020 says the real tenant-provisioning pipeline is supposed to do in production; this
// reproduces the same shape for tests. No sequences exist in this schema (every PK default is
// gen_random_uuid()), so table-level DML grants are sufficient.
func createAppRole(host, port string) error {
	dsn := fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=disable", dbUser, dbPassword, host, port, dbName)
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return err
	}
	defer db.Close()

	stmts := []string{
		fmt.Sprintf(`CREATE ROLE %s LOGIN PASSWORD '%s'`, appDBUser, appDBPassword),
		fmt.Sprintf(`GRANT USAGE ON SCHEMA public TO %s`, appDBUser),
		fmt.Sprintf(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %s`, appDBUser),
	}
	for _, stmt := range stmts {
		if _, err := db.Exec(stmt); err != nil {
			return fmt.Errorf("exec %q: %w", stmt, err)
		}
	}
	return nil
}

func startLocalstack(ctx context.Context) (endpoint string, err error) {
	c, err := localstack.Run(ctx, "localstack/localstack:3",
		tc.WithEnv(map[string]string{"SERVICES": "kms,s3", "DEFAULT_REGION": "us-east-1"}),
		tc.WithWaitStrategy(wait.ForHTTP("/_localstack/health").WithPort("4566/tcp")),
	)
	if err != nil {
		return "", err
	}
	return c.PortEndpoint(ctx, "4566/tcp", "http")
}

func startRedis(ctx context.Context) (addr string, err error) {
	c, err := tcredis.Run(ctx, "redis:7-alpine")
	if err != nil {
		return "", err
	}
	h, err := c.Host(ctx)
	if err != nil {
		return "", err
	}
	p, err := c.MappedPort(ctx, "6379/tcp")
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s:%s", h, p.Port()), nil
}

func createBucket(endpoint string) error {
	trimmed := strings.TrimPrefix(strings.TrimPrefix(endpoint, "https://"), "http://")
	mc, err := minio.New(trimmed, &minio.Options{
		Creds:  miniocreds.NewStaticV4("test", "test", ""),
		Secure: false,
		Region: "us-east-1",
	})
	if err != nil {
		return err
	}
	ctx := context.Background()
	exists, err := mc.BucketExists(ctx, s3Bucket)
	if err != nil {
		return err
	}
	if exists {
		return nil
	}
	return mc.MakeBucket(ctx, s3Bucket, minio.MakeBucketOptions{Region: "us-east-1"})
}
