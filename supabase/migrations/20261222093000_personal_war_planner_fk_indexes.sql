-- Add covering indexes for PWP foreign keys and remove an unused Saved Targets index.
create index if not exists pwp_operation_targets_saved_target_id_idx
  on pwp.operation_targets(saved_target_id)
  where saved_target_id is not null;

create index if not exists pwp_tasks_target_operation_fk_idx
  on pwp.tasks(operation_target_id, operation_id);

drop index if exists pwp.pwp_saved_targets_planner_label_idx;
