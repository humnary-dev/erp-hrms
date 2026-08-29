package crypto

import (
	"context"
	"encoding/base64"
	"os"
	"testing"
)

func TestKMSDataKeyProvider_DevStaticDEK(t *testing.T) {
	t.Setenv("APP_ENV", "dev")

	p, err := NewKMSDataKeyProvider(context.Background(), "", "us-east-1", "alias/hrms-dev", DevStaticDEKBase64)
	if err != nil {
		t.Fatalf("NewKMSDataKeyProvider: %v", err)
	}
	if p.client != nil {
		t.Fatal("dev provider should not create a KMS client")
	}

	key, err := p.DataKey(context.Background())
	if err != nil {
		t.Fatalf("DataKey: %v", err)
	}
	if len(key) != 32 {
		t.Fatalf("got %d-byte key, want 32", len(key))
	}
	want := []byte("hrms-local-dev-static-dek-key-01")
	if string(key) != string(want) {
		t.Fatalf("unexpected key material")
	}

	key2, err := p.DataKey(context.Background())
	if err != nil {
		t.Fatalf("DataKey second call: %v", err)
	}
	if string(key2) != string(key) {
		t.Fatal("expected cached key on second call")
	}
}

func TestKMSDataKeyProvider_DevRejectsKMSCiphertextBlob(t *testing.T) {
	t.Setenv("APP_ENV", "dev")

	// A typical KMS CiphertextBlob is longer than 32 bytes.
	wrapped := base64.StdEncoding.EncodeToString(make([]byte, 64))

	_, err := NewKMSDataKeyProvider(context.Background(), "http://localhost:4566", "us-east-1", "alias/hrms-dev", wrapped)
	if err == nil {
		t.Fatal("expected error for non-32-byte wrapped DEK in dev")
	}
}

func TestKMSDataKeyProvider_DevRequiresWrappedDEK(t *testing.T) {
	t.Setenv("APP_ENV", "dev")

	_, err := NewKMSDataKeyProvider(context.Background(), "", "us-east-1", "alias/hrms-dev", "")
	if err == nil {
		t.Fatal("expected error for empty KMS_WRAPPED_DEK")
	}
}

func TestIsDevEnv(t *testing.T) {
	tests := []struct {
		appEnv string
		want   bool
	}{
		{"dev", true},
		{"", true},
		{"staging", false},
		{"prod", false},
	}
	for _, tc := range tests {
		t.Run("APP_ENV="+tc.appEnv, func(t *testing.T) {
			if tc.appEnv == "" {
				os.Unsetenv("APP_ENV")
			} else {
				t.Setenv("APP_ENV", tc.appEnv)
			}
			if got := isDevEnv(); got != tc.want {
				t.Fatalf("isDevEnv() = %v, want %v", got, tc.want)
			}
		})
	}
}
