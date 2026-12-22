create schema if not exists pwp authorization postgres;
revoke all on schema pwp from public, anon, authenticated;
alter default privileges for role postgres in schema pwp
  revoke all on tables from public, anon, authenticated;

create table pwp.system_owners (
  owner_user_id uuid primary key references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

insert into pwp.system_owners (owner_user_id)
select distinct owner_user_id
from public.travian_operations
where owner_user_id is not null
on conflict (owner_user_id) do nothing;

create table pwp.planners (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references pwp.system_owners(owner_user_id) on delete restrict,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_ciphertext text not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index pwp_planners_owner_name_uq
  on pwp.planners (owner_user_id, lower(display_name));

create table pwp.operations (
  id uuid primary key default gen_random_uuid(),
  planner_id uuid not null references pwp.planners(id) on delete cascade,
  operation_name text not null check (char_length(btrim(operation_name)) between 1 and 100),
  server_label text not null default '',
  world_speed numeric(8,3) not null default 1 check (world_speed > 0 and world_speed <= 100),
  map_size integer not null default 401 check (map_size in (401, 801)),
  server_timezone text not null default 'UTC',
  status text not null default 'draft'
    check (status in ('draft', 'planning', 'published', 'closed')),
  target_arrival_at timestamptz,
  notes text not null default '',
  settings_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(settings_payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, planner_id)
);
create index pwp_operations_planner_updated_idx
  on pwp.operations (planner_id, updated_at desc);

create table pwp.saved_targets (
  id uuid primary key default gen_random_uuid(),
  planner_id uuid not null references pwp.planners(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 100),
  player_name text not null default '',
  village_name text not null default '',
  x integer not null check (x between -400 and 400),
  y integer not null check (y between -400 and 400),
  population integer check (population is null or population >= 0),
  source_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(source_payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, planner_id)
);
create index pwp_saved_targets_planner_label_idx
  on pwp.saved_targets (planner_id, lower(label));

create table pwp.operation_targets (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references pwp.operations(id) on delete cascade,
  saved_target_id uuid,
  display_order integer not null default 0,
  label text not null default '',
  player_name text not null default '',
  village_name text not null default '',
  x integer not null check (x between -400 and 400),
  y integer not null check (y between -400 and 400),
  population integer check (population is null or population >= 0),
  source_type text not null default 'manual'
    check (source_type in ('travian_paste', 'manual', 'saved_target')),
  source_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(source_payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, operation_id),
  foreign key (saved_target_id) references pwp.saved_targets(id) on delete set null
);
create index pwp_operation_targets_order_idx
  on pwp.operation_targets (operation_id, display_order, created_at);

create table pwp.operation_participants (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references pwp.operations(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_ciphertext text not null,
  profile_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(profile_payload) = 'object'),
  army_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(army_payload) = 'object'),
  army_updated_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, operation_id)
);
create index pwp_operation_participants_operation_idx
  on pwp.operation_participants (operation_id, created_at);

create table pwp.tasks (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references pwp.operations(id) on delete cascade,
  operation_target_id uuid not null,
  participant_id uuid not null,
  task_order integer not null default 0,
  wave_type text not null default 'real'
    check (wave_type in ('real', 'fake', 'support', 'other')),
  source_village_name text not null default '',
  source_x integer check (source_x is null or source_x between -400 and 400),
  source_y integer check (source_y is null or source_y between -400 and 400),
  arena_level integer check (arena_level is null or arena_level between 0 and 20),
  artifact_boots text not null default 'none'
    check (artifact_boots in ('none', 'large', 'small_unique', 'unspecified')),
  troop_snapshot jsonb not null default '{}'::jsonb
    check (jsonb_typeof(troop_snapshot) = 'object'),
  dispatch_at timestamptz,
  arrival_at timestamptz,
  plan_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(plan_payload) = 'object'),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (operation_target_id, operation_id)
    references pwp.operation_targets(id, operation_id) on delete cascade,
  foreign key (participant_id, operation_id)
    references pwp.operation_participants(id, operation_id) on delete cascade
);
create index pwp_tasks_participant_operation_idx
  on pwp.tasks (participant_id, operation_id, task_order);
create index pwp_tasks_operation_idx on pwp.tasks (operation_id, task_order);

alter table pwp.system_owners enable row level security;
alter table pwp.planners enable row level security;
alter table pwp.operations enable row level security;
alter table pwp.saved_targets enable row level security;
alter table pwp.operation_targets enable row level security;
alter table pwp.operation_participants enable row level security;
alter table pwp.tasks enable row level security;

alter table pwp.system_owners force row level security;
alter table pwp.planners force row level security;
alter table pwp.operations force row level security;
alter table pwp.saved_targets force row level security;
alter table pwp.operation_targets force row level security;
alter table pwp.operation_participants force row level security;
alter table pwp.tasks force row level security;

revoke all on all tables in schema pwp from public, anon, authenticated;
revoke all on schema pwp from public, anon, authenticated;

select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'),
  'pwp_access_token_encryption_key',
  'Dedicated encryption key for Personal War Planner private URL tokens'
);
