# Template Management – New Template Modal Layout (Frontend)

## Purpose
Create a modal dialog for uploading **new template files** (including the new *Disciplinary Record* ODT template) in the **Core‑Shared → Templates** UI.

## UI Layout
The modal should be a centered, responsive dialog (`max-w-xl`) with the following sections:

1. **Header**
   - Title: `Upload New Template`
   - Close button (X) in the top‑right corner.

2. **Form Fields**
   - **Template Category** – dropdown (`select`) with options:
     - `CONTRACT`
     - `TERMINATION_LETTER`
     - **`DISCIPLINARY`** (new)
   - **Template Name** – text input. Required, max 80 chars.
   - **Other Name** – optional text input (used for sub‑types of termination letters).
   - **Termination Type** – conditional dropdown that appears *only* when **Template Category** is `TERMINATION_LETTER`. Options are defined in `TERMINATION_TYPES`.
   - **File Upload** – file input restricted to `.doc`, `.docx`, `.odt`. Shows the selected filename and size.
   - **Placeholder Preview** – a non‑editable `<pre>` block that lists the placeholders the system will replace (the list you supplied). This helps the user verify their template includes the required fields.

3. **Footer Buttons**
   - **Cancel** – closes the modal without action.
   - **Upload Template** – primary button, disabled until all required fields are valid and a file is selected.

## Validation Rules
- **Category** must be selected.
- **Name** cannot be empty and must be unique within the tenant (backend will reject duplicates).
- **File** must be one of the allowed extensions and ≤ `MAX_FILE_SIZE_MB` (currently 15 MB).
- When **Category** = `TERMINATION_LETTER`, **Termination Type** is required.
- Show inline error messages using `flashError` (same pattern used elsewhere).

## Interactions
- The modal opens via a `useState` flag in `TemplateManagementPage.tsx` when the **Upload New Template** button is clicked.
- On **Upload**, call `useUploadTemplateMutation` (already defined in `hooks/useTemplates.ts`).
- After a successful upload, invalidate the template query (`workforceKeys.all`) and close the modal.
- If the upload fails because a duplicate name exists, display the backend error message.

## Placeholder Preview Content
```
Company: {{company_name}}
Employee Code: {{employee_code}}
Employee Name: {{employee_name}}
Department: {{department_line}}
Position: {{position}}
Reference No: {{reference_no}}
Record Type: {{record_type}}
Severity: {{severity}}
Incident Date: {{incident_date}}
Status: {{status}}
Issued Date: {{issued_date}}
Violation Summary: {{violation_summary}}
Description: {{description}}
Resolution Notes: {{resolution_notes}}
Resolved By: {{resolved_by}}
Resolved Date: {{resolved_date}}
Issued By: {{issued_by}}
Approved By: {{approved_by}}
```

## Accessibility
- All inputs receive `aria-label`/`aria-describedby`.
- Keyboard navigation: **Esc** closes the modal, **Tab** cycles through fields.
- Contrast ratios follow Tailwind dark‑mode classes.

---
### Acceptance Criteria
- [x] Modal matches the layout described above and is responsive.
- [x] Validation behaves as outlined.
- [x] Successful upload results in the new template appearing in the list without page reload.
- [x] Placeholder preview is displayed correctly.
- [x] The modal works for all three template categories, including the new `DISCIPLINARY` type.

---
**Status:** Done
