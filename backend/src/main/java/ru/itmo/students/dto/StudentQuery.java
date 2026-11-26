package ru.itmo.students.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDate;

public record StudentQuery(
        Long id,
        String name,
        String group,
        String isu,
        Integer dormitory,
        String room,
        @JsonProperty("term_from") LocalDate termFrom,
        @JsonProperty("term_to") LocalDate termTo,
        Boolean international,
        String note,
        String sort,
        String order,
        Integer page,
        Integer size
) {
    public StudentQuery {
        if (sort == null) sort = "id";
        if (order == null) order = "asc";
        if (size != null && page == null) page = 1;
        if (page != null && size == null) size = 25;
    }
}
