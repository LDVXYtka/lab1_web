package ru.itmo.students.dto;

import java.time.OffsetDateTime;

public record StudentEvent(long id, long studentId, String name, String action, String actor,
                           OffsetDateTime occurredAt) {
}
