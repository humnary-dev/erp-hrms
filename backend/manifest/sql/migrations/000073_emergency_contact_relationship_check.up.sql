-- Constrain employees.emergency_contact_relationship to the canonical relationship type set.
-- NULL is permitted since emergency contact information is optional.
ALTER TABLE employees ADD CONSTRAINT employees_emergency_contact_relationship_check
  CHECK (emergency_contact_relationship IS NULL OR emergency_contact_relationship IN (
    'SPOUSE', 'PARENT', 'CHILD', 'SIBLING', 'RELATIVE', 'FRIEND', 'OTHER'
  ));
