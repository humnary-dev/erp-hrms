// Command seed-photos uploads synthetic solid-color PNG avatars for most seeded employees and
// sets employees.photo_url to the resulting object keys. Dev-only — never point this at
// staging/prod.
//
// Separate from hack/seed so plain DB seeding stays fast and does not require MinIO. Run after
// seed (and after MinIO is up): from backend/,
//
//	set -a && source .env && set +a && go run ./hack/seed-photos
//
// photo_url is in consts.EncryptedFields, so updates go through dbkit.Model (encrypt-on-write) —
// a raw SQL UPDATE of the object key would land as plaintext and break decrypt-on-read the same
// way seeded national_id/mobile_primary used to. Object keys follow UploadPhoto's convention
// (tenants/{tenant}/employees/{id}/photo/{uuid}-mock.png). Every 5th employee is left without a
// photo so list UI can exercise both the real-avatar and initials-fallback paths.
package main

import (
	"bytes"
	"context"
	"fmt"
	"hash/fnv"
	"image"
	"image/color"
	"image/png"
	"log"
	"os"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gctx"
	"github.com/google/uuid"

	_ "github.com/gogf/gf/contrib/drivers/pgsql/v2"

	"github.com/factoryhrms/hrms-backend/internal/boot"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

const (
	mockFilename   = "mock.png"
	mockSidePx     = 64
	skipEveryNth   = 5 // leave every Nth employee without a photo
	contentTypePNG = "image/png"
)

type empRow struct {
	id       string
	tenantID string
}

func main() {
	if env := os.Getenv("APP_ENV"); env == "staging" || env == "prod" || env == "production" {
		log.Fatalf("refusing to seed mock photos against APP_ENV=%s", env)
	}

	ctx := gctx.New()
	boot.InitConfig()
	boot.InitInfra(ctx)

	tenantRows, err := g.DB().Model("tenants").Ctx(ctx).Fields("id").All()
	if err != nil {
		log.Fatalf("list tenants: %v", err)
	}

	uploaded, skipped := 0, 0
	for _, tenantRow := range tenantRows {
		tenantID := tenantRow["id"].String()
		var employees []empRow
		err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
			rows, err := dbkit.Model(ctx, "employees").
				Fields("id", "tenant_id").
				OrderAsc("emp_code").
				All()
			if err != nil {
				return err
			}
			employees = make([]empRow, 0, len(rows))
			for _, row := range rows {
				employees = append(employees, empRow{
					id:       row["id"].String(),
					tenantID: row["tenant_id"].String(),
				})
			}
			return nil
		})
		if err != nil {
			log.Fatalf("tenant=%s list employees: %v", tenantID, err)
		}

		for i, emp := range employees {
			if (i+1)%skipEveryNth == 0 {
				if err := clearPhoto(ctx, emp); err != nil {
					log.Fatalf("tenant=%s employee=%s clear photo: %v", emp.tenantID, emp.id, err)
				}
				skipped++
				continue
			}
			if err := seedPhoto(ctx, emp); err != nil {
				log.Fatalf("tenant=%s employee=%s seed photo: %v", emp.tenantID, emp.id, err)
			}
			uploaded++
		}
	}

	fmt.Printf("seed-photos done: uploaded=%d skipped_no_photo=%d\n", uploaded, skipped)
}

func seedPhoto(ctx context.Context, emp empRow) error {
	pngBytes, err := solidPNG(colorForID(emp.id))
	if err != nil {
		return fmt.Errorf("encode png: %w", err)
	}

	objectKey := fmt.Sprintf("tenants/%s/employees/%s/photo/%s-%s",
		emp.tenantID, emp.id, uuid.NewString(), mockFilename)

	// Upload outside the DB transaction — MinIO I/O must not hold a tenant-scoped tx open.
	if _, err := storage.Upload(ctx, objectKey, bytes.NewReader(pngBytes), int64(len(pngBytes)), contentTypePNG); err != nil {
		return fmt.Errorf("upload: %w", err)
	}

	return dbkit.TransactionAsRole(ctx, emp.tenantID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "employees").Where("id", emp.id).Data(g.Map{
			"photo_url": objectKey,
		}).Update()
		if err != nil {
			return fmt.Errorf("set photo_url: %w", err)
		}
		return nil
	})
}

func clearPhoto(ctx context.Context, emp empRow) error {
	return dbkit.TransactionAsRole(ctx, emp.tenantID, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "employees").Where("id", emp.id).Data(g.Map{
			"photo_url": nil,
		}).Update()
		return err
	})
}

func colorForID(id string) color.RGBA {
	h := fnv.New32a()
	_, _ = h.Write([]byte(id))
	v := h.Sum32()
	// Keep channels mid-range so squares stay visually distinct on light/dark list backgrounds.
	return color.RGBA{
		R: uint8(70 + (v % 160)),
		G: uint8(70 + ((v >> 8) % 160)),
		B: uint8(70 + ((v >> 16) % 160)),
		A: 255,
	}
}

func solidPNG(c color.RGBA) ([]byte, error) {
	img := image.NewRGBA(image.Rect(0, 0, mockSidePx, mockSidePx))
	for y := 0; y < mockSidePx; y++ {
		for x := 0; x < mockSidePx; x++ {
			img.SetRGBA(x, y, c)
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
