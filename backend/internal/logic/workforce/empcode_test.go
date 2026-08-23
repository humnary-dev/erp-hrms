package workforce

import "testing"

func TestFormatCode(t *testing.T) {
	cases := []struct {
		name   string
		cfg    employeeCodeConfig
		prefix string
		seq    int
		want   string
	}{
		{
			name: "number only",
			cfg:  employeeCodeConfig{Scheme: SchemeNumberOnly, NumberDigitLength: 5},
			seq:  42, want: "00042",
		},
		{
			name: "prefix global",
			cfg:  employeeCodeConfig{Scheme: SchemePrefixGlobalNumber, StaticPrefix: "EMP", Separator: "-", NumberDigitLength: 5},
			seq:  412, want: "EMP-00412",
		},
		{
			name:   "prefix line scoped",
			cfg:    employeeCodeConfig{Scheme: SchemePrefixLineScopedNumber, Separator: "-", NumberDigitLength: 4},
			prefix: "ASM3",
			seq:    7, want: "ASM3-0007",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := formatCode(tc.cfg, tc.prefix, tc.seq); got != tc.want {
				t.Fatalf("formatCode() = %q, want %q", got, tc.want)
			}
		})
	}
}
