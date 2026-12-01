alter table student_events
    add column delivered boolean not null default false;

create index student_events_pending_idx on student_events (id) where not delivered;
