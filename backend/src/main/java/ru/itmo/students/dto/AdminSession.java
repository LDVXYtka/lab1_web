package ru.itmo.students.dto;

public record AdminSession(String username, String role, long expiresAt) {}
