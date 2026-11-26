create function record_student_event() returns trigger
language plpgsql as $$
declare
    student students;
    action_name text;
begin
    if TG_OP = 'DELETE' then
        student := OLD;
        action_name := 'delete';
    else
        student := NEW;
        if TG_OP = 'INSERT' then
            action_name := 'create';
        else
            if OLD is not distinct from NEW then return null; end if;
            action_name := 'update';
        end if;
    end if;
    insert into student_events (student_id, name, action, actor)
    values (student.id, student.name, action_name, coalesce(nullif(current_setting('lab6.actor', true), ''), 'SQL'));
    return null;
end;
$$;

create trigger record_student_change
after insert or update or delete on students
for each row execute function record_student_event();
