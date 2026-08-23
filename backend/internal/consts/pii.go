package consts

// EncryptedFields lists every column that Phase 2's `gdb` field hook (utility/crypto) must
// encrypt-on-write / decrypt-on-read, per §5.8/§8. Also the field list internal/middleware's log
// redaction handler scrubs by name, since a raw value must never reach stdout/log storage even
// transiently via an error message or debug log — see that file's doc comment.
var EncryptedFields = []string{
	"national_id",
	"mobile_primary",
	"mobile_secondary",
	"emergency_contact_mobile",
	"address_line1",
	"address_line2",
	"photo_url",
	"account_no", // employee_bank_accounts
	"telephone",  // tbl_employee_family
}
