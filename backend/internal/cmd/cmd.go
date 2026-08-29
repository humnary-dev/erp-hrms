// Package cmd wires the HTTP server: middleware, route groups, and controller bindings. main.go
// only ever calls cmd.Main.Run — everything else is assembled here so the wiring is unit-testable
// and main.go stays a one-liner.
package cmd

import (
	"context"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/os/gcmd"
	"github.com/gogf/gf/v2/os/glog"

	"github.com/factoryhrms/hrms-backend/internal/boot"
	authCtrl "github.com/factoryhrms/hrms-backend/internal/controller/auth"
	rosterCtrl "github.com/factoryhrms/hrms-backend/internal/controller/roster"
	settingsCtrl "github.com/factoryhrms/hrms-backend/internal/controller/settings"
	systemCtrl "github.com/factoryhrms/hrms-backend/internal/controller/system"
	workforceCtrl "github.com/factoryhrms/hrms-backend/internal/controller/workforce"
	_ "github.com/factoryhrms/hrms-backend/internal/logic/auth"      // registers service.Auth()
	_ "github.com/factoryhrms/hrms-backend/internal/logic/roster"    // registers service.Roster()
	_ "github.com/factoryhrms/hrms-backend/internal/logic/settings"  // registers service.SettingsPolicy()
	_ "github.com/factoryhrms/hrms-backend/internal/logic/system"    // registers service.System()
	_ "github.com/factoryhrms/hrms-backend/internal/logic/workforce" // registers service.EmployeeRegistry() and friends
	"github.com/factoryhrms/hrms-backend/internal/middleware"
)

// BuildServer wires every route group onto g.Server() and returns it, unstarted — the one place
// route/middleware wiring happens, so Main and anything else that needs a real bound server (the
// Phase 7 integration-test harness, internal/testutil) can't drift from what actually serves
// traffic. Callers decide how to run it: Main blocks forever on s.Run(); tests call s.Start() (with
// server.address set to ":0" so it binds an ephemeral port) and shut it down when done.
func BuildServer() *ghttp.Server {
	s := g.Server()

	// Root-level, ungrouped — Kubernetes probes hit this directly, not under /api/v1.
	s.Group("/", func(group *ghttp.RouterGroup) {
		// Serializes each bound method's (res, err) return onto the HTTP response — without
		// this, GoFrame's object-bind routing invokes the handler but never writes its result.
		group.Middleware(ghttp.MiddlewareHandlerResponse)
		group.Bind(systemCtrl.NewV1())
	})

	// Login/refresh/logout — deliberately no Auth/RBAC middleware here (that's the whole point:
	// these are the pre-authentication endpoints that hand out the tokens Auth then validates).
	// TenantResolve still runs so its subdomain fallback can populate reqctx ahead of
	// internal/logic/auth's own tenant_slug-or-subdomain resolution — see that package's doc
	// comment.
	s.Group("/api/v1/auth", func(group *ghttp.RouterGroup) {
		group.Middleware(
			ghttp.MiddlewareHandlerResponse,
			middleware.TenantResolve,
		)
		group.Bind(authCtrl.NewV1())
	})

	// §4.1: all WORKFORCE domain endpoints live under this base URL. middleware.RBAC() is
	// attached group-wide rather than per-route — it reads r.Router.Method/r.Router.Uri off
	// whichever request actually came in and looks that exact pair up in
	// consts.RoutePermissions, so one instance correctly enforces every route's own allow-list
	// without needing a separate RBAC() call per route registration.
	s.Group("/api/v1/workforce", func(group *ghttp.RouterGroup) {
		group.Middleware(
			ghttp.MiddlewareHandlerResponse,
			middleware.TenantResolve,
			middleware.Auth,
			middleware.RBAC(),
			middleware.LicenseEnforce,
		)
		group.Bind(
			workforceCtrl.NewEmployeeRegistryController(),
			workforceCtrl.NewEmployeeCodeSettingsController(),
			workforceCtrl.NewPositionCompensationController(),
			workforceCtrl.NewDocumentsController(),
			workforceCtrl.NewDisciplinaryController(),
			workforceCtrl.NewTrainingController(),
			workforceCtrl.NewOrgStructureController(),
			workforceCtrl.NewAuditController(),
			workforceCtrl.NewPlantRegistrationController(),
			workforceCtrl.NewPlantPayrollCurrencyController(),
			workforceCtrl.NewPlantTransportationAllowanceController(),
			workforceCtrl.NewPlantChildTaxDependentController(),
			workforceCtrl.NewPlantNotificationRulesController(),
			workforceCtrl.NewUserSettingsController(),
			workforceCtrl.NewNotificationsController(),
			workforceCtrl.NewTemplatesController(),
			workforceCtrl.NewUserPreferencesController(),
			settingsCtrl.NewSettingsPolicyController(),
		)
	})

	// §4.1: all ROSTER domain endpoints (MOD-02) live under /api/v1/roster
	s.Group("/api/v1/roster", func(group *ghttp.RouterGroup) {
		group.Middleware(
			ghttp.MiddlewareHandlerResponse,
			middleware.TenantResolve,
			middleware.Auth,
			middleware.RBAC(),
			middleware.LicenseEnforce,
		)
		group.Bind(
			rosterCtrl.NewV1(),
		)
	})

	return s
}

var Main = gcmd.Command{
	Name:  "main",
	Usage: "main",
	Brief: "start the MOD-01 HRM Workforce API server",
	Func: func(ctx context.Context, parser *gcmd.Parser) (err error) {
		boot.InitConfig()
		glog.SetHandlers(middleware.PIIRedactHandler)
		boot.InitInfra(ctx)

		BuildServer().Run()
		return nil
	},
}
