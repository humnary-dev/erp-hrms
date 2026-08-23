// Command seed loads manifest/sql/seed/dev_seed.sql into the configured DB. Dev-only convenience —
// never point this at staging/prod. Run from the repo root: `go run ./hack/seed`.
package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "github.com/lib/pq"
)

const seedFile = "manifest/sql/seed/dev_seed.sql"

func main() {
	if env := os.Getenv("APP_ENV"); env == "staging" || env == "prod" || env == "production" {
		log.Fatalf("refusing to run dev seed data against APP_ENV=%s", env)
	}

	sqlBytes, err := os.ReadFile(seedFile)
	if err != nil {
		log.Fatalf("read %s: %v", seedFile, err)
	}

	db, err := sql.Open("postgres", dsn())
	if err != nil {
		log.Fatalf("open db: %v", err)
	}
	defer db.Close()

	if _, err := db.Exec(string(sqlBytes)); err != nil {
		log.Fatalf("apply seed: %v", err)
	}
	fmt.Println("seed applied")
}

func dsn() string {
	return fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=%s",
		getenv("DB_USER", "hrms"),
		getenv("DB_PASSWORD", "hrms_dev_password"),
		getenv("DB_HOST", "localhost"),
		getenv("DB_PORT", "5432"),
		getenv("DB_NAME", "hrms_workforce"),
		getenv("DB_SSLMODE", "disable"),
	)
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
