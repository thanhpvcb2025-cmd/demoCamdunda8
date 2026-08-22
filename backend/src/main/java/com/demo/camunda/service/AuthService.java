package com.demo.camunda.service;

import com.demo.camunda.dto.AuthResponse;
import com.demo.camunda.dto.LoginRequest;
import com.demo.camunda.dto.RegisterRequest;
import com.demo.camunda.entity.User;
import com.demo.camunda.repository.UserRepository;
import com.demo.camunda.security.JwtUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.getUsername())) {
            throw new IllegalArgumentException("Username already exists: " + request.getUsername());
        }

        User.Role role = User.Role.valueOf(request.getRole().toUpperCase());
        User user = new User(
                request.getUsername(),
                passwordEncoder.encode(request.getPassword()),
                request.getFullName(),
                request.getEmail(),
                role
        );
        user = userRepository.save(user);

        log.info("user_registered username={} role={}", user.getUsername(), role);

        String token = jwtUtil.generateToken(user.getUsername(), role.name(), user.getFullName());
        return new AuthResponse(token, user.getUsername(), user.getFullName(), role.name());
    }

    public AuthResponse login(LoginRequest request) {
        long t0 = System.currentTimeMillis();

        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Tài khoản chưa tồn tại"));
        long t1 = System.currentTimeMillis();

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Mật khẩu không đúng");
        }
        long t2 = System.currentTimeMillis();

        String token = jwtUtil.generateToken(user.getUsername(), user.getRole().name(), user.getFullName());
        long t3 = System.currentTimeMillis();

        log.info("user_login username={} role={} timing_ms db_query={} bcrypt={} jwt={} total={}",
                user.getUsername(), user.getRole(),
                (t1 - t0), (t2 - t1), (t3 - t2), (t3 - t0));

        return new AuthResponse(token, user.getUsername(), user.getFullName(), user.getRole().name());
    }
}
