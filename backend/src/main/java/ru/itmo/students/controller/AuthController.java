package ru.itmo.students.controller;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.itmo.students.dto.LoginRequest;
import ru.itmo.students.dto.AdminSession;
import ru.itmo.students.dto.RegisterRequest;
import ru.itmo.students.dto.TokenResponse;
import ru.itmo.students.dto.UserResponse;
import ru.itmo.students.service.AuthService;

import java.time.Duration;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final boolean cookieSecure;
    private final long accessMinutes;
    private final long refreshDays;

    public AuthController(AuthService authService,
                          @Value("${cookie.secure}") boolean cookieSecure,
                          @Value("${jwt.access-minutes}") long accessMinutes,
                          @Value("${jwt.refresh-days}") long refreshDays) {
        this.authService = authService;
        this.cookieSecure = cookieSecure;
        this.accessMinutes = accessMinutes;
        this.refreshDays = refreshDays;
    }

    @GetMapping("/csrf")
    public CsrfToken csrf(CsrfToken csrfToken) {
        return csrfToken;
    }

    @PostMapping("/csrf")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void checkCsrf() {
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public void register(@Valid @RequestBody RegisterRequest request) {
        authService.register(request);
    }

    @PostMapping("/login")
    public ResponseEntity<Void> login(@Valid @RequestBody LoginRequest request,
                                     @CookieValue(name = "lab6RefreshToken", required = false) String previousToken) {
        return tokenCookies(authService.login(request, previousToken));
    }

    @PostMapping("/refresh")
    public ResponseEntity<Void> refresh(@CookieValue(name = "lab6RefreshToken", required = false) String refreshToken) {
        return tokenCookies(authService.refresh(refreshToken));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@CookieValue(name = "lab6RefreshToken", required = false) String refreshToken) {
        authService.logout(refreshToken);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookie("lab6AccessToken", "", "/", Duration.ZERO).toString())
                .header(HttpHeaders.SET_COOKIE, cookie("lab6RefreshToken", "", "/", Duration.ZERO).toString())
                .build();
    }

    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        return authService.me(authentication.getName());
    }

    @GetMapping("/admin-session")
    public AdminSession adminSession(@AuthenticationPrincipal Jwt accessToken,
                                    @CookieValue(name = "lab6RefreshToken", required = false) String refreshToken) {
        return authService.adminSession(accessToken, refreshToken);
    }

    private ResponseEntity<Void> tokenCookies(TokenResponse tokens) {
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE,
                        cookie("lab6AccessToken", tokens.accessToken(), "/", Duration.ofMinutes(accessMinutes)).toString())
                .header(HttpHeaders.SET_COOKIE,
                        cookie("lab6RefreshToken", tokens.refreshToken(), "/", Duration.ofDays(refreshDays)).toString())
                .build();
    }

    private ResponseCookie cookie(String name, String value, String path, Duration maxAge) {
        return ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite("Lax")
                .path(path)
                .maxAge(maxAge)
                .build();
    }
}
