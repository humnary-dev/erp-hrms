// Command kms-bootstrap is the one-time-per-environment step utility/crypto/kms_provider.go's doc
// comment describes: create a KMS key (idempotent — reuses an existing alias if already bootstrapped
// once), generate an AES-256 data key under it, and print the base64 CiphertextBlob to set as
// KMS_WRAPPED_DEK. The corresponding plaintext DEK is discarded here, never printed or persisted —
// only the app process ever unwraps it, and only via a live KMS call.
//
// Local dev: `docker compose up -d localstack && go run ./hack/kms-bootstrap`, then copy the
// printed value into .env's KMS_WRAPPED_DEK.
package main

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"log"
	"os"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/kms"
	"github.com/aws/aws-sdk-go-v2/service/kms/types"
)

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	ctx := context.Background()

	endpoint := getenv("KMS_ENDPOINT", "http://localhost:4566")
	region := getenv("KMS_REGION", "us-east-1")
	alias := getenv("KMS_KEY_ALIAS", "alias/hrms-dev")

	cfg, err := awsconfig.LoadDefaultConfig(ctx, awsconfig.WithRegion(region))
	if err != nil {
		log.Fatalf("load AWS config: %v", err)
	}
	client := kms.NewFromConfig(cfg, func(o *kms.Options) {
		o.BaseEndpoint = aws.String(endpoint)
	})

	keyID, err := findOrCreateKey(ctx, client, alias)
	if err != nil {
		log.Fatalf("find/create KMS key %s: %v", alias, err)
	}

	dataKey, err := client.GenerateDataKey(ctx, &kms.GenerateDataKeyInput{
		KeyId:   aws.String(keyID),
		KeySpec: types.DataKeySpecAes256,
	})
	if err != nil {
		log.Fatalf("generate data key: %v", err)
	}

	fmt.Println("KMS_WRAPPED_DEK=" + base64.StdEncoding.EncodeToString(dataKey.CiphertextBlob))
}

func findOrCreateKey(ctx context.Context, client *kms.Client, alias string) (string, error) {
	describeOut, err := client.DescribeKey(ctx, &kms.DescribeKeyInput{KeyId: aws.String(alias)})
	if err == nil {
		return aws.ToString(describeOut.KeyMetadata.KeyId), nil
	}
	var notFound *types.NotFoundException
	if !errors.As(err, &notFound) {
		return "", err
	}

	createOut, err := client.CreateKey(ctx, &kms.CreateKeyInput{
		Description: aws.String("HRMS Workforce module — PII field envelope encryption (dev)"),
		KeyUsage:    types.KeyUsageTypeEncryptDecrypt,
		KeySpec:     types.KeySpecSymmetricDefault,
	})
	if err != nil {
		return "", fmt.Errorf("create key: %w", err)
	}
	keyID := aws.ToString(createOut.KeyMetadata.KeyId)

	if _, err := client.CreateAlias(ctx, &kms.CreateAliasInput{
		AliasName:   aws.String(alias),
		TargetKeyId: aws.String(keyID),
	}); err != nil {
		return "", fmt.Errorf("create alias %s: %w", alias, err)
	}
	return keyID, nil
}
