-- Lets a shift be labeled "Day" or "Night" (or anything else) once in Shift Master, instead of
-- asking which real shift Day/Night means every single Production Order import. See
-- poExcelImport.service.js#confirmImport, which now resolves each row's DAY SHIFT / NIGHT SHIFT
-- section to whichever active shift's description contains "day"/"night" - free text, not an
-- enum, since a shift's description is just descriptive, not itself a controlled classification.
ALTER TABLE shifts
  ADD COLUMN description VARCHAR(50) NULL COMMENT 'Free text, e.g. Day or Night - used to auto-match a Production Order imports DAY SHIFT/NIGHT SHIFT section to a real shift' AFTER shift_name;
