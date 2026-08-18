package consts

// RoutePermissions is the declarative per-route allow-list the Phase 2 todo calls for: "matching
// §4.2's Auth Role column exactly ... rather than ad-hoc checks scattered in handlers". Keyed by
// "METHOD:pattern" using the same route pattern GoFrame registers (and so the same string
// internal/middleware.RBAC reads back off r.Router.Method/r.Router.Uri at request time) — copied
// straight from modules/MOD-01_HRM_Workforce.md §4.2, one row per table row.
//
// Where §4.2 lists a role with a qualifier — "PAYROLL_MGR (restricted fields)",
// "SUPERVISOR (own team)", "SUPERVISOR (own team, summary fields only)" — the role is still listed
// here (RBAC's job is only "can this role call this route at all"); the qualifier itself is
// enforced downstream by internal/dbkit's scoped-read decorators (row scope) and by the
// controller's response shaping (field restriction), neither of which RBAC can express.
//
// Phase 4 route registration must attach middleware.RBAC to every one of these patterns — see that
// file's doc comment for the wiring example. A route with no entry here is, by construction, closed
// (middleware.RBAC's default-deny), which is what "no accidental open endpoint" (§8) requires.
var RoutePermissions = map[string][]string{
	// Employee Registry
	"GET:/api/v1/workforce/employees":                           {RoleHRAdmin, RoleHROfficer, RolePayrollManager, RoleSystemAdmin},
	"POST:/api/v1/workforce/employees":                          {RoleHRAdmin, RoleHROfficer},
	"GET:/api/v1/workforce/employees/:id":                       {RoleHRAdmin, RoleHROfficer, RoleSupervisor},
	"PATCH:/api/v1/workforce/employees/:id":                     {RoleHRAdmin, RoleHROfficer},
	"POST:/api/v1/workforce/employees/:id/terminate":            {RoleHRAdmin},
	"POST:/api/v1/workforce/employees/:id/reinstate":            {RoleHRAdmin},
	"POST:/api/v1/workforce/employees/bulk-import":              {RoleHRAdmin},
	"GET:/api/v1/workforce/employees/bulk-import/:jobId":        {RoleHRAdmin},
	"GET:/api/v1/workforce/employees/duplicates":                {RoleHRAdmin},
	"POST:/api/v1/workforce/employees/duplicates/:id/resolve":   {RoleHRAdmin},
	"GET:/api/v1/workforce/employees/export":                    {RoleHRAdmin}, // §8: bulk export requires HR_ADMIN role + reason code
	"DELETE:/api/v1/workforce/employees/:id/pii":                {RoleHRAdmin, RoleSystemAdmin},
	"POST:/api/v1/workforce/employees/:id/biometric-enrollment": {RoleHRAdmin, RoleHROfficer},
	"POST:/api/v1/workforce/employees/:id/photo":                {RoleHRAdmin, RoleHROfficer},  // mirrors PATCH /employees/:id
	"GET:/api/v1/workforce/employees/:id/photo":                 {RoleHRAdmin, RoleSupervisor}, // mirrors GET /employees/:id

	// Employee Code Settings
	"GET:/api/v1/workforce/settings/employee-code-config": {RoleHRAdmin, RoleSystemAdmin},
	"PUT:/api/v1/workforce/settings/employee-code-config": {RoleSystemAdmin},
	"GET:/api/v1/workforce/employees/:id/code-history":    {RoleHRAdmin},

	// Position & Compensation
	"GET:/api/v1/workforce/employees/:id/positions":                     {RoleHRAdmin},
	"POST:/api/v1/workforce/employees/:id/positions":                    {RoleHRAdmin},
	"GET:/api/v1/workforce/employees/:id/contracts":                     {RoleHRAdmin},
	"POST:/api/v1/workforce/employees/:id/contracts":                    {RoleHRAdmin},
	"GET:/api/v1/workforce/employees/:id/payment-settings":              {RoleHRAdmin, RolePayrollManager},
	"POST:/api/v1/workforce/employees/:id/payment-settings":             {RoleHRAdmin},
	"PATCH:/api/v1/workforce/employees/:id/payment-settings/:settingId": {RoleHRAdmin},
	"GET:/api/v1/workforce/payment-settings":                            {RoleHRAdmin, RolePayrollManager},
	"POST:/api/v1/workforce/payment-settings":                           {RoleSystemAdmin},
	"PATCH:/api/v1/workforce/payment-settings/:id":                      {RoleSystemAdmin},
	"GET:/api/v1/workforce/employees/:id/bank-accounts":                 {RoleHRAdmin, RolePayrollManager},
	"POST:/api/v1/workforce/employees/:id/bank-accounts":                {RoleHRAdmin},
	"PATCH:/api/v1/workforce/employees/:id/bank-accounts/:accId":        {RoleHRAdmin},
	"GET:/api/v1/workforce/employees/:id/unions":                        {RoleHRAdmin, RoleHROfficer},
	"POST:/api/v1/workforce/employees/:id/unions":                       {RoleHRAdmin, RoleHROfficer},
	"PATCH:/api/v1/workforce/employees/:id/unions/:membershipId":        {RoleHRAdmin},
	"GET:/api/v1/workforce/unions":                                      {RoleHRAdmin, RoleHROfficer},
	"GET:/api/v1/workforce/employees/:id/family":                        {RoleHRAdmin, RoleHROfficer},
	"POST:/api/v1/workforce/employees/:id/family":                       {RoleHRAdmin, RoleHROfficer},
	"PATCH:/api/v1/workforce/employees/:id/family/:familyId":            {RoleHRAdmin, RoleHROfficer},
	"DELETE:/api/v1/workforce/employees/:id/family/:familyId":           {RoleHRAdmin},
	"GET:/api/v1/workforce/employees/:id/job-history":                   {RoleHRAdmin, RoleHROfficer},
	"POST:/api/v1/workforce/employees/:id/job-history":                  {RoleHRAdmin, RoleHROfficer},
	"PATCH:/api/v1/workforce/employees/:id/job-history/:jobHistoryId":   {RoleHRAdmin, RoleHROfficer},
	"DELETE:/api/v1/workforce/employees/:id/job-history/:jobHistoryId":  {RoleHRAdmin},
	"GET:/api/v1/workforce/positions":                                   {RoleHRAdmin, RoleSystemAdmin, RoleHROfficer},
	"GET:/api/v1/workforce/skills":                                      {RoleHRAdmin, RoleSystemAdmin, RoleHROfficer},
	"GET:/api/v1/workforce/grades":                                      {RoleHRAdmin, RoleSystemAdmin, RoleHROfficer},
	"GET:/api/v1/workforce/employment-contracts":                        {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager, RoleHROfficer},
	"POST:/api/v1/workforce/employment-contracts":                       {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/employment-contracts/:id":                  {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/employment-contracts/:id":                 {RoleHRAdmin, RoleSystemAdmin},

	// Documents
	"GET:/api/v1/workforce/employees/:id/documents":                 {RoleHRAdmin, RoleHROfficer},
	"POST:/api/v1/workforce/employees/:id/documents":                {RoleHRAdmin, RoleHROfficer},
	"PATCH:/api/v1/workforce/employees/:id/documents/:docId/verify": {RoleHRAdmin},
	"GET:/api/v1/workforce/employees/:id/documents/:docId/download": {RoleHRAdmin, RoleHROfficer},

	// Disciplinary Records
	"GET:/api/v1/workforce/employees/:id/disciplinary-records":                                {RoleHRAdmin, RoleHROfficer, RoleSupervisor},
	"POST:/api/v1/workforce/employees/:id/disciplinary-records":                               {RoleHRAdmin, RoleHROfficer},
	"GET:/api/v1/workforce/employees/:id/disciplinary-records/:recordId":                      {RoleHRAdmin, RoleHROfficer},
	"PATCH:/api/v1/workforce/employees/:id/disciplinary-records/:recordId":                    {RoleHRAdmin},
	"POST:/api/v1/workforce/employees/:id/disciplinary-records/:recordId/scan":                {RoleHRAdmin, RoleHROfficer},
	"GET:/api/v1/workforce/employees/:id/disciplinary-records/:recordId/scan/:docId/download": {RoleHRAdmin},

	// Org Structure
	"GET:/api/v1/workforce/org/departments":                  {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},
	"POST:/api/v1/workforce/org/departments":                 {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/org/departments/:id":            {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/org/departments/:id":           {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/org/plants":                       {RoleHRAdmin, RoleSystemAdmin, RolePlantManager, RoleHROfficer},
	"GET:/api/v1/workforce/org/cost-centers":                 {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager, RolePlantManager, RoleHROfficer},
	"GET:/api/v1/workforce/org/headcount":                    {RoleHRAdmin, RolePlantManager},
	"GET:/api/v1/workforce/org/lines":                        {RoleHRAdmin, RolePlantManager, RoleHROfficer},
	"POST:/api/v1/workforce/org/lines":                       {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/org/lines/:id":                  {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/org/lines/:id":                 {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/org/chart":                        {RoleHRAdmin, RoleSystemAdmin, RolePlantManager, RoleHROfficer},
	"PATCH:/api/v1/workforce/org/plants/:id/supervisor":      {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/org/departments/:id/supervisor": {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/org/lines/:id/supervisor":       {RoleHRAdmin, RoleSystemAdmin},

	// Audit
	"GET:/api/v1/workforce/employees/:id/audit-log": {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/audit-log":               {RoleSystemAdmin},

	// Payroll Policy Settings (Settings Module)
	"GET:/api/v1/workforce/settings/annual-leave-payment":                  {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"PUT:/api/v1/workforce/settings/annual-leave-payment":                  {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/annual-leave-entitlement-tiers":        {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"POST:/api/v1/workforce/settings/annual-leave-entitlement-tiers":       {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/settings/annual-leave-entitlement-tiers/:id":  {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/settings/annual-leave-entitlement-tiers/:id": {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/seniority-bonus-tiers":                 {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"POST:/api/v1/workforce/settings/seniority-bonus-tiers":                {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/settings/seniority-bonus-tiers/:id":           {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/settings/seniority-bonus-tiers/:id":          {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/salary-tax-brackets":                   {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"POST:/api/v1/workforce/settings/salary-tax-brackets":                  {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/settings/salary-tax-brackets/:id":             {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/settings/salary-tax-brackets/:id":            {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/maternity-leave-payment":               {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"PUT:/api/v1/workforce/settings/maternity-leave-payment":               {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/contract-severance":                    {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"PUT:/api/v1/workforce/settings/contract-severance":                    {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/seniority-payment":                     {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"PUT:/api/v1/workforce/settings/seniority-payment":                     {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/attendance":                            {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"PUT:/api/v1/workforce/settings/attendance":                            {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/meal-allowance-payment":                {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"GET:/api/v1/workforce/settings/exceed-overtime-payment":               {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"PUT:/api/v1/workforce/settings/exceed-overtime-payment":               {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/employment-contract-stage":             {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"PUT:/api/v1/workforce/settings/employment-contract-stage":             {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/settings/profile":                               {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"PUT:/api/v1/workforce/settings/profile":                               {RoleHRAdmin, RoleSystemAdmin},

	// Contract Evaluation, Next-Contract Suggestion, Expiry Alerts & Batch Renewal
	"GET:/api/v1/workforce/employees/:id/contracts/next":                {RoleHRAdmin, RoleSystemAdmin, RolePlantManager, RolePayrollManager},
	"GET:/api/v1/workforce/contracts/expiring":                          {RoleHRAdmin, RoleSystemAdmin, RolePlantManager, RolePayrollManager},
	"GET:/api/v1/workforce/contracts/evaluations":                       {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},
	"POST:/api/v1/workforce/contracts/evaluations/generate-batch":       {RoleHRAdmin, RoleSystemAdmin},
	"POST:/api/v1/workforce/contracts/evaluations/:id/supervisor-score": {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},
	"POST:/api/v1/workforce/contracts/evaluations/:id/mgmt-decision":    {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},
	"POST:/api/v1/workforce/contracts/batch-renew":                      {RoleHRAdmin, RoleSystemAdmin},
	"GET:/api/v1/workforce/contracts/my-pending-offer":                  {RoleHRAdmin, RoleSystemAdmin, RoleEmployee},
	"POST:/api/v1/workforce/contracts/evaluations/:id/worker-decision":  {RoleHRAdmin, RoleSystemAdmin, RoleEmployee},

	// Plant Registration (Statutory Company Info)
	"PATCH:/api/v1/workforce/plants/:id":                  {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},
	"GET:/api/v1/workforce/plants/:id/registration":       {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},
	"PUT:/api/v1/workforce/plants/:id/registration":       {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},
	"POST:/api/v1/workforce/plants/:id/registration/logo": {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},
	"GET:/api/v1/workforce/plants/:id/registration/logo":  {RoleHRAdmin, RoleSystemAdmin, RolePlantManager},

	// Plant Payroll Currency — finance-sensitive, PLANT_MANAGER is read-only (no write)
	"GET:/api/v1/workforce/plants/:id/payroll-currency":          {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager, RolePlantManager},
	"PUT:/api/v1/workforce/plants/:id/payroll-currency":          {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"GET:/api/v1/workforce/plants/:id/payroll-currency/history":  {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager, RolePlantManager},
	"GET:/api/v1/workforce/plants/:id/payroll-currency/nbc-rate": {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},

	// Plant Transportation Allowance — finance-sensitive, PLANT_MANAGER is read-only (no write),
	// same posture as Plant Payroll Currency above.
	"GET:/api/v1/workforce/plants/:id/transportation-allowance":         {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager, RolePlantManager},
	"PUT:/api/v1/workforce/plants/:id/transportation-allowance":         {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager},
	"GET:/api/v1/workforce/plants/:id/transportation-allowance/history": {RoleHRAdmin, RoleSystemAdmin, RolePayrollManager, RolePlantManager},

	// Master Data CRUD (Positions, Grades, Skills)
	"POST:/api/v1/workforce/positions":       {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/positions/:id":  {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/positions/:id": {RoleHRAdmin, RoleSystemAdmin},
	"POST:/api/v1/workforce/skills":          {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/skills/:id":     {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/skills/:id":    {RoleHRAdmin, RoleSystemAdmin},
	"POST:/api/v1/workforce/grades":          {RoleHRAdmin, RoleSystemAdmin},
	"PATCH:/api/v1/workforce/grades/:id":     {RoleHRAdmin, RoleSystemAdmin},
	"DELETE:/api/v1/workforce/grades/:id":    {RoleHRAdmin, RoleSystemAdmin},

	// User Profile Table Column Settings
	"GET:/api/v1/workforce/user-settings/table-columns":    AllRoles,
	"PUT:/api/v1/workforce/user-settings/table-columns":    AllRoles,
	"DELETE:/api/v1/workforce/user-settings/table-columns": AllRoles,

	// In-App Notifications & Role Routing Rules
	"GET:/api/v1/workforce/notifications":                 AllRoles,
	"POST:/api/v1/workforce/notifications/:id/read":       AllRoles,
	"POST:/api/v1/workforce/notifications/mark-all-read":  AllRoles,
	"GET:/api/v1/workforce/settings/notification-rules":   {RoleHRAdmin, RoleSystemAdmin, RoleHROfficer},
	"PUT:/api/v1/workforce/settings/notification-rules":   {RoleHRAdmin, RoleSystemAdmin},
}
