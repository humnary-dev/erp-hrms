// Command hash-password prints a bcrypt hash for a plaintext password, to paste into a
// password_hash column (manifest/sql/seed/dev_seed.sql, or a real user-provisioning flow later).
// Never logs or persists the plaintext itself — same one-shot-tooling shape as hack/kms-bootstrap.
package main

import (
	"fmt"
	"os"

	"github.com/factoryhrms/hrms-backend/utility/authpw"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: go run ./hack/hash-password <plaintext>")
		os.Exit(1)
	}
	hash, err := authpw.Hash(os.Args[1])
	if err != nil {
		fmt.Fprintln(os.Stderr, "hash:", err)
		os.Exit(1)
	}
	fmt.Println(hash)
}
