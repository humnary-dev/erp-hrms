// Command dev-token mints a JWT that backend/internal/middleware.Auth will accept, for local
// dev/frontend work and manual testing against a real server — there is no `/auth/login` route in
// MOD-01's own API contract (see internal/middleware/auth.go's package doc comment), and
// middleware.GenerateAccessToken is exported specifically for "tests/tooling" like this to use.
//
// Run from the repo root: `go run ./hack/dev-token -role HR_ADMIN`
// Flags default to dev_seed.sql's tenant + HR_ADMIN user so the common case needs no flags at all.
package main

import (
	"flag"
	"fmt"
	"log"

	"github.com/gogf/gf/v2/os/gctx"

	"github.com/factoryhrms/hrms-backend/internal/boot"
	"github.com/factoryhrms/hrms-backend/internal/middleware"
)

func main() {
	tenantID := flag.String("tenant", "00000000-0000-0000-0000-000000000001", "tenant_id claim (dev_seed.sql's dev-factory tenant)")
	userID := flag.String("user", "00000000-0000-0000-0000-000000000101", "uid claim (dev_seed.sql's HR_ADMIN user)")
	role := flag.String("role", "HR_ADMIN", "role claim: HR_ADMIN, HR_OFFICER, PAYROLL_MANAGER, SUPERVISOR, PLANT_MANAGER, EMPLOYEE, SYSTEM_ADMIN")
	employeeID := flag.String("employee", "", "employee_id claim — required for SUPERVISOR/EMPLOYEE/PLANT_MANAGER scoped-read resolution, omit for HR/admin roles")
	flag.Parse()

	boot.InitConfig()

	token, err := middleware.GenerateAccessToken(gctx.New(), *userID, *tenantID, *role, *employeeID)
	if err != nil {
		log.Fatalf("mint token: %v", err)
	}
	fmt.Println(token)
}
