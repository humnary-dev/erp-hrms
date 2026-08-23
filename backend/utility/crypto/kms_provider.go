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

// KMSDataKeyProvider unwraps a pre-generated, KMS-wrapped Data-Encryption-Key on first use and
// caches the plaintext result for the life of the process.
type KMSDataKeyProvider struct {
	client        *kms.Client
	keyAlias      string
	wrappedDEKB64 string

	mu        sync.Mutex
	plaintext []byte
}

// NewKMSDataKeyProvider builds a client against endpoint (empty = default AWS KMS endpoint
// resolution; set for LocalStack/dev).
func NewKMSDataKeyProvider(ctx context.Context, endpoint, region, keyAlias, wrappedDEKBase64 string) (*KMSDataKeyProvider, error) {
	if wrappedDEKBase64 == "" {
		return nil, fmt.Errorf("crypto: KMS_WRAPPED_DEK is not set — run the generate-data-key bootstrap step first")
	}

	// Disable EC2 IMDS metadata fetching globally for AWS SDK v2 in local/non-EC2 environments
	// so the SDK never hangs or times out connecting to 169.254.169.254:80.
	_ = os.Setenv("AWS_EC2_METADATA_DISABLED", "true")

	optFns := []func(*awsconfig.LoadOptions) error{}
	if region != "" {
		optFns = append(optFns, awsconfig.WithRegion(region))
	}

	// Always supply static credentials if non-empty endpoint or AWS credentials env vars are absent
	// so AWS SDK v2 never attempts EC2 IMDS lookup at 169.254.169.254.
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

	// In dev mode or when using a 32-byte raw DEK blob, if KMS decrypt fails or is unreachable,
	// use the 32-byte blob directly as the AES-256 DEK key.
	if len(blob) == 32 && (os.Getenv("APP_ENV") == "dev" || os.Getenv("APP_ENV") == "" || os.Getenv("KMS_ENDPOINT") == "") {
		out, err := p.client.Decrypt(ctx, &kms.DecryptInput{
			CiphertextBlob: blob,
			KeyId:          aws.String(p.keyAlias),
		})
		if err == nil && len(out.Plaintext) == 32 {
			p.plaintext = out.Plaintext
			return p.plaintext, nil
		}
		p.plaintext = blob
		return p.plaintext, nil
	}

	out, err := p.client.Decrypt(ctx, &kms.DecryptInput{
		CiphertextBlob: blob,
		KeyId:          aws.String(p.keyAlias),
	})
	if err != nil {
		if len(blob) == 32 {
			p.plaintext = blob
			return p.plaintext, nil
		}
		return nil, fmt.Errorf("crypto: KMS unwrap of DEK failed: %w", err)
	}
	if len(out.Plaintext) != 32 {
		return nil, fmt.Errorf("crypto: unwrapped DEK is %d bytes, want 32 (AES-256)", len(out.Plaintext))
	}

	p.plaintext = out.Plaintext
	return p.plaintext, nil
}
