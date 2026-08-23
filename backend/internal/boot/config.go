// Package boot handles process-startup wiring that has to happen before anything else touches
// g.Cfg()/g.DB()/g.Server() — currently just config loading.
package boot

import (
	"os"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gcfg"
)

const configPath = "manifest/config/config.yaml"

// InitConfig loads manifest/config/config.yaml and expands ${ENV_VAR} placeholders against the
// process environment before handing it to gcfg. GoFrame's own built-in env-var fallback only
// substitutes a whole missing config value from a GF_PACKAGE_VAR-named variable — it doesn't expand
// a placeholder embedded inside a larger string (e.g. "tcp(${DB_HOST}:${DB_PORT})" in the DB link),
// which is the interpolation style config.yaml is written in. This does that expansion ourselves,
// once, at startup, so the file stays human-readable and secrets stay out of source control.
func InitConfig() {
	raw, err := os.ReadFile(configPath)
	if err != nil {
		panic("boot: read " + configPath + ": " + err.Error())
	}

	expanded := os.Expand(string(raw), os.Getenv)

	adapter, err := gcfg.NewAdapterContent(expanded)
	if err != nil {
		panic("boot: parse expanded " + configPath + ": " + err.Error())
	}
	g.Cfg().SetAdapter(adapter)
}
