package ru.itmo.students.repository;

import org.jooq.DSLContext;
import org.jooq.Records;
import org.springframework.stereotype.Repository;
import ru.itmo.students.dto.StudentEvent;

import java.util.List;

import static ru.itmo.students.jooq.Tables.STUDENT_EVENTS;

@Repository
public class StudentEventRepository {

    private final DSLContext dsl;

    public StudentEventRepository(DSLContext dsl) {
        this.dsl = dsl;
    }

    public List<StudentEvent> findPending() {
        return dsl.select(STUDENT_EVENTS.ID, STUDENT_EVENTS.STUDENT_ID, STUDENT_EVENTS.NAME,
                        STUDENT_EVENTS.ACTION, STUDENT_EVENTS.ACTOR, STUDENT_EVENTS.OCCURRED_AT)
                .from(STUDENT_EVENTS)
                .orderBy(STUDENT_EVENTS.ID)
                .limit(100)
                .fetch(Records.mapping(StudentEvent::new));
    }

    public void deleteConfirmed(List<Long> ids) {
        dsl.deleteFrom(STUDENT_EVENTS).where(STUDENT_EVENTS.ID.in(ids)).execute();
    }
}
