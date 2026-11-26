alter table student_events
    alter column occurred_at set default clock_timestamp();
