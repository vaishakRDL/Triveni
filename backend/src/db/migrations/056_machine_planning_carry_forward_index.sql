-- Machine Planning carries pending rows forward (poDetail.repository.js#findPlanWithCarryForward):
-- a date/shift view also pulls every not-yet-COMPLETED row on the machine planned for an earlier
-- slot. This index serves that "pending on this machine, before this date" lookup.
CREATE INDEX idx_mpd_machine_status_date ON machine_planning(machine_id, production_status, schedule_date);
