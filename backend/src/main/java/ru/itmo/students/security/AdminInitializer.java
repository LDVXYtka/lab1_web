package ru.itmo.students.security;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import ru.itmo.students.repository.UserRepository;

@Component
@DependsOnDatabaseInitialization
public class AdminInitializer {

    private static final Logger log = LoggerFactory.getLogger(AdminInitializer.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final String username;
    private final String email;
    private final String password;

    public AdminInitializer(UserRepository users,
                            PasswordEncoder passwordEncoder,
                            @Value("${admin.username}") String username,
                            @Value("${admin.email}") String email,
                            @Value("${admin.password}") String password) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.username = username;
        this.email = email;
        this.password = password;
    }

    @PostConstruct
    public void createAdmin() {
        if (users.existsByUsername(username)) {
            return;
        }
        if (!username.matches("[A-Za-z0-9_]{3,32}")) {
            throw new IllegalStateException("ADMIN_USERNAME: от 3 до 32 латинских букв, цифр или знаков _");
        }
        if (password.length() < 8 || password.length() > 72 || !password.matches("\\p{Graph}+")) {
            throw new IllegalStateException("ADMIN_PASSWORD: от 8 до 72 латинских букв, цифр или знаков без пробелов");
        }
        if (users.insertIfAvailable(username, email, passwordEncoder.encode(password), "ADMIN")) {
            log.info("Создан администратор {}", username);
        } else if (!users.existsByUsername(username)) {
            throw new IllegalStateException("Почта администратора уже зарегистрирована");
        }
    }
}
