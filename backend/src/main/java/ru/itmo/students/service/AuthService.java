package ru.itmo.students.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.itmo.students.dto.LoginRequest;
import ru.itmo.students.dto.AdminSession;
import ru.itmo.students.dto.RegisterRequest;
import ru.itmo.students.dto.TokenResponse;
import ru.itmo.students.dto.UserResponse;
import ru.itmo.students.exception.ConflictException;
import ru.itmo.students.exception.NotFoundException;
import ru.itmo.students.exception.UnauthorizedException;
import ru.itmo.students.jooq.tables.records.RefreshTokensRecord;
import ru.itmo.students.jooq.tables.records.UsersRecord;
import ru.itmo.students.repository.RefreshTokenRepository;
import ru.itmo.students.repository.UserRepository;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final TokenService tokens;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;

    public AuthService(UserRepository users,
                       RefreshTokenRepository refreshTokens,
                       TokenService tokens,
                       PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager) {
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.tokens = tokens;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
    }

    @Transactional
    public void register(RegisterRequest request) {
        String email = request.email().toLowerCase(Locale.ROOT);
        String passwordHash = passwordEncoder.encode(request.password());
        if (users.insertIfAvailable(request.username(), email, passwordHash, "USER")) {
            log.info("Зарегистрирован пользователь {}", request.username());
            return;
        }
        Map<String, String> fields = new LinkedHashMap<>();
        if (users.existsByUsername(request.username())) {
            fields.put("username", "Это имя пользователя уже занято");
        }
        if (users.existsByEmail(email)) {
            fields.put("email", "Эта почта уже зарегистрирована");
        }
        throw new ConflictException("Пользователь с такими данными уже есть", fields);
    }

    @Transactional
    public TokenResponse login(LoginRequest request, String previousToken) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.username(), request.password()));
        } catch (AuthenticationException e) {
            log.warn("Неудачный вход: {}", request.username());
            throw new UnauthorizedException("Неверное имя пользователя или пароль");
        }
        UsersRecord user = users.findByUsername(request.username()).orElseThrow();
        logout(previousToken);
        log.info("Вход пользователя {}", user.getUsername());
        return tokens.issue(user);
    }

    @Transactional
    public TokenResponse refresh(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new UnauthorizedException("Нужен refresh-токен");
        }
        RefreshTokensRecord old = refreshTokens.consume(tokens.hash(refreshToken))
                .orElseThrow(() -> new UnauthorizedException("Refresh-токен недействителен или истек"));
        UsersRecord user = users.findById(old.getUserId()).orElseThrow();
        log.info("Обновлены токены пользователя {}", user.getUsername());
        return tokens.issue(user);
    }

    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return;
        }
        refreshTokens.deleteByHash(tokens.hash(refreshToken));
    }

    public UserResponse me(String username) {
        UsersRecord user = users.findByUsername(username)
                .orElseThrow(() -> new NotFoundException("Пользователь не найден"));
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getRole());
    }

    @Transactional(readOnly = true)
    public AdminSession adminSession(Jwt accessToken, String refreshToken) {
        Instant accessExpires = accessToken.getExpiresAt();
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new UnauthorizedException("Сессия истекла, войдите снова");
        }
        UsersRecord user = users.findByUsername(accessToken.getSubject())
                .orElseThrow(() -> new UnauthorizedException("Пользователь не найден"));
        Instant refreshExpires = refreshTokens.activeUntil(user.getId(), tokens.hash(refreshToken))
                .orElseThrow(() -> new UnauthorizedException("Сессия истекла, войдите снова"))
                .toInstant();
        if (!user.getRole().equals("ADMIN")) throw new AccessDeniedException("Недостаточно прав для этого действия");
        return new AdminSession(user.getUsername(), user.getRole(), Math.min(accessExpires.toEpochMilli(), refreshExpires.toEpochMilli()));
    }
}
