package ru.itmo.students.dto;

import java.util.List;

public record StudentList(
        List<StudentResponse> items,
        int total
) {
}
