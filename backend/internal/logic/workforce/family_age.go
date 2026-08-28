package workforce

import (
	"strconv"
	"time"
)

const DefaultChildTaxDependentMaxAge = 25

func ageFromDateOfBirth(dobStr string, ref time.Time) *int {
	if dobStr == "" {
		return nil
	}
	dob, err := time.Parse("2006-01-02", dobStr)
	if err != nil {
		return nil
	}
	age := ref.Year() - dob.Year()
	if ref.Month() < dob.Month() || (ref.Month() == dob.Month() && ref.Day() < dob.Day()) {
		age--
	}
	return &age
}

func exceedsChildTaxDependentMaxAge(familyType string, isTaxDependent bool, age *int, maxAge int) bool {
	if familyType != "CHILD" || !isTaxDependent || age == nil {
		return false
	}
	return *age >= maxAge
}

func plantChildTaxDependentMaxAgeSQLExpr() string {
	return "COALESCE(pctds.max_age, " + strconv.Itoa(DefaultChildTaxDependentMaxAge) + ")"
}

const familyMemberAgeSQL = "DATE_PART('year', AGE(CURRENT_DATE, ef.date_of_birth::date))"
