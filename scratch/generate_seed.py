import uuid

# Define fixed UUID generator helper
def u(hex_suffix):
    return f"00000000-0000-0000-0000-{int(hex_suffix, 16):012x}"

tenant_id = u("1")
user_hr_admin = u("101")
user_sys_admin = u("102")

plant_id = u("201")

departments = [
    (u("301"), "SEW1", "Garment Sewing Floor 1", 25),
    (u("302"), "SEW2", "Garment Sewing Floor 2", 20),
    (u("303"), "CUT1", "Fabric Cutting & Spreading", 8),
    (u("304"), "QA1", "Quality Assurance & Inspection", 6),
    (u("305"), "FIN1", "Finishing & Packing", 6),
    (u("306"), "WH1", "Raw Fabric & Accessories Warehouse", 4),
    (u("307"), "MNT1", "Maintenance & Engineering", 4),
    (u("308"), "HR1", "HR, Payroll & Labor Compliance", 4),
]

lines = [
    (u("401"), u("301"), "SEW-L1A", "Sewing Line A", "sewing"),
    (u("402"), u("301"), "SEW-L1B", "Sewing Line B", "sewing"),
    (u("403"), u("302"), "SEW-L2A", "Sewing Line C", "sewing"),
    (u("404"), u("302"), "SEW-L2B", "Sewing Line D", "sewing"),
    (u("405"), u("303"), "CUT-L1", "Cutting Bay 1", "cutting"),
    (u("406"), u("304"), "QA-L1", "Inspection Station 1", "qa"),
    (u("407"), u("305"), "FIN-L1", "Packing & Ironing Line 1", "finishing"),
    (u("408"), u("306"), "WH-L1", "Main Receiving Bay", "warehouse"),
]

positions = [
    (u("d01"), "Senior Sewing Line Technician", "អ្នកបច្ចេកទេសខ្សែសង្វាក់ដេរ", 280.00, 30.00, 85.0),
    (u("d02"), "Fabric Laser Cutting Specialist", "អ្នកជំនាញកាត់ឡាស៊ែរសំពត់", 320.00, 40.00, 90.0),
    (u("d03"), "Garment Quality Inspector", "អ្នកត្រួតពិនិត្យគុណភាពសម្លៀកបំពាក់", 250.00, 25.00, 80.0),
    (u("d04"), "Junior Sewing Operator", "អ្នកប្រតិបត្តិការដេរ", 208.00, 15.00, 75.0),
    (u("d05"), "Line Leader / Supervisor", "ប្រធានខ្សែសង្វាក់", 350.00, 50.00, 90.0),
    (u("d06"), "Finishing & Packing Operator", "អ្នករៀបចំ និងវេចខ្ចប់", 215.00, 15.00, 75.0),
    (u("d07"), "Warehouse & Fabric Handler", "អ្នកកាន់ឃ្លាំង និងក្រណាត់", 230.00, 20.00, 80.0),
    (u("d08"), "Maintenance Technician", "អ្នកបច្ចេកទេសថែទាំ", 300.00, 35.00, 85.0),
    (u("d09"), "HR & Payroll Officer", "មន្ត្រីរដ្ឋបាល និងប្រាក់បៀវត្សរ៍", 400.00, 50.00, 90.0),
    (u("d10"), "Security & Gate Officer", "មន្ត្រីសន្តិសុខ", 220.00, 15.00, 75.0),
]

grades = [
    (u("901"), "L1", "Entry Apprentice", 100),
    (u("902"), "L2", "Junior Operator", 200),
    (u("903"), "L3", "Skilled Operator", 300),
    (u("904"), "L4", "Senior Specialist / Line Lead", 400),
    (u("905"), "L5", "Master Supervisor", 500),
]

skills = [
    (u("e01"), "Overlock Stitching", "ការដេរអូវ៉ឺឡុក", 25.00),
    (u("e02"), "Flatlock Stitching", "ការដេរប្លាតឡុក", 20.00),
    (u("e03"), "Buttonhole & Button Attach", "ការចោះឡេវ និងដេរឡេវ", 15.00),
    (u("e04"), "Automated Laser Cutting", "ការកាត់ឡាស៊ែរស្វ័យប្រវត្តិ", 30.00),
    (u("e05"), "Garment Quality Inspection", "ការត្រួតពិនិត្យគុណភាពសម្លៀកបំពាក់", 20.00),
    (u("e06"), "Industrial Sewing Machine Maintenance", "ការថែទាំម៉ាស៊ីនដេរឧស្សាហកម្ម", 35.00),
]

shifts = [
    (u("801"), "SH-01", "Day Shift (07:00-16:00)", 26, 8.00, 3, 0),
    (u("802"), "SH-02", "Night Shift (22:00-06:00)", 26, 8.00, 3, 0),
    (u("803"), "SH-03", "Overtime Special Shift", 26, 8.00, 3, 0),
]

contracts = [
    (u("601"), "PERMANENT", "Permanent UDC Agreement", "កិច្ចសន្យាការងារមិនកំណត់រយះពេល (UDC Permanent)", "NULL", 250.00, 1),
    (u("602"), "PROBATION", "Probation Agreement", "កិច្ចសន្យាសាកល្បងការងារ (Probation)", 3, 220.00, 2),
    (u("603"), "FDC", "Fixed Duration Contract (FDC)", "កិច្ចសន្យាការងារមានកំណត់រយះពេល (FDC)", 12, 230.00, 3),
]

leave_types = [
    (u("f01"), "Annual Leave", "ច្បាប់ឈប់សម្រាកប្រចាំឆ្នាំ", "AL", 100.00, True),
    (u("f02"), "Sick Leave", "ច្បាប់ឈឺ", "SL", 100.00, False),
    (u("f03"), "Maternity Leave", "ច្បាប់សម្រាលកូន", "ML", 120.00, False),
    (u("f04"), "Special / Compassionate Leave", "ច្បាប់ពិសេស", "SPL", 100.00, False),
    (u("f05"), "Unpaid Leave", "ច្បាប់ឈប់សម្រាកគ្មានប្រាក់ឈ្នួល", "UL", 0.00, False),
]

# Cambodian First & Last Names
khmer_names = [
    ("Ramesh", "Thorat", "MALE", "1990-03-15", u("601"), 280.00, "ACTIVE", u("301"), u("401"), u("801"), u("903"), u("d01")),
    ("Sopheak", "Chan", "FEMALE", "1995-07-22", u("602"), 220.00, "PROBATION", u("301"), u("401"), u("801"), u("901"), u("d04")),
    ("Bopha", "Heng", "FEMALE", "1994-01-10", u("601"), 350.00, "ACTIVE", u("301"), u("401"), u("801"), u("904"), u("d05")),
    ("Vireak", "Meas", "MALE", "1992-05-18", u("601"), 280.00, "ACTIVE", u("301"), u("402"), u("801"), u("903"), u("d01")),
    ("Dara", "Keo", "MALE", "1991-08-25", u("601"), 320.00, "ACTIVE", u("303"), u("405"), u("801"), u("903"), u("d02")),
    ("Chhay", "Lim", "MALE", "1993-11-04", u("601"), 230.00, "ACTIVE", u("306"), u("408"), u("801"), u("902"), u("d07")),
    ("Sreyneang", "Meng", "FEMALE", "1996-04-12", u("603"), 215.00, "ACTIVE", u("305"), u("407"), u("801"), u("902"), u("d06")),
    ("Chenda", "Ros", "FEMALE", "1997-09-30", u("601"), 250.00, "ACTIVE", u("304"), u("406"), u("801"), u("902"), u("d03")),
    ("Nary", "Sam", "FEMALE", "1995-12-14", u("601"), 208.00, "ACTIVE", u("301"), u("402"), u("801"), u("901"), u("d04")),
    ("Touch", "Pich", "FEMALE", "1998-02-28", u("602"), 208.00, "PROBATION", u("302"), u("403"), u("801"), u("901"), u("d04")),
    ("Chanthou", "Korn", "FEMALE", "1994-06-05", u("601"), 350.00, "ACTIVE", u("302"), u("403"), u("801"), u("904"), u("d05")),
    ("Kravann", "Sophal", "FEMALE", "1993-10-17", u("601"), 208.00, "ACTIVE", u("302"), u("403"), u("801"), u("901"), u("d04")),
    ("Makara", "Vong", "MALE", "1990-07-09", u("601"), 300.00, "ACTIVE", u("307"), u("401"), u("801"), u("903"), u("d08")),
    ("Phalla", "Tep", "FEMALE", "1992-03-21", u("601"), 208.00, "ACTIVE", u("302"), u("404"), u("801"), u("901"), u("d04")),
    ("Rithy", "Ouk", "MALE", "1989-11-11", u("601"), 400.00, "ACTIVE", u("308"), u("401"), u("801"), u("904"), u("d09")),
    ("Sophea", "Sok", "FEMALE", "1996-08-08", u("601"), 208.00, "ACTIVE", u("302"), u("404"), u("801"), u("901"), u("d04")),
    ("Thyda", "Khun", "FEMALE", "1997-01-23", u("603"), 208.00, "ACTIVE", u("301"), u("401"), u("801"), u("901"), u("d04")),
    ("Visal", "Chea", "MALE", "1991-04-15", u("601"), 220.00, "ACTIVE", u("308"), u("401"), u("801"), u("902"), u("d10")),
    ("Kosal", "Yim", "MALE", "1995-05-30", u("603"), 208.00, "ACTIVE", u("303"), u("405"), u("801"), u("901"), u("d04")),
    ("Malai", "Nuon", "FEMALE", "1994-09-12", u("601"), 208.00, "ACTIVE", u("301"), u("402"), u("801"), u("901"), u("d04")),
    ("Channary", "Prum", "FEMALE", "1996-02-19", u("601"), 208.00, "ACTIVE", u("302"), u("404"), u("801"), u("901"), u("d04")),
    ("Rotha", "Sao", "MALE", "1993-08-01", u("601"), 230.00, "ACTIVE", u("306"), u("408"), u("801"), u("902"), u("d07")),
    ("Sreyroth", "Kong", "FEMALE", "1997-10-25", u("603"), 208.00, "ACTIVE", u("301"), u("401"), u("801"), u("901"), u("d04")),
    ("Bunna", "Eang", "MALE", "1992-12-03", u("601"), 280.00, "ACTIVE", u("302"), u("403"), u("801"), u("903"), u("d01")),
    ("Sreypov", "Ly", "FEMALE", "1995-03-14", u("601"), 208.00, "ACTIVE", u("302"), u("404"), u("801"), u("901"), u("d04")),
    ("Mony", "Chhay", "FEMALE", "1996-06-27", u("601"), 250.00, "ACTIVE", u("304"), u("406"), u("801"), u("902"), u("d03")),
    ("Sokly", "Duch", "FEMALE", "1994-11-09", u("601"), 208.00, "ACTIVE", u("301"), u("401"), u("801"), u("901"), u("d04")),
    ("Vanna", "Heang", "MALE", "1990-01-31", u("601"), 300.00, "ACTIVE", u("307"), u("401"), u("801"), u("903"), u("d08")),
    ("Sreyka", "In", "FEMALE", "1998-05-04", u("602"), 208.00, "PROBATION", u("301"), u("402"), u("801"), u("901"), u("d04")),
    ("Bora", "Khim", "MALE", "1993-07-16", u("601"), 208.00, "ACTIVE", u("303"), u("405"), u("801"), u("901"), u("d04")),
    ("Sovann", "Long", "MALE", "1991-10-20", u("601"), 350.00, "ACTIVE", u("305"), u("407"), u("801"), u("904"), u("d05")),
    ("Sreyleak", "Mao", "FEMALE", "1995-09-08", u("601"), 208.00, "ACTIVE", u("305"), u("407"), u("801"), u("901"), u("d04")),
    ("Nimol", "Neth", "FEMALE", "1996-12-01", u("601"), 208.00, "ACTIVE", u("305"), u("407"), u("801"), u("901"), u("d04")),
    ("Chantara", "Phan", "MALE", "1992-04-22", u("601"), 208.00, "ACTIVE", u("301"), u("401"), u("802"), u("901"), u("d04")),
    ("Sokchea", "Rin", "FEMALE", "1997-07-07", u("603"), 208.00, "ACTIVE", u("301"), u("402"), u("802"), u("901"), u("d04")),
    ("Sreymom", "Sen", "FEMALE", "1994-02-14", u("601"), 208.00, "ACTIVE", u("302"), u("403"), u("802"), u("901"), u("d04")),
    ("Piseth", "Tith", "MALE", "1990-09-28", u("601"), 350.00, "ACTIVE", u("303"), u("405"), u("801"), u("904"), u("d05")),
    ("Dany", "Ung", "FEMALE", "1995-11-17", u("601"), 208.00, "ACTIVE", u("302"), u("404"), u("802"), u("901"), u("d04")),
    ("Kosal", "Vann", "MALE", "1993-01-05", u("601"), 208.00, "ACTIVE", u("303"), u("405"), u("801"), u("901"), u("d04")),
    ("Sothear", "You", "FEMALE", "1996-06-11", u("601"), 208.00, "ACTIVE", u("301"), u("401"), u("801"), u("901"), u("d04")),
    ("Channoeun", "Ang", "FEMALE", "1994-08-19", u("601"), 250.00, "ACTIVE", u("304"), u("406"), u("801"), u("902"), u("d03")),
    ("Rasmey", "Bun", "FEMALE", "1997-03-30", u("603"), 208.00, "ACTIVE", u("301"), u("402"), u("801"), u("901"), u("d04")),
    ("Sambath", "Chhoeun", "MALE", "1991-05-12", u("601"), 230.00, "ACTIVE", u("306"), u("408"), u("801"), u("902"), u("d07")),
    ("Thida", "Heng", "FEMALE", "1995-10-02", u("601"), 208.00, "ACTIVE", u("302"), u("403"), u("801"), u("901"), u("d04")),
    ("Chanda", "Im", "FEMALE", "1996-01-26", u("601"), 208.00, "ACTIVE", u("302"), u("404"), u("801"), u("901"), u("d04")),
    ("Kimsour", "Keat", "FEMALE", "1993-04-09", u("601"), 208.00, "ACTIVE", u("301"), u("401"), u("801"), u("901"), u("d04")),
    ("Sokheng", "Luo", "FEMALE", "1997-11-21", u("603"), 208.00, "ACTIVE", u("301"), u("402"), u("801"), u("901"), u("d04")),
    ("Mean", "Moeun", "MALE", "1992-07-04", u("601"), 220.00, "ACTIVE", u("308"), u("401"), u("801"), u("902"), u("d10")),
    ("Sokhon", "Nguon", "FEMALE", "1994-03-18", u("601"), 208.00, "ACTIVE", u("302"), u("403"), u("801"), u("901"), u("d04")),
    ("Sovanna", "Pen", "FEMALE", "1995-08-31", u("601"), 208.00, "ACTIVE", u("302"), u("404"), u("801"), u("901"), u("d04")),
    ("Theary", "Rith", "FEMALE", "1996-05-15", u("601"), 250.00, "ACTIVE", u("304"), u("406"), u("801"), u("902"), u("d03")),
    ("Vanthy", "Suon", "FEMALE", "1997-12-08", u("603"), 208.00, "ACTIVE", u("305"), u("407"), u("801"), u("901"), u("d04")),
]

out = []
out.append("-- Local dev fixture data for Cambodia Garment Factory HRMS dataset (52 employees).")
out.append("BEGIN;\n")
out.append("SET LOCAL app.current_tenant = '00000000-0000-0000-0000-000000000001';\n")

out.append("INSERT INTO tenants (id, slug, company_name, plan, is_active)")
out.append(f"VALUES ('{tenant_id}', 'dev-factory', 'Dev Factory Co.', 'ENTERPRISE', TRUE)")
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO users (id, tenant_id, email, full_name, role, is_active, password_hash)")
out.append("VALUES")
out.append(f"  ('{user_hr_admin}', '{tenant_id}', 'hr.admin@dev-factory.test', 'Dev HR Admin', 'HR_ADMIN', TRUE, '$2a$12$tdet6rYvh6aDMQyibU35f.SLs9jpImIyXjy07I9GF761oUMmSiSyy'),")
out.append(f"  ('{user_sys_admin}', '{tenant_id}', 'sysadmin@dev-factory.test', 'Dev System Admin', 'SYSTEM_ADMIN', TRUE, '$2a$12$tdet6rYvh6aDMQyibU35f.SLs9jpImIyXjy07I9GF761oUMmSiSyy')")
out.append("ON CONFLICT (id) DO UPDATE SET password_hash = excluded.password_hash;\n")

out.append("INSERT INTO plants (id, tenant_id, code, name, address, timezone, is_active)")
out.append(f"VALUES ('{plant_id}', '{tenant_id}', 'PP1', 'Phnom Penh SEZ Plant 1', 'Phnom Penh Special Economic Zone (PPSEZ), National Road 4, Pou Senchey, Phnom Penh, Cambodia', 'Asia/Phnom_Penh', TRUE)")
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO departments (id, tenant_id, plant_id, code, name, authorized_headcount, is_active)")
out.append("VALUES")
dept_rows = [f"  ('{d[0]}', '{tenant_id}', '{plant_id}', '{d[1]}', '{d[2]}', {d[3]}, TRUE)" for d in departments]
out.append(",\n".join(dept_rows))
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO production_lines (id, tenant_id, plant_id, department_id, code, name, section, is_active)")
out.append("VALUES")
line_rows = [f"  ('{l[0]}', '{tenant_id}', '{plant_id}', '{l[1]}', '{l[2]}', '{l[3]}', '{l[4]}', TRUE)" for l in lines]
out.append(",\n".join(line_rows))
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO cost_centers (id, tenant_id, plant_id, department_id, code, name, is_active)")
out.append(f"VALUES ('{u('501')}', '{tenant_id}', '{plant_id}', '{u('301')}', 'CC-PP1-SEW', 'Sewing Floor Cost Center', TRUE)")
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO tbl_employment_contract (id, tenant_id, code, name, other_name, default_duration_months, default_basic_wage_monthly, is_active, display_order)")
out.append("VALUES")
c_rows = []
for c in contracts:
    dur = "NULL" if c[4] == "NULL" else str(c[4])
    c_rows.append(f"  ('{c[0]}', '{tenant_id}', '{c[1]}', '{c[2]}', '{c[3]}', {dur}, {c[5]:.2f}, TRUE, {c[6]})")
out.append(",\n".join(c_rows))
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO tbl_nationality (id, name, iso_code)")
out.append(f"VALUES ('{u('701')}', 'Cambodian', 'KH')")
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO tbl_shift (id, tenant_id, code, name, working_day_per_month, working_hour_per_day, total_limited_come_late_and_leave_early_per_month, off_day, is_active)")
out.append("VALUES")
s_rows = [f"  ('{s[0]}', '{tenant_id}', '{s[1]}', '{s[2]}', {s[3]}, {s[4]:.2f}, {s[5]}, {s[6]}, TRUE)" for s in shifts]
out.append(",\n".join(s_rows))
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO tbl_grade (id, tenant_id, name, other_name, point)")
out.append("VALUES")
g_rows = [f"  ('{g[0]}', '{tenant_id}', '{g[1]}', '{g[2]}', {g[3]})" for g in grades]
out.append(",\n".join(g_rows))
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO tbl_position (id, tenant_id, name, other_name, default_basic_wage_monthly, default_position_bonus, evaluation_score_standard)")
out.append("VALUES")
p_rows = [f"  ('{p[0]}', '{tenant_id}', '{p[1]}', '{p[2]}', {p[3]:.2f}, {p[4]:.2f}, {p[5]:.1f})" for p in positions]
out.append(",\n".join(p_rows))
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO tbl_skill (id, tenant_id, name, other_name, default_skill_bonus)")
out.append("VALUES")
sk_rows = [f"  ('{sk[0]}', '{tenant_id}', '{sk[1]}', '{sk[2]}', {sk[3]:.2f})" for sk in skills]
out.append(",\n".join(sk_rows))
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO tbl_union (id, tenant_id, name, other_name, local_no, contribute_fee)")
out.append(f"VALUES ('{u('a01')}', '{tenant_id}', 'Free Trade Union of Workers of Kingdom of Cambodia (FTUWKC)', 'សហជីពសេរីកម្មកររាជាណាចក្រកម្ពុជា', 'FTU-PPSEZ-01', 1.00)")
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO tbl_leave_type (id, tenant_id, name, other_name, abbreviation, payment_by_percentage, deduct_from_annual_leave_entitle)")
out.append("VALUES")
lt_rows = [f"  ('{lt[0]}', '{tenant_id}', '{lt[1]}', '{lt[2]}', '{lt[3]}', {lt[4]:.2f}, {str(lt[5]).upper()})" for lt in leave_types]
out.append(",\n".join(lt_rows))
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("INSERT INTO employee_code_config (tenant_id, scheme, static_prefix, number_digit_length, separator, updated_by)")
out.append(f"VALUES ('{tenant_id}', 'PREFIX_GLOBAL_NUMBER', 'EMP', 5, '-', '{user_sys_admin}')")
out.append("ON CONFLICT (tenant_id) DO NOTHING;\n")

out.append("INSERT INTO profile_setting (tenant_id, updated_by)")
out.append(f"VALUES ('{tenant_id}', '{user_sys_admin}')")
out.append("ON CONFLICT (tenant_id) DO NOTHING;\n")

out.append("INSERT INTO annual_leave_entitle_setting (id, tenant_id, start_year, annual_leave_amount_per_year, updated_by)")
out.append(f"VALUES ('{u('c01')}', '{tenant_id}', 0, 18.00, '{user_sys_admin}')")
out.append("ON CONFLICT (tenant_id, start_year) DO NOTHING;\n")

out.append("INSERT INTO employee_code_counters (id, tenant_id, line_id, last_seq_no)")
out.append(f"VALUES ('{u('b01')}', '{tenant_id}', NULL, 52)")
out.append("ON CONFLICT (tenant_id) WHERE (line_id IS NULL) DO UPDATE SET last_seq_no = GREATEST(employee_code_counters.last_seq_no, 52);\n")

# Employees
emp_sql = []
emp_sql.append("INSERT INTO employees (")
emp_sql.append("  id, emp_code, emp_code_seq_no, badge_no, national_id, national_id_hash,")
emp_sql.append("  full_name, date_of_birth, gender, mobile_primary, nssf_no,")
emp_sql.append("  employment_contract_id, basic_wage_monthly, join_date, employee_status,")
emp_sql.append("  pay_frequency, currency, nationality_id,")
emp_sql.append("  plant_id, department_id, line_id, shift_id, grade_id, position_id,")
emp_sql.append("  created_at, created_by, updated_at, updated_by, tenant_id")
emp_sql.append(") VALUES")

emp_rows = []
for i, kn in enumerate(khmer_names, start=1):
    emp_uuid = u(f"{0x1000 + i:x}")
    emp_code = f"EMP-{i:05d}"
    badge_no = f"1441{i:04d}"
    nid = f"KH-NID-{i:04d}"
    nssf = f"NSSF-KH-{i:06d}"
    full_name = f"{kn[0]} {kn[1]}"
    dob = kn[3]
    gender = kn[2]
    mobile = f"+855-12-34{i:04d}"
    contract_id = kn[4]
    wage = kn[5]
    status = kn[6]
    dept_id = kn[7]
    line_id = kn[8]
    shift_id = kn[9]
    grade_id = kn[10]
    position_id = kn[11]
    
    emp_rows.append(
        f"  ('{emp_uuid}', '{emp_code}', {i}, '{badge_no}', '{nid}',\n"
        f"   encode(digest('{nid}', 'sha256'), 'hex'),\n"
        f"   '{full_name}', '{dob}', '{gender}', '{mobile}', '{nssf}',\n"
        f"   '{contract_id}', {wage:.2f}, '2023-01-15', '{status}',\n"
        f"   'MONTHLY', 'USD', '{u('701')}',\n"
        f"   '{plant_id}', '{dept_id}', '{line_id}', '{shift_id}', '{grade_id}', '{position_id}',\n"
        f"   now(), '{user_hr_admin}', now(), '{user_hr_admin}', '{tenant_id}')"
    )

emp_sql.append(",\n".join(emp_rows))
emp_sql.append(
    "ON CONFLICT (tenant_id, emp_code) DO UPDATE SET\n"
    "  full_name = excluded.full_name,\n"
    "  date_of_birth = excluded.date_of_birth,\n"
    "  gender = excluded.gender,\n"
    "  mobile_primary = excluded.mobile_primary,\n"
    "  nssf_no = excluded.nssf_no,\n"
    "  employment_contract_id = excluded.employment_contract_id,\n"
    "  basic_wage_monthly = excluded.basic_wage_monthly,\n"
    "  employee_status = excluded.employee_status,\n"
    "  plant_id = excluded.plant_id,\n"
    "  department_id = excluded.department_id,\n"
    "  line_id = excluded.line_id,\n"
    "  shift_id = excluded.shift_id,\n"
    "  grade_id = excluded.grade_id,\n"
    "  position_id = excluded.position_id;\n"
)

out.append("\n".join(emp_sql))

# Code history from employees table
hist_sql = []
hist_sql.append("INSERT INTO employee_code_history (id, employee_id, emp_code, line_id, change_reason, tenant_id)")
hist_sql.append("VALUES")
hist_rows = []
for i in range(1, 53):
    hist_uuid = u(f"{0x1100 + i:x}")
    emp_uuid = u(f"{0x1000 + i:x}")
    emp_code = f"EMP-{i:05d}"
    line_id = khmer_names[i-1][8]
    hist_rows.append(f"  ('{hist_uuid}', '{emp_uuid}', '{emp_code}', '{line_id}', 'INITIAL_ASSIGN', '{tenant_id}')")
hist_sql.append(",\n".join(hist_rows))
hist_sql.append("ON CONFLICT (employee_id) WHERE (valid_to IS NULL) DO NOTHING;\n")

out.append("\n".join(hist_sql))

# Biometric devices
out.append("INSERT INTO tbl_biometric_device (id, tenant_id, plant_id, name, ip_address, device_type, location, status)")
out.append("VALUES")
out.append(f"  ('{u('1201')}', '{tenant_id}', '{plant_id}', 'Gate 1 Main Turnstile Biometric Scanner', '192.168.100.10', 'FINGERPRINT_CARD', 'Gate 1 Entrance', 'ONLINE'),")
out.append(f"  ('{u('1202')}', '{tenant_id}', '{plant_id}', 'Sewing Floor 1 Entrance Facial Terminal', '192.168.100.11', 'FACE_RECOGNITION', 'Sewing Floor 1', 'ONLINE'),")
out.append(f"  ('{u('1203')}', '{tenant_id}', '{plant_id}', 'Sewing Floor 2 Entrance Facial Terminal', '192.168.100.12', 'FACE_RECOGNITION', 'Sewing Floor 2', 'ONLINE'),")
out.append(f"  ('{u('1204')}', '{tenant_id}', '{plant_id}', 'Cutting Floor Attendance Scanner', '192.168.100.13', 'FINGERPRINT_CARD', 'Cutting Floor', 'ONLINE')")
out.append("ON CONFLICT (id) DO NOTHING;\n")

out.append("COMMIT;")

import os
target_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend/manifest/sql/seed/dev_seed.sql")
with open(target_path, "w", encoding="utf-8") as f:
    f.write("\n".join(out) + "\n")

print("Generated dev_seed.sql successfully with 52 employees and full master catalog.")
