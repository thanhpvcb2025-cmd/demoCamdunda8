package com.demo.camunda.controller;

import com.demo.camunda.dto.CreateUserRequest;
import com.demo.camunda.dto.UserDTO;
import com.demo.camunda.entity.User;
import com.demo.camunda.repository.UserRepository;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private static final Logger log = LoggerFactory.getLogger(UserController.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserController(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /** GET /api/users — Danh sách tất cả user (ADMIN only) */
    @GetMapping
    public ResponseEntity<List<UserDTO>> getAllUsers() {
        List<UserDTO> users = userRepository.findAll()
                .stream()
                .map(UserDTO::from)
                .toList();
        return ResponseEntity.ok(users);
    }

    /** POST /api/users — Tạo user mới (ADMIN only) */
    @PostMapping
    public ResponseEntity<UserDTO> createUser(@Valid @RequestBody CreateUserRequest req) {
        if (userRepository.existsByUsername(req.getUsername())) {
            throw new IllegalArgumentException("Tên đăng nhập đã tồn tại: " + req.getUsername());
        }

        // ADMIN chỉ được tạo EMPLOYEE, MANAGER, HR — không tạo ADMIN khác
        User.Role role;
        try {
            role = User.Role.valueOf(req.getRole().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Role không hợp lệ: " + req.getRole());
        }
        if (role == User.Role.ADMIN) {
            throw new IllegalArgumentException("Không thể tạo tài khoản ADMIN");
        }

        User user = new User(
                req.getUsername(),
                passwordEncoder.encode(req.getPassword()),
                req.getFullName(),
                req.getEmail(),
                role
        );
        user = userRepository.save(user);

        log.info("user_created_by_admin username={} role={}", user.getUsername(), role);
        return ResponseEntity.status(HttpStatus.CREATED).body(UserDTO.from(user));
    }

    /** DELETE /api/users/{id} — Xóa user (ADMIN only, không xóa chính mình) */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id,
                                           @org.springframework.security.core.annotation.AuthenticationPrincipal String adminUsername) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User không tồn tại: " + id));

        if (user.getUsername().equals(adminUsername)) {
            throw new IllegalArgumentException("Không thể xóa tài khoản của chính mình");
        }
        if (user.getRole() == User.Role.ADMIN) {
            throw new IllegalArgumentException("Không thể xóa tài khoản ADMIN");
        }

        userRepository.delete(user);
        log.info("user_deleted_by_admin userId={} username={}", id, user.getUsername());
        return ResponseEntity.noContent().build();
    }
}
