package crypto

import (
	"context"
	"encoding/base64"
	"fmt"
	"os"
	"sync"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/kms"
)

// DevStaticDEKBase64 is the shared APP_ENV=dev AES-256 DEK: base64 of the 32-byte string
// "hrms-local-dev-static-dek-key-01". Every local dev process must use the same value so PII
// stays decryptable across app restarts (LocalStack KMS is not used in dev).
const DevStaticDEKBase64 = "aHJtcy1sb2NhbC1kZXYtc3RhdGljLWRlay1rZXktMDE="

// KMSDataKeyProvider unwraps a pre-generated, KMS-wrapped Data-Encryption-Key on first use and
// caches the plaintext result for the life of the process. In APP_ENV=dev it instead treats
// KMS_WRAPPED_DEK as a base64-encoded raw 32-byte AES key with no KMS call.
type KMSDataKeyProvider struct {
	client        *kms.Client
	keyAlias      string
	wrappedDEKB64 string
	devStatic     bool

	mu        sync.Mutex
	plaintext []byte
}

func isDevEnv() bool {
	env := os.Getenv("APP_ENV")
	return env == "dev" || env == ""
}

// NewKMSDataKeyProvider builds a client against endpoint (empty = default AWS KMS endpoint
// resolution; set for LocalStack/dev). For APP_ENV=dev, no KMS client is created — the wrapped
// value must be a base64-encoded raw 32-byte AES-256 key (see DevStaticDEKBase64 / .env.example).
func NewKMSDataKeyProvider(ctx context.Context, endpoint, region, keyAlias, wrappedDEKBase64 string) (*KMSDataKeyProvider, error) {
	if wrappedDEKBase64 == "" {
		return nil, fmt.Errorf("crypto: KMS_WRAPPED_DEK is not set — copy the value from .env.example for local dev, or run `go run ./hack/kms-bootstrap` for a KMS-wrapped key in staging/prod")
	}

	if isDevEnv() {
		blob, err := base64.StdEncoding.DecodeString(wrappedDEKBase64)
		if err != nil {
			return nil, fmt.Errorf("crypto: decode wrapped DEK: %w", err)
		}
		if len(blob) != 32 {
			return nil, fmt.Errorf("crypto: APP_ENV=dev requires KMS_WRAPPED_DEK to be a base64-encoded raw 32-byte AES key (decoded to %d bytes) — use the value from .env.example or run `go run ./hack/kms-bootstrap --dev-static`", len(blob))
		}
		return &KMSDataKeyProvider{
			keyAlias:      keyAlias,
			wrappedDEKB64: wrappedDEKBase64,
			devStatic:     true,
		}, nil
	}

	// Disable EC2 IMDS metadata fetching globally for AWS SDK v2 in local/non-EC2 environments
	// so the SDK never hangs or times out connecting to 169.254.169.254:80.
	_ = os.Setenv("AWS_EC2_METADATA_DISABLED", "true")

	optFns := []func(*awsconfig.LoadOptions) error{}
	if region != "" {
		optFns = append(optFns, awsconfig.WithRegion(region))
	}

	accessKey := os.Getenv("AWS_ACCESS_KEY_ID")
	if accessKey == "" {
		accessKey = "test"
	}
	secretKey := os.Getenv("AWS_SECRET_ACCESS_KEY")
	if secretKey == "" {
		secretKey = "test"
	}
	optFns = append(optFns, awsconfig.WithCredentialsProvider(
		credentials.NewStaticCredentialsProvider(accessKey, secretKey, ""),
	))

	cfg, err := awsconfig.LoadDefaultConfig(ctx, optFns...)
	if err != nil {
		return nil, fmt.Errorf("crypto: load AWS config: %w", err)
	}

	client := kms.NewFromConfig(cfg, func(o *kms.Options) {
		if endpoint != "" {
			o.BaseEndpoint = aws.String(endpoint)
		}
	})

	return &KMSDataKeyProvider{
		client:        client,
		keyAlias:      keyAlias,
		wrappedDEKB64: wrappedDEKBase64,
	}, nil
}

func (p *KMSDataKeyProvider) DataKey(ctx context.Context) ([]byte, error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	if p.plaintext != nil {
		return p.plaintext, nil
	}

	blob, err := base64.StdEncoding.DecodeString(p.wrappedDEKB64)
	if err != nil {
		return nil, fmt.Errorf("crypto: decode wrapped DEK: %w", err)
	}

	if p.devStatic {
		if len(blob) != 32 {
			return nil, fmt.Errorf("crypto: APP_ENV=dev requires KMS_WRAPPED_DEK to be a base64-encoded raw 32-byte AES key (decoded to %d bytes)", len(blob))
		}
		p.plaintext = blob
		return p.plaintext, nil
	}

	out, err := p.client.Decrypt(ctx, &kms.DecryptInput{
		CiphertextBlob: blob,
		KeyId:          aws.String(p.keyAlias),
	})
	if err != nil {
		return nil, fmt.Errorf("crypto: KMS unwrap of DEK failed (run `go run ./hack/kms-bootstrap` against real AWS KMS and update KMS_WRAPPED_DEK): %w", err)
	}
	if len(out.Plaintext) != 32 {
		return nil, fmt.Errorf("crypto: unwrapped DEK is %d bytes, want 32 (AES-256)", len(out.Plaintext))
	}

	p.plaintext = out.Plaintext
	return p.plaintext, nil
}
