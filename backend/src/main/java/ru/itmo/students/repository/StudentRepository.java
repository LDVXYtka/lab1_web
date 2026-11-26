package ru.itmo.students.repository;

import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.SortField;
import org.jooq.impl.DSL;
import org.springframework.stereotype.Repository;
import ru.itmo.students.dto.StudentQuery;
import ru.itmo.students.jooq.tables.records.StudentsRecord;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

import static ru.itmo.students.jooq.Tables.STUDENTS;

@Repository
public class StudentRepository {

    private final DSLContext dsl;

    public StudentRepository(DSLContext dsl) {
        this.dsl = dsl;
    }

    public List<StudentsRecord> findStudents(StudentQuery filter) {
        var query = dsl.selectFrom(STUDENTS)
                .where(toCondition(filter))
                .orderBy(toSortField(filter.sort(), filter.order()), STUDENTS.ID.asc());
        if (filter.page() == null) return query.fetch();
        long offset = (long) (filter.page() - 1) * filter.size();
        return query.limit(filter.size()).offset(offset).fetch();
    }

    public int count(StudentQuery filter) {
        return dsl.fetchCount(STUDENTS, toCondition(filter));
    }

    public void setActor(String username) {
        dsl.fetch("select set_config('lab6.actor', ?, true)", username);
    }

    public Optional<StudentsRecord> findById(long id) {
        return dsl.selectFrom(STUDENTS)
                .where(STUDENTS.ID.eq(id))
                .fetchOptional();
    }

    public StudentsRecord insert(StudentsRecord student) {
        return dsl.insertInto(STUDENTS)
                .set(student)
                .returning()
                .fetchOne();
    }

    public StudentsRecord update(long id, StudentsRecord student) {
        return dsl.update(STUDENTS)
                .set(student)
                .where(STUDENTS.ID.eq(id))
                .returning()
                .fetchOne();
    }

    public int delete(long id) {
        return dsl.deleteFrom(STUDENTS)
                .where(STUDENTS.ID.eq(id))
                .execute();
    }

    private Condition toCondition(StudentQuery filter) {
        Condition condition = DSL.noCondition();
        if (filter.id() != null) {
            condition = condition.and(STUDENTS.ID.eq(filter.id()));
        }
        if (isFilled(filter.name())) {
            condition = condition.and(STUDENTS.NAME.containsIgnoreCase(filter.name().trim()));
        }
        if (isFilled(filter.group())) {
            condition = condition.and(STUDENTS.GROUP_NAME.eq(filter.group().trim().toUpperCase(Locale.ROOT)));
        }
        if (isFilled(filter.isu())) {
            condition = condition.and(STUDENTS.ISU.eq(filter.isu().trim()));
        }
        if (filter.dormitory() != null) {
            condition = condition.and(STUDENTS.DORMITORY.eq(filter.dormitory()));
        }
        if (isFilled(filter.room())) {
            condition = condition.and(STUDENTS.ROOM.eq(filter.room().trim()));
        }
        if (filter.termFrom() != null) {
            condition = condition.and(STUDENTS.TERM.ge(filter.termFrom()));
        }
        if (filter.termTo() != null) {
            condition = condition.and(STUDENTS.TERM.le(filter.termTo()));
        }
        if (filter.international() != null) {
            condition = condition.and(STUDENTS.INTERNATIONAL.eq(filter.international()));
        }
        if (isFilled(filter.note())) {
            condition = condition.and(STUDENTS.NOTE.containsIgnoreCase(filter.note().trim()));
        }
        return condition;
    }

    private boolean isFilled(String value) {
        return value != null && !value.isBlank();
    }

    private SortField<?> toSortField(String sort, String order) {
        Field<?> field = switch (sort) {
            case "name" -> STUDENTS.NAME;
            case "group" -> STUDENTS.GROUP_NAME;
            case "isu" -> STUDENTS.ISU;
            case "dormitory" -> STUDENTS.DORMITORY;
            case "room" -> STUDENTS.ROOM;
            case "term" -> STUDENTS.TERM;
            case "international" -> STUDENTS.INTERNATIONAL;
            case "note" -> STUDENTS.NOTE;
            default -> STUDENTS.ID;
        };
        if (order.equals("desc")) {
            return field.desc();
        }
        return field.asc();
    }
}
