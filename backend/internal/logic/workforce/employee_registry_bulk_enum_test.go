package workforce

import "testing"

func TestNormalizeBulkImportGender(t *testing.T) {
	tests := []struct {
		in, want string
	}{
		{"", ""},
		{"  ", ""},
		{"M", "MALE"},
		{"m", "MALE"},
		{"Male", "MALE"},
		{" MALE ", "MALE"},
		{"F", "FEMALE"},
		{"female", "FEMALE"},
		{"O", "OTHER"},
		{"other", "OTHER"},
		{"UNKNOWN", "UNKNOWN"},
		{"typo", "TYPO"},
	}
	for _, tt := range tests {
		if got := normalizeBulkImportGender(tt.in); got != tt.want {
			t.Errorf("normalizeBulkImportGender(%q) = %q, want %q", tt.in, got, tt.want)
		}
	}
}

func TestNormalizeBulkImportMaritalStatus(t *testing.T) {
	tests := []struct {
		in, want string
	}{
		{"", ""},
		{"M", "MARRIED"},
		{"m", "MARRIED"},
		{" Married ", "MARRIED"},
		{"MARRIED", "MARRIED"},
		{"S", "SINGLE"},
		{"single", "SINGLE"},
		{"D", "DIVORCED"},
		{"divorced", "DIVORCED"},
		{"W", "WIDOWED"},
		{"widowed", "WIDOWED"},
		{"UNKNOWN", "UNKNOWN"},
	}
	for _, tt := range tests {
		if got := normalizeBulkImportMaritalStatus(tt.in); got != tt.want {
			t.Errorf("normalizeBulkImportMaritalStatus(%q) = %q, want %q", tt.in, got, tt.want)
		}
	}
}
