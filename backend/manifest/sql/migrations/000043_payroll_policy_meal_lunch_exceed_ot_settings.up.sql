-- 1. Meal Allowance Payment Setting
CREATE TABLE IF NOT EXISTS meal_allowance_payment_setting (
    tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
    is_separated BOOLEAN NOT NULL DEFAULT false,
    ot_meal_included BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL
);

-- 2. Lunch Allowance Payment Setting
CREATE TABLE IF NOT EXISTS lunch_allowance_payment_setting (
    tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
    is_separated BOOLEAN NOT NULL DEFAULT false,
    eligibility_basis VARCHAR(32) NOT NULL DEFAULT 'ALWAYS',
    minimum_normal_hours DECIMAL(4,2) DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL
);

-- 3. Exceed Overtime Payment Setting
CREATE TABLE IF NOT EXISTS exceed_overtime_payment_setting (
    tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
    is_separated BOOLEAN NOT NULL DEFAULT false,
    ot_meal_allowance_per_hour_riel DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL
);
