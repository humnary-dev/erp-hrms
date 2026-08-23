// Command hrms-backend is the MOD-01 HRM Workforce API server entrypoint.
package main

import (
	"github.com/gogf/gf/v2/os/gctx"

	_ "github.com/gogf/gf/contrib/drivers/pgsql/v2" // registers the "pgsql" gdb driver

	"github.com/factoryhrms/hrms-backend/internal/cmd"
)

func main() {
	cmd.Main.Run(gctx.New())
}
