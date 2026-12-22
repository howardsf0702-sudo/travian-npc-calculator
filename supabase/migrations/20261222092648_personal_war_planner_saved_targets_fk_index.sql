-- Cover the Planner foreign key on Saved Targets.
create index if not exists pwp_saved_targets_planner_id_idx
  on pwp.saved_targets(planner_id);
