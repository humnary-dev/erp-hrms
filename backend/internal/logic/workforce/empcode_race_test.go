// External test package (not `package workforce`): internal/testutil transitively imports
// internal/cmd, which blank-imports internal/logic/workforce to register its service
// implementations — a white-box test file living inside package workforce would make that an
// import cycle. Every identifier this file needs (Generate, GeneratedCode) is already exported.
package workforce_test

import (
	"context"
	"sync"
	"testing"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	workforce "github.com/factoryhrms/hrms-backend/internal/logic/workforce"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/testutil"
)

// TestGenerateConcurrentRace is §9's "concurrent-creation race tests (spin N goroutines against the
// same counter, assert no duplicate/skipped numbers)": N goroutines all racing to Generate a code
// for the same tenant (default scheme, PREFIX_GLOBAL_NUMBER, shares one counter row) must produce N
// distinct, gap-free sequence numbers — proving empcode.go's doc-comment claim that
// employee_code_counters' row lock (SELECT ... FOR UPDATE inside dbkit.Transaction) actually
// serializes concurrent callers instead of just asserting that it does.
func TestGenerateConcurrentRace(t *testing.T) {
	ctx := testutil.Setup(t)
	tenant := testutil.NewTenant(t, ctx)

	const n = 50
	var (
		wg      sync.WaitGroup
		mu      sync.Mutex
		seqNos  = make([]int, 0, n)
		empCode = make([]string, 0, n)
		errs    []error
	)

	for i := 0; i < n; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			goroutineCtx := reqctx.WithTenantID(ctx, tenant.ID)
			var gen workforce.GeneratedCode
			err := dbkit.Transaction(goroutineCtx, func(ctx context.Context) error {
				var genErr error
				gen, genErr = workforce.Generate(ctx, "")
				return genErr
			})
			mu.Lock()
			defer mu.Unlock()
			if err != nil {
				errs = append(errs, err)
				return
			}
			seqNos = append(seqNos, gen.SeqNo)
			empCode = append(empCode, gen.EmpCode)
		}()
	}
	wg.Wait()

	for _, err := range errs {
		t.Errorf("Generate returned error: %v", err)
	}
	if len(seqNos) != n {
		t.Fatalf("expected %d successful generations, got %d (errors: %d)", n, len(seqNos), len(errs))
	}

	seen := make(map[int]bool, n)
	codesSeen := make(map[string]bool, n)
	for i, seq := range seqNos {
		if seen[seq] {
			t.Errorf("duplicate seq_no %d generated", seq)
		}
		seen[seq] = true
		if codesSeen[empCode[i]] {
			t.Errorf("duplicate emp_code %q generated", empCode[i])
		}
		codesSeen[empCode[i]] = true
	}
	// Gap-free: the set of seq numbers handed out must be exactly {1, ..., n} — no skipped values.
	for i := 1; i <= n; i++ {
		if !seen[i] {
			t.Errorf("seq_no %d was never generated — gap in sequence", i)
		}
	}
}
