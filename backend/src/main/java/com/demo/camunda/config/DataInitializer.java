package com.demo.camunda.config;

import com.demo.camunda.entity.User;
import com.demo.camunda.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @PersistenceContext
    private EntityManager entityManager;

    public DataInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        // Drop CHECK constraint cũ (chỉ cho phép EMPLOYEE/MANAGER/HR) để enum ADMIN insert được.
        // ddl-auto=update không tự sửa constraint đã tồn tại.
        try {
            entityManager.createNativeQuery(
                    "ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check"
            ).executeUpdate();
            log.info("data_initialized dropped_old_role_check_constraint");
        } catch (Exception e) {
            log.warn("data_initialized drop_constraint_skipped error={}", e.getMessage());
        }

        // Chỉ tạo admin nếu chưa tồn tại. KHÔNG xóa user khác — giữ nguyên user do admin tạo.
        createIfAbsent("admin", "admin123", "Administrator", "admin@pvcombank.com.vn", User.Role.ADMIN);
    }

    private void createIfAbsent(String username, String rawPassword,
                                 String fullName, String email, User.Role role) {
        if (!userRepository.existsByUsername(username)) {
            userRepository.save(new User(username, passwordEncoder.encode(rawPassword),
                    fullName, email, role));
            log.info("data_initialized user_created username={} role={}", username, role);
        } else {
            log.debug("data_initialized user_exists username={}", username);
        }
    }
}
