package ru.itmo.students.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.itmo.students.dto.StudentEvent;
import ru.itmo.students.exception.BadRequestException;
import ru.itmo.students.repository.StudentEventRepository;

import java.util.List;

@RestController
@RequestMapping("/internal/student-events")
public class StudentEventController {

    private final StudentEventRepository events;

    public StudentEventController(StudentEventRepository events) {
        this.events = events;
    }

    @GetMapping
    public List<StudentEvent> pending() {
        return events.findPending();
    }

    @GetMapping("/history")
    public List<StudentEvent> history(@RequestParam(required = false) Long before) {
        if (before != null && before < 1) {
            throw new BadRequestException("Некорректный номер события");
        }
        return events.findHistory(before, 51);
    }

    @PostMapping("/ack")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void acknowledge(@RequestBody List<Long> ids) {
        if (ids.isEmpty() || ids.size() > 100 || ids.stream().anyMatch(id -> id == null || id < 1)) {
            throw new BadRequestException("Передайте от 1 до 100 идентификаторов событий");
        }
        events.markDelivered(ids);
    }
}
