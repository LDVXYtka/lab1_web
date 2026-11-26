package ru.itmo.students.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record StudentList(
        List<StudentResponse> items,
        int total,
        Integer page,
        Integer size
) {
}
