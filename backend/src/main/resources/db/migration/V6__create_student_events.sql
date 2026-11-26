create table student_events (
    id bigint generated always as identity primary key,
    student_id bigint not null,
    name varchar(100) not null,
    action varchar(6) not null check (action in ('create', 'update', 'delete')),
    actor varchar(32) not null,
    occurred_at timestamp with time zone not null default current_timestamp
);
