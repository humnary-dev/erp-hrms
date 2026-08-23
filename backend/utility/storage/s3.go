// Package storage is the file-storage abstraction for documents (§3.6) and disciplinary scans
// (§3.7): an S3-compatible client with server-side encryption at rest, presigned download URLs
// capped at the §8-mandated 30-second expiry, and a SHA-256 hash computed on every upload for
// `file_hash` integrity checking. Nothing above this package (Phase 3's document/disciplinary
// services, eventually Phase 4's upload/download controllers) talks to minio-go directly.
package storage

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"net/url"
	"strings"
	"time"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"github.com/minio/minio-go/v7/pkg/encrypt"
)

type Client struct {
	mc            *minio.Client
	bucket        string
	presignExpiry time.Duration
}

type Config struct {
	Endpoint        string
	Region          string
	Bucket          string
	AccessKeyID     string
	SecretAccessKey string
	UseSSL          bool
	PresignExpiry   time.Duration // must be 30s per §8; New rejects anything larger
}

// MaxPresignExpiry is the hard ceiling §8's security checklist sets for signed document/scan
// download URLs. Config.PresignExpiry over this is a configuration bug, not a runtime choice — New
// refuses to start rather than silently issuing longer-lived URLs.
const MaxPresignExpiry = 30 * time.Second

func New(cfg Config) (*Client, error) {
	if cfg.PresignExpiry <= 0 {
		cfg.PresignExpiry = MaxPresignExpiry
	}
	if cfg.PresignExpiry > MaxPresignExpiry {
		return nil, fmt.Errorf("storage: presign expiry %s exceeds the §8-mandated %s ceiling", cfg.PresignExpiry, MaxPresignExpiry)
	}

	// cfg.Endpoint follows the same "scheme://host:port" style KMS_ENDPOINT uses for the AWS SDK
	// (see internal/boot/infra.go), but minio-go's New wants a bare host[:port] and derives the
	// scheme from Secure instead — strip it here rather than making every caller remember to.
	endpoint := strings.TrimPrefix(strings.TrimPrefix(cfg.Endpoint, "https://"), "http://")

	mc, err := minio.New(endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(cfg.AccessKeyID, cfg.SecretAccessKey, ""),
		Secure: cfg.UseSSL,
		Region: cfg.Region,
	})
	if err != nil {
		return nil, fmt.Errorf("storage: init minio client: %w", err)
	}

	return &Client{mc: mc, bucket: cfg.Bucket, presignExpiry: cfg.PresignExpiry}, nil
}

// UploadResult is what every caller needs to persist alongside the object: where it landed, its
// integrity hash, and its size — employee_documents.file_url/file_hash and the disciplinary-scan
// equivalent are populated directly from this.
type UploadResult struct {
	Key      string
	FileHash string // SHA-256 hex digest of the uploaded bytes
	Size     int64
}

// Upload streams content to key under the configured bucket with server-side encryption (SSE-S3)
// and computes its SHA-256 hash in the same pass — no second read of the object required.
func (c *Client) Upload(ctx context.Context, key string, content io.Reader, size int64, contentType string) (UploadResult, error) {
	hasher := sha256.New()
	tee := io.TeeReader(content, hasher)

	info, err := c.mc.PutObject(ctx, c.bucket, key, tee, size, minio.PutObjectOptions{
		ContentType:          contentType,
		ServerSideEncryption: encrypt.NewSSE(),
	})
	if err != nil {
		return UploadResult{}, fmt.Errorf("storage: upload %s: %w", key, err)
	}

	return UploadResult{
		Key:      key,
		FileHash: hex.EncodeToString(hasher.Sum(nil)),
		Size:     info.Size,
	}, nil
}

// Download streams an object's raw bytes back — for server-side processing that needs the actual
// content (e.g. utility/pdfconvert feeding a template's original .doc/.odt into LibreOffice),
// unlike PresignedDownloadURL below which is for handing an end user a direct browser link.
// Callers must Close() the returned reader.
func (c *Client) Download(ctx context.Context, key string) (io.ReadCloser, error) {
	obj, err := c.mc.GetObject(ctx, c.bucket, key, minio.GetObjectOptions{})
	if err != nil {
		return nil, fmt.Errorf("storage: download %s: %w", key, err)
	}
	return obj, nil
}

// PresignedDownloadURL returns a GET URL valid for the configured expiry (≤30s, §8). Callers must
// generate one per download request rather than caching it — that's the whole point of the short
// expiry.
func (c *Client) PresignedDownloadURL(ctx context.Context, key string) (string, error) {
	u, err := c.mc.PresignedGetObject(ctx, c.bucket, key, c.presignExpiry, url.Values{})
	if err != nil {
		return "", fmt.Errorf("storage: presign %s: %w", key, err)
	}
	return u.String(), nil
}

// defaultClient backs the package-level convenience functions below, wired once at boot (see
// internal/boot) so Phase 3/4 call sites use storage.Upload(...)/storage.PresignedDownloadURL(...)
// directly instead of threading a *Client through every service.
var defaultClient *Client

func Init(c *Client) {
	defaultClient = c
}

func Upload(ctx context.Context, key string, content io.Reader, size int64, contentType string) (UploadResult, error) {
	return defaultClient.Upload(ctx, key, content, size, contentType)
}

func PresignedDownloadURL(ctx context.Context, key string) (string, error) {
	return defaultClient.PresignedDownloadURL(ctx, key)
}

func Download(ctx context.Context, key string) (io.ReadCloser, error) {
	return defaultClient.Download(ctx, key)
}
