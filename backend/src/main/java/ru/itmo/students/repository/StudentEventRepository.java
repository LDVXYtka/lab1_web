package ru.itmo.students.repository;

import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Records;
import org.jooq.impl.DSL;
import org.springframework.stereotype.Repository;
import ru.itmo.students.dto.StudentEvent;

import java.util.List;

import static ru.itmo.students.jooq.Tables.STUDENT_EVENTS;

@Repository
public class StudentEventRepository {

    private static final Field<Boolean> DELIVERED = DSL.field(DSL.name("delivered"), Boolean.class);

    private final DSLContext dsl;

    public StudentEventRepository(DSLContext dsl) {
        this.dsl = dsl;
    }

    public List<StudentEvent> findPending() {
        return dsl.select(STUDENT_EVENTS.ID, STUDENT_EVENTS.STUDENT_ID, STUDENT_EVENTS.NAME,
                        STUDENT_EVENTS.ACTION, STUDENT_EVENTS.ACTOR, STUDENT_EVENTS.OCCURRED_AT)
                .from(STUDENT_EVENTS)
                .where(DELIVERED.isFalse())
                .orderBy(STUDENT_EVENTS.ID)
                .limit(100)
                .fetch(Records.mapping(StudentEvent::new));
    }

    public List<StudentEvent> findHistory(Long before, int limit) {
        var query = dsl.select(STUDENT_EVENTS.ID, STUDENT_EVENTS.STUDENT_ID, STUDENT_EVENTS.NAME,
                        STUDENT_EVENTS.ACTION, STUDENT_EVENTS.ACTOR, STUDENT_EVENTS.OCCURRED_AT)
                .from(STUDENT_EVENTS);
        if (before != null) {
            return query.where(STUDENT_EVENTS.ID.lt(before))
                    .orderBy(STUDENT_EVENTS.ID.desc())
                    .limit(limit)
                    .fetch(Records.mapping(StudentEvent::new));
        }
        return query.orderBy(STUDENT_EVENTS.ID.desc())
                .limit(limit)
                .fetch(Records.mapping(StudentEvent::new));
    }

    public void markDelivered(List<Long> ids) {
        dsl.update(STUDENT_EVENTS)
                .set(DELIVERED, true)
                .where(STUDENT_EVENTS.ID.in(ids))
                .execute();
    }
}
