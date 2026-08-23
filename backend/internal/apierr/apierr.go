// Package apierr is the one place every HTTP-facing error in this module is constructed, so the
// response envelope is actually consistent (Phase 4 todo: "pick one envelope and use it
// everywhere"). It deliberately doesn't invent a new envelope shape — GoFrame's
// ghttp.MiddlewareHandlerResponse (attached once, group-wide, in internal/cmd/cmd.go) already
// serializes whatever error reaches it as {"code": int, "message": string, "data": null}, and the
// frontend's API client is already built against exactly that shape. So every error path here —
// middleware (auth/RBAC/tenant) and controller/logic alike — just returns one of these constructors
// (or calls r.SetError with one, for middleware that isn't a returned-error handler) instead of
// hand-writing JSON, and the existing group-wide middleware renders it uniformly.
package apierr

import (
	"github.com/gogf/gf/v2/errors/gcode"
	"github.com/gogf/gf/v2/errors/gerror"
)

// New builds an error whose gcode.Code().Code() becomes the response envelope's numeric "code"
// field. httpStatus is reused as that numeric code — not because this API is otherwise
// status-code-driven (GoFrame's default handler doesn't touch the actual HTTP status for an error
// response, it stays 200 with the failure carried in the body), but because reusing the familiar
// HTTP status vocabulary (401/403/404/409/422/429/500) as the body-level code is more meaningful to
// an API consumer than inventing a parallel numbering scheme.
func New(httpStatus int, message string) error {
	return gerror.NewCode(gcode.New(httpStatus, message, nil), message)
}

func Unauthenticated(message string) error { return New(401, message) }
func Forbidden(message string) error       { return New(403, message) }
func NotFound(message string) error        { return New(404, message) }
func Conflict(message string) error        { return New(409, message) }
func Validation(message string) error      { return New(422, message) }
func RateLimited(message string) error     { return New(429, message) }
func Internal(message string) error        { return New(500, message) }
func Upstream(message string) error        { return New(503, message) }
